import { dayWindow, localDate, type SessionDay, unitDayMetrics } from "@fila-saude/domain";
import type { UnitMetrics } from "@fila-saude/schemas/unit";
import { and, eq, gte, inArray, isNotNull, lt, lte, max } from "drizzle-orm";
import { requireUnit } from "infra/config/common";
import { entry } from "infra/database/municipal/schema/entry";
import { queue } from "infra/database/municipal/schema/queue";
import { session } from "infra/database/municipal/schema/session";
import type { ActionContext } from "infra/panel/action";
import { readDay } from "infra/queue/day";
import { unitQueues } from "infra/queue/path";

// Sessões que contam como dia de fila: abertas ou encerradas, já começadas (a planejada de hoje não conta, D5).
const withData = (unitId: string, now: number) =>
  and(eq(queue.unitId, unitId), inArray(session.state, ["open", "closed"]), lte(session.start, new Date(now)));

/**
 * RNF-MET-02 (AD-095): o resumo de um dia da unidade, pelas sessões que começaram nessa data local. Sem `date`, hoje;
 * sem ninguém hoje, o último dia em que alguém entrou. A permissão (`view_unit_metrics`) já foi conferida pela rota.
 */
export async function unitMetrics(ctx: ActionContext, unitId: string, date?: string): Promise<UnitMetrics> {
  const u = await requireUnit(ctx.db, unitId);
  const today = localDate(ctx.now, u.timeZone);
  const [last] = await ctx.db
    .select({ start: max(session.start) })
    .from(session)
    .innerJoin(queue, eq(session.queueId, queue.id))
    // Dia com dados é dia em que alguém entrou: a sessão aberta e vazia de hoje não segura o resumo num dia vazio.
    .innerJoin(entry, eq(entry.sessionId, session.id))
    .where(withData(unitId, ctx.now));
  const lastDay = last?.start ? localDate(last.start.getTime(), u.timeZone) : null;
  const fallback = date === undefined && lastDay !== null && lastDay < today;
  const shown = date ?? (fallback && lastDay !== null ? lastDay : today);

  const { start, end } = dayWindow(shown, u.timeZone);
  const sessions = await ctx.db
    .select({ id: session.id })
    .from(session)
    .innerJoin(queue, eq(session.queueId, queue.id))
    .where(and(withData(unitId, ctx.now), gte(session.start, new Date(start)), lt(session.start, new Date(end))));
  const days = (await Promise.all(sessions.map((s) => readDay(ctx.db, s.id)))).filter(
    (d): d is SessionDay => d !== null,
  );
  const entryIds = days.flatMap((d) => d.items.map((i) => i.entryId));
  const viaApp =
    entryIds.length === 0
      ? []
      : await ctx.db
          .select({ id: entry.id })
          .from(entry)
          .where(and(inArray(entry.id, entryIds), isNotNull(entry.guardianPatientId)));
  const m = unitDayMetrics(days, new Set(viaApp.map((e) => e.id)), ctx.now);
  const names = new Map((await unitQueues(ctx.db, unitId)).map((q) => [q.id, q.name]));
  const name = (id: string) => names.get(id) ?? "Fila removida";

  return {
    date: shown,
    today,
    fallback,
    hasHistory: lastDay !== null,
    now: new Date(ctx.now).toISOString(),
    empty: m.empty,
    open: m.open,
    wait: {
      averageMin: m.wait.averageMin,
      longest: m.wait.longest && { queue: name(m.wait.longest.queueId), min: m.wait.longest.min },
      calledFromHome: m.wait.calledFromHome,
    },
    byQueue: m.byQueue.map((q) => ({ queue: name(q.queueId), averageMin: q.averageMin, longestMin: q.longestMin })),
    people: m.people,
    waitingNow: m.waitingNow,
  };
}
