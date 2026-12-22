import {
  dayWindow,
  localDate,
  type PeriodDay,
  periodOperations,
  periodSections,
  periodStats,
  previousPeriod,
  unitNow,
} from "@fila-saude/domain";
import type { Indicators, NetworkIndicators } from "@fila-saude/schemas/unit";
import { and, asc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { requireUnit } from "infra/config/common";
import { entry } from "infra/database/municipal/schema/entry";
import { localPerson } from "infra/database/municipal/schema/local-person";
import { queue } from "infra/database/municipal/schema/queue";
import { session } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import { unit } from "infra/database/municipal/schema/unit";
import type { ActionContext } from "infra/panel/action";
import { storedDay } from "infra/queue/day";

type Period = { from: string; to: string };
type Read = {
  days: (PeriodDay & { unitId: string; slots: number | null; taken: number })[];
  agenda: { unitId: string; date: string; queueId: string; name: string; days: number; refusals: number }[];
  asked: { unitId: string; date: string }[];
  viaApp: Set<string>;
  enteredAt: Map<string, number>;
  people: Map<string, { personId: string; birthDate: string | null }>;
  queueNames: Map<string, string>;
};

/**
 * Os dias de sessão (abertas ou encerradas) e as inscrições de `from` a `to`, cada dia com a data local da sua
 * unidade, numa consulta para os dias e outra para as inscrições que estão neles. A janela vai da primeira meia-noite à última entre
 * os fusos das unidades; o `periodStats` descarta o que cair fora das datas.
 */
async function read(ctx: ActionContext, units: { id: string; timeZone: string }[], p: Period): Promise<Read> {
  if (units.length === 0)
    return {
      days: [],
      agenda: [],
      asked: [],
      viaApp: new Set(),
      enteredAt: new Map(),
      people: new Map(),
      queueNames: new Map(),
    };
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
    .select({
      day: storedDay,
      start: session.start,
      unitId: queue.unitId,
      queueId: queue.id,
      queueName: queue.name,
      slots: session.slots,
      taken: session.taken,
    })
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
          .select({
            id: entry.id,
            createdAt: entry.createdAt,
            guardian: entry.guardianPatientId,
            atDesk: entry.atDesk,
            personId: entry.localPersonId,
            birthDate: localPerson.birthDate,
          })
          .from(entry)
          .leftJoin(localPerson, eq(entry.localPersonId, localPerson.id))
          // Um parâmetro só (um array), por maior que seja o período.
          .where(sql`${entry.id} = any(${`{${ids.join(",")}}`}::uuid[])`);
  // IND-13: quem saiu da lista de espera da agenda para uma vaga, e quem recebeu o "ainda precisa?", no período.
  const inUnits = inArray(
    queue.unitId,
    units.map((u) => u.id),
  );
  const window = (column: typeof entry.allocatedAt | typeof entry.askedAt) =>
    and(gte(column, new Date(start)), lt(column, new Date(Math.min(end, ctx.now + 1))));
  const agenda = await ctx.db
    .select({
      unitId: queue.unitId,
      queueId: queue.id,
      name: queue.name,
      allocatedAt: entry.allocatedAt,
      since: entry.originalEntryDate,
      refusals: entry.refusals,
    })
    .from(entry)
    .innerJoin(queue, eq(entry.queueId, queue.id))
    .where(and(inUnits, window(entry.allocatedAt)));
  const asked = await ctx.db
    .select({ unitId: queue.unitId, at: entry.askedAt })
    .from(entry)
    .innerJoin(queue, eq(entry.queueId, queue.id))
    .where(and(inUnits, window(entry.askedAt)));
  return {
    agenda: agenda.map((a) => ({
      unitId: a.unitId,
      date: localDate((a.allocatedAt as Date).getTime(), zone.get(a.unitId) ?? "UTC"),
      queueId: a.queueId,
      name: a.name,
      // A data original da inscrição pode vir depois da vaga (remanejada para trás): conta como zero dia.
      days: Math.max(0, ((a.allocatedAt as Date).getTime() - a.since.getTime()) / 86_400_000),
      refusals: a.refusals,
    })),
    asked: asked.map((a) => ({
      unitId: a.unitId,
      date: localDate((a.at as Date).getTime(), zone.get(a.unitId) ?? "UTC"),
    })),
    days: rows.map((r) => ({
      unitId: r.unitId,
      slots: r.slots,
      taken: r.taken,
      date: localDate(r.start.getTime(), zone.get(r.unitId) ?? "UTC"),
      day: r.day,
    })),
    viaApp: new Set(entries.filter((e) => e.guardian !== null && !e.atDesk).map((e) => e.id)),
    enteredAt: new Map(entries.map((e) => [e.id, e.createdAt.getTime()])),
    people: new Map(
      entries.flatMap((e) => (e.personId ? [[e.id, { personId: e.personId, birthDate: e.birthDate }] as const] : [])),
    ),
    queueNames: new Map(rows.map((r) => [r.queueId, r.queueName])),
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
  const sections = periodSections({ ...p, timeZone, days, enteredAt: r.enteredAt, people: r.people });
  // O que leu vai do começo do período anterior: aqui só as datas do período (e da unidade).
  const mine = (x: { unitId: string; date: string }) =>
    (unitId === undefined || x.unitId === unitId) && x.date >= p.from && x.date <= p.to;
  const agenda = r.agenda.filter(mine);
  const byQueue = new Map<string, { queueId: string; name: string; allocated: number; total: number }>();
  for (const a of agenda) {
    const q = byQueue.get(a.queueId) ?? { queueId: a.queueId, name: a.name, allocated: 0, total: 0 };
    q.allocated++;
    q.total += a.days;
    byQueue.set(a.queueId, q);
  }
  const operations = {
    ...periodOperations({ ...p, timeZone, days }),
    agenda: {
      queues: [...byQueue.values()]
        .map((q) => ({
          queueId: q.queueId,
          name: q.name,
          allocated: q.allocated,
          averageDays: Math.round((q.total / q.allocated) * 10) / 10,
        }))
        .sort((a, b) => b.averageDays - a.averageDays),
      refusals: agenda.reduce((n, a) => n + a.refusals, 0),
      askedStillNeed: r.asked.filter(mine).length,
    },
  };
  return {
    ...p,
    previousFrom: prev.from,
    previousTo: prev.to,
    ...s,
    now: null,
    operations,
    sections: {
      ...sections,
      services: sections.services.map((x) => ({ ...x, name: r.queueNames.get(x.queueId) ?? "" })),
    },
  };
}

/** AD-096: os Indicadores de uma unidade no período. A permissão e a flag já foram conferidas pela rota. */
export async function unitIndicators(ctx: ActionContext, unitId: string, p: Period): Promise<Indicators> {
  const u = await requireUnit(ctx.db, unitId);
  const r = await read(ctx, [u], { from: previousPeriod(p.from, p.to).from, to: p.to });
  return { ...stats(r, p, u.timeZone), now: nowIn(ctx, r, p, u) };
}

/** IND-06: o agora da unidade, só com hoje (no fuso dela) no fim do período. */
function nowIn(ctx: ActionContext, r: Read, p: Period, u: { id: string; timeZone: string }) {
  const today = localDate(ctx.now, u.timeZone);
  if (p.to !== today) return null;
  return unitNow(
    r.days.filter((d) => d.unitId === u.id && d.date === today).map((d) => d.day),
    ctx.now,
  );
}

/** AD-096: a rede (só a gestão da SMS): as unidades ativas somadas, no fuso do município, e cada uma. */
export async function networkIndicators(ctx: ActionContext, p: Period, timeZone: string): Promise<NetworkIndicators> {
  const units = await ctx.db
    .select({ id: unit.id, name: unit.name, timeZone: unit.timeZone })
    .from(unit)
    .where(isNull(unit.archivedAt))
    .orderBy(asc(unit.name));
  const r = await read(ctx, units, { from: previousPeriod(p.from, p.to).from, to: p.to });
  return {
    ...stats(r, p, timeZone),
    units: units.map((u) => ({
      id: u.id,
      name: u.name,
      current: stats(r, p, u.timeZone, u.id).current,
      now: nowIn(ctx, r, p, u),
    })),
  };
}
