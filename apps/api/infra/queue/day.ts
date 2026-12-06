import { randomBytes } from "node:crypto";
import {
  BOOKKEEPING,
  DEFAULT_CONFIG,
  type Entry,
  type Event,
  effectiveConfig,
  instantToLocal,
  localToInstant,
  modeOf,
  type Queue,
  type SessionDay,
  type SessionSlots,
  splitDay,
  type UnitConfig,
  visibleChange,
} from "@fila-saude/domain";
import { and, eq, gte, lt, ne, sql } from "drizzle-orm";
import { PgTransaction } from "drizzle-orm/pg-core";
import { queue } from "infra/database/municipal/schema/queue";
import { room } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import { unit } from "infra/database/municipal/schema/unit";
import type { TenantDatabase, TenantDb, TenantTx } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { notifyUnit } from "infra/live/notify";
import { saveNotices } from "infra/notices/outbox";
import { sessionEntries, updateEntry } from "./entries";
import { pathOf } from "./path";

type SessionRow = typeof session.$inferSelect;
type QueueRow = typeof queue.$inferSelect;
type UnitRow = typeof unit.$inferSelect;

export const toSessionSlots = (s: SessionRow): SessionSlots => ({
  id: s.id,
  queueId: s.queueId,
  visibility: s.visibility,
  slots: s.slots,
  start: s.start.getTime(),
  taken: s.taken,
});

export const forList = (s: QueueRow): Queue => ({ id: s.id, mode: modeOf(s.channels) });

export const unitConfig = (u: UnitRow): UnitConfig => ({
  ...DEFAULT_CONFIG,
  ...effectiveConfig({ municipality: {}, unit: u.config }),
  timeZone: u.timeZone,
});

async function rows(db: TenantDatabase, sessionId: string, lock: boolean) {
  const q = db
    .select({ s: session, srv: queue, u: unit })
    .from(session)
    .innerJoin(queue, eq(session.queueId, queue.id))
    .innerJoin(unit, eq(queue.unitId, unit.id))
    .where(eq(session.id, sessionId));
  const [row] = lock ? await q.for("update", { of: session }) : await q;
  if (!row) throw new ApiError(404, "not_found");
  return row;
}

/**
 * O dia como o domínio o vê: o guardado junto com a parte do giro, guardada à parte (`splitDay`). No dia gravado
 * antes da separação (`sweep` nulo), a hora do giro ainda está dentro dele.
 */
export const storedDay = sql<SessionDay>`case when ${sessionDay.sweep} is null then ${sessionDay.day} else (${
  sessionDay.day
} - ${sql.raw(`'{${BOOKKEEPING.join(",")}}'::text[]`)}) || ${sessionDay.sweep} end`;

export async function readDay(db: TenantDatabase, sessionId: string): Promise<SessionDay | null> {
  const [row] = await db.select({ day: storedDay }).from(sessionDay).where(eq(sessionDay.sessionId, sessionId));
  return row?.day ?? null;
}

// PD-44: o dia de uma sessão planejada é montado na hora: o caminho da fila de entrada, as salas da sessão e a config
// da unidade. Na v0.1 as salas da sessão começam abertas (a tela da estação não tem "abrir/fechar" ainda).
export async function buildDay(db: TenantDatabase, sessionId: string): Promise<SessionDay> {
  const { s, srv, u } = await rows(db, sessionId, false);
  const ests = await db
    .select({ e: room, queueId: sessionRoom.queueId })
    .from(sessionRoom)
    .innerJoin(room, eq(sessionRoom.roomId, room.id))
    .where(eq(sessionRoom.sessionId, sessionId));
  // AD-085: cada sala chama a fila do caminho que a sessão deu a ela.
  const rooms = ests
    .filter(({ e }) => e.archivedAt === null)
    .map(({ e, queueId }) => ({ id: e.id, queueId, open: true, calledItemId: null }));
  return {
    sessionId: s.id,
    sessionQueueId: srv.id,
    state: "planned",
    items: [],
    calls: [],
    path: (await pathOf(db, srv)).path,
    rooms,
    config: unitConfig(u),
    contingencies: [],
    nextNumber: await nextNumberOfDay(db, srv.id, s.id, s.start, u.timeZone),
    ticketPrefix: srv.prefix ?? "",
    // RN-SES-06: o vão entre as faixas é a pausa planejada de todas as estações.
    ...(s.breaks.length > 0
      ? { breaks: s.breaks.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })) }
      : {}),
  };
}

