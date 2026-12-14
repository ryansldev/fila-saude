import { dayWindow, localDate, type PeriodDay, periodStats, previousPeriod } from "@fila-saude/domain";
import type { Indicators, NetworkIndicators } from "@fila-saude/schemas/unit";
import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { requireUnit } from "infra/config/common";
import { entry } from "infra/database/municipal/schema/entry";
import { queue } from "infra/database/municipal/schema/queue";
import { session } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import { unit } from "infra/database/municipal/schema/unit";
import type { ActionContext } from "infra/panel/action";
import { storedDay } from "infra/queue/day";

type Period = { from: string; to: string };
type Read = { days: (PeriodDay & { unitId: string })[]; viaApp: Set<string>; enteredAt: Map<string, number> };

/**
 * Os dias de sessão (abertas ou encerradas) e as inscrições de `from` a `to`, cada dia com a data local da sua
 * unidade, numa consulta para os dias e outra para as inscrições que estão neles. A janela vai da primeira meia-noite à última entre
 * os fusos das unidades; o `periodStats` descarta o que cair fora das datas. `hourly`: traz a hora de cada inscrição.
 */
async function read(
  ctx: ActionContext,
  units: { id: string; timeZone: string }[],
  p: Period,
  hourly: boolean,
): Promise<Read> {
  if (units.length === 0) return { days: [], viaApp: new Set(), enteredAt: new Map() };
  const start = Math.min(...units.map((u) => dayWindow(p.from, u.timeZone).start));
  const end = Math.max(...units.map((u) => dayWindow(p.to, u.timeZone).end));
  const where = and(
    inArray(
      queue.unitId,
      units.map((u) => u.id),
    ),
    inArray(session.state, ["open", "closed"]),
    gte(session.start, new Date(start)),
    lt(session.start, new Date(Math.min(end, ctx.now + 1))),
  );
  const zone = new Map(units.map((u) => [u.id, u.timeZone]));
  const rows = await ctx.db
    .select({ day: storedDay, start: session.start, unitId: queue.unitId })
    .from(sessionDay)
    .innerJoin(session, eq(sessionDay.sessionId, session.id))
    .innerJoin(queue, eq(session.queueId, queue.id))
    .where(where);
  // Pelos ids dos dias, não pela sessão: o remanejamento troca a sessão da inscrição, e ela segue no dia em que entrou.
  const ids = rows.flatMap((r) => r.day.items.map((i) => i.entryId));
  const entries =
    ids.length === 0
      ? []
      : await ctx.db
          .select({ id: entry.id, createdAt: entry.createdAt, guardian: entry.guardianPatientId })
          .from(entry)
          // Um parâmetro só (um array), por maior que seja o período. A hora da inscrição só serve à série por hora
          // (um dia); nos períodos longos, só as entradas pelo app.
          .where(
            and(
              sql`${entry.id} = any(${`{${ids.join(",")}}`}::uuid[])`,
              hourly ? undefined : isNotNull(entry.guardianPatientId),
            ),
          );
  return {
    days: rows.map((r) => ({
      unitId: r.unitId,
      date: localDate(r.start.getTime(), zone.get(r.unitId) ?? "UTC"),
      day: r.day,
    })),
    viaApp: new Set(entries.filter((e) => e.guardian !== null).map((e) => e.id)),
    enteredAt: new Map(entries.map((e) => [e.id, e.createdAt.getTime()])),
  };
}

function stats(r: Read, p: Period, timeZone: string, unitId?: string): Indicators {
  const prev = previousPeriod(p.from, p.to);
  const days = unitId === undefined ? r.days : r.days.filter((d) => d.unitId === unitId);
  const s = periodStats({
    ...p,
    timeZone,
    days,
    previousDays: days.filter((d) => d.date >= prev.from && d.date <= prev.to),
    viaApp: r.viaApp,
    enteredAt: r.enteredAt,
  });
  return { ...p, previousFrom: prev.from, previousTo: prev.to, ...s };
}

/** AD-096: os Indicadores de uma unidade no período. A permissão e a flag já foram conferidas pela rota. */
export async function unitIndicators(ctx: ActionContext, unitId: string, p: Period): Promise<Indicators> {
  const u = await requireUnit(ctx.db, unitId);
  return stats(
    await read(ctx, [u], { from: previousPeriod(p.from, p.to).from, to: p.to }, p.from === p.to),
    p,
    u.timeZone,
  );
}

/** AD-096: a rede (só a gestão da SMS): as unidades ativas somadas, no fuso do município, e cada uma. */
export async function networkIndicators(ctx: ActionContext, p: Period, timeZone: string): Promise<NetworkIndicators> {
  const units = await ctx.db
    .select({ id: unit.id, name: unit.name, timeZone: unit.timeZone })
    .from(unit)
    .where(isNull(unit.archivedAt))
    .orderBy(asc(unit.name));
  const r = await read(ctx, units, { from: previousPeriod(p.from, p.to).from, to: p.to }, p.from === p.to);
  return {
    ...stats(r, p, timeZone),
    units: units.map((u) => ({ id: u.id, name: u.name, current: stats(r, p, u.timeZone, u.id).current })),
  };
}
