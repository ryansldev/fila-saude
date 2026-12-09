import { type SessionDay, signalAlerts } from "@fila-saude/domain";
import type { SignalAlertOutput } from "@fila-saude/schemas/unit";
import { and, asc, count, eq, isNotNull, isNull, lt, max, or } from "drizzle-orm";
import { requireUnit } from "infra/config/common";
import { queue } from "infra/database/municipal/schema/queue";
import { room } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import { tv } from "infra/database/municipal/schema/tv";
import type { TenantDatabase } from "infra/database/tenants";
import type { ActionContext } from "infra/panel/action";
import { storedDay } from "infra/queue/day";
import { fromUnitStaff } from "infra/queue/panel";

/** Grava o sinal de vida no máximo a cada 20 s, como a TV (RN-TV-06). */
const SIGNAL_MS = 20_000;

/** RN-SES-05: a estação aberta no painel dá sinal de vida a cada leitura e a cada comando. */
export async function roomSignal(db: TenantDatabase, roomId: string, now: number): Promise<void> {
  await db
    .update(room)
    .set({ lastSignalAt: new Date(now) })
    .where(and(eq(room.id, roomId), or(isNull(room.lastSignalAt), lt(room.lastSignalAt, new Date(now - SIGNAL_MS)))));
}

const time = (d: Date | null | undefined): number | null => (d instanceof Date ? d.getTime() : null);

/**
 * O sinal de vida da unidade da sessão (PV5 da AD-076): se ela tem TV pareada, o último sinal das TVs e o
 * das estações da sessão. A regra de qual conta é do domínio (`trackOutage`).
 */
export async function sessionSignal(
  db: TenantDatabase,
  sessionId: string,
): Promise<{ hasTv: boolean; tvSignalAt: number | null; roomSignalAt: number | null }> {
  const [rooms] = await db
    .select({ at: max(room.lastSignalAt) })
    .from(sessionRoom)
    .innerJoin(room, eq(room.id, sessionRoom.roomId))
    .where(and(eq(sessionRoom.sessionId, sessionId), isNull(room.archivedAt)));
  const [tvs] = await db
    .select({ n: count(tv.id), at: max(tv.lastSignalAt) })
    .from(session)
    .innerJoin(queue, eq(queue.id, session.queueId))
    .innerJoin(tv, eq(tv.unitId, queue.unitId))
    .where(and(eq(session.id, sessionId), isNull(tv.revokedAt), isNotNull(tv.pairedAt)));
  return { hasTv: (tvs?.n ?? 0) > 0, tvSignalAt: time(tvs?.at), roomSignalAt: time(rooms?.at) };
}

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * QP2 (AD-076): a TV e as estações sem sinal na unidade, para a faixa do painel, para quem tem ação da fila nela.
 * As TVs primeiro, depois as estações na ordem do cadastro. A regra de quem entra é do domínio (`signalAlerts`).
 */
export async function unitSignalAlerts(ctx: ActionContext, unitId: string): Promise<SignalAlertOutput[]> {
  await requireUnit(ctx.db, unitId);
  await fromUnitStaff(ctx, unitId);
  const open = await ctx.db
    .select({ start: session.start, end: session.end, day: storedDay })
    .from(session)
    .innerJoin(queue, eq(session.queueId, queue.id))
    .innerJoin(sessionDay, eq(sessionDay.sessionId, session.id))
    .where(and(eq(queue.unitId, unitId), eq(session.state, "open")));
  if (open.length === 0) return [];
  const tvs = await ctx.db
    .select({ id: tv.id, name: tv.name, at: tv.lastSignalAt })
    .from(tv)
    .where(and(eq(tv.unitId, unitId), isNull(tv.revokedAt), isNotNull(tv.pairedAt)))
    .orderBy(asc(tv.pairedAt));
  const rooms = await ctx.db
    .select({ id: room.id, name: room.name, at: room.lastSignalAt })
    .from(room)
    .where(and(eq(room.unitId, unitId), isNull(room.archivedAt)))
    .orderBy(asc(room.createdAt));
  const names = new Map<string, string | null>([
    ...tvs.map((t) => [t.id, t.name] as const),
    ...rooms.map((e) => [e.id, e.name] as const),
  ]);
  return signalAlerts({
    sessions: open.map((s) => ({ day: s.day as SessionDay, start: s.start.getTime(), end: s.end.getTime() })),
    tvs: tvs.map((t) => ({ id: t.id, signalAt: time(t.at) })),
    rooms: rooms.map((e) => ({ id: e.id, signalAt: time(e.at) })),
    now: ctx.now,
  }).map((a) => ({ kind: a.kind, id: a.id, name: names.get(a.id) ?? null, since: iso(a.since) }));
}