/**
 * AD-085: a senha segue no dia pela fila de entrada (a sessão da tarde continua a da manhã: C-041), então não há duas
 * senhas iguais no dia. As sessões da mesma fila não se sobrepõem, então a anterior já terminou de numerar.
 */
async function nextNumberOfDay(
  db: TenantDatabase,
  queueId: string,
  sessionId: string,
  start: Date,
  timeZone: string,
): Promise<number> {
  const date = instantToLocal(start.getTime(), timeZone).slice(0, 10);
  const from = localToInstant(`${date}T00:00`, timeZone);
  const next = new Date(Date.parse(`${date}T12:00:00.000Z`) + 864e5).toISOString().slice(0, 10);
  const until = localToInstant(`${next}T00:00`, timeZone);
  const [row] = await db
    .select({ n: sql<number | null>`max((${sessionDay.day}->>'nextNumber')::int)` })
    .from(sessionDay)
    .innerJoin(session, eq(session.id, sessionDay.sessionId))
    .where(
      and(
        eq(session.queueId, queueId),
        ne(session.id, sessionId),
        gte(session.start, new Date(from)),
        lt(session.start, new Date(until)),
      ),
    );
  return row?.n ?? 1;
}

export type SessionContext = {
  tx: TenantTx;
  row: SessionRow;
  rowQueue: QueueRow;
  rowUnit: UnitRow;
  session: SessionSlots;
  queue: Queue;
  /** `null` enquanto planejada (PD-44). */
  day: SessionDay | null;
  /** Entradas que apontam para esta sessão. */
  entries: Entry[];
};

export type Changes<T> = {
  day?: SessionDay | null;
  session?: SessionSlots;
  entries?: Entry[];
  /** Eventos do domínio desta mudança; os que viram aviso ao paciente vão para a outbox (PD-49). */
  events?: Event[];
  result: T;
};

// PD-43 / INV-04: trava a sessão, roda `fn` e grava dia, entradas mudadas e vagas na mesma transação.
export async function inSession<T>(
  db: TenantDb | TenantTx,
  sessionId: string,
  fn: (c: SessionContext) => Promise<Changes<T>>,
): Promise<T> {
  const body = async (tx: TenantTx) => {
    const { s, srv, u } = await rows(tx, sessionId, true);
    const day = await readDay(tx, sessionId);
    const entries = await sessionEntries(tx, sessionId);
    const m = await fn({
      tx,
      row: s,
      rowQueue: srv,
      rowUnit: u,
      session: toSessionSlots(s),
      queue: forList(srv),
      day,
      entries,
    });
    const before = new Map(entries.map((e) => [e.id, JSON.stringify(e)]));
    // Tempo real: as telas são remontadas só quando muda algo que alguém vê (não a hora do giro nem o sinal).
    let changed = false;
    for (const e of m.entries ?? []) {
      if (before.get(e.id) !== JSON.stringify(e)) {
        await updateEntry(tx, e);
        changed = true;
      }
    }
    if (m.events) {
      const local = { unit: u.name, start: s.start, timeZone: u.timeZone };
      await saveNotices(tx, local, m.day ?? day, m.entries ?? entries, m.events);
    }
    const changes: Partial<typeof session.$inferInsert> = {};
    if (m.session && m.session.taken !== s.taken) changes.taken = m.session.taken;
    if (m.day && m.day.state !== "planned" && visibleChange(day, m.day, Date.now())) changed = true;
    if (m.session && m.session.taken !== s.taken) changed = true;
    if (m.day && m.day.state !== "planned") {
      // Recursos: o giro de 5 s que só muda a hora dele e o sinal grava só essa parte; o dia (grande) fica.
      const { visible, bookkeeping } = splitDay(m.day);
      const dayChanged = day === null || JSON.stringify(splitDay(day).visible) !== JSON.stringify(visible);
      await tx
        .insert(sessionDay)
        .values({ sessionId, day: visible, sweep: bookkeeping, qrSecret: randomBytes(32).toString("base64url") })
        .onConflictDoUpdate({
          target: sessionDay.sessionId,
          set: { ...(dayChanged ? { day: visible } : {}), sweep: bookkeeping, updatedAt: new Date() },
        });
      if (m.day.state !== s.state) changes.state = m.day.state;
    }
    if (Object.keys(changes).length > 0) {
      await tx
        .update(session)
        .set({ ...changes, version: s.version + 1 })
        .where(eq(session.id, sessionId));
    }
    if (changed) await notifyUnit(tx, u.id);
    return m.result;
  };
  if (db instanceof PgTransaction) return body(db as TenantTx);
  return (db as TenantDb).transaction(body);
}
