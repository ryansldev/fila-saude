import {
  changeVisibility,
  fillFromReserve,
  fromBands,
  INACTIVE_ENTRY_STATES,
  isInternal,
  type SessionConfig,
  sessionMode,
  toBands,
  validateSession,
} from "@fila-saude/domain";
import type { Session, SessionEdit, SessionInput, VisibilityInput } from "@fila-saude/schemas/session";
import { and, asc, eq, gt, gte, inArray, isNull, lt, ne, notInArray } from "drizzle-orm";
import { entry } from "infra/database/municipal/schema/entry";
import { notice } from "infra/database/municipal/schema/notice";
import { queue } from "infra/database/municipal/schema/queue";
import { room } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import { unit } from "infra/database/municipal/schema/unit";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError, domainFields } from "infra/errors";
import { hoursChangedText } from "infra/notices/outbox";
import { type ActionContext, runAction } from "infra/panel/action";
import { inSession } from "infra/queue/day";
import { pathOf } from "infra/queue/path";
import { CONFIGURE, requireUnit, SESSION } from "./common";
import { requireQueue } from "./queues";

type Row = typeof session.$inferSelect;

export async function forSession(db: TenantDatabase, s: Row): Promise<Session> {
  const rooms = await sessionRooms(db, s.id);
  return {
    id: s.id,
    queueId: s.queueId,
    start: s.start.toISOString(),
    end: s.end.toISOString(),
    breaks: s.breaks,
    bands: toBands(
      s.start.getTime(),
      s.end.getTime(),
      s.breaks.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })),
    ).map((b) => ({ start: new Date(b.start).toISOString(), end: new Date(b.end).toISOString() })),
    slots: s.slots,
    taken: s.taken,
    visibility: s.visibility,
    waivesPreRegistration: s.waivesPreRegistration,
    professional: s.professional,
    rooms,
    channelSlots: s.channelSlots,
    state: s.state,
    version: s.version,
  };
}

/** As salas da sessão, cada uma com a fila do caminho que chama (AD-085). */
async function sessionRooms(db: TenantDatabase, sessionId: string) {
  return db
    .select({ roomId: sessionRoom.roomId, queueId: sessionRoom.queueId })
    .from(sessionRoom)
    .where(eq(sessionRoom.sessionId, sessionId));
}

type QueueRow = typeof queue.$inferSelect;
type Time = { start: Date; end: Date };

/**
 * As salas que já chamam, no mesmo horário, noutra sessão planejada ou aberta da unidade (uma sala chama de uma fila
 * só por vez, AD-085).
 */
async function busyRooms(db: TenantDatabase, unitId: string, time: Time, except: string | null) {
  const rows = await db
    .select({ id: sessionRoom.roomId })
    .from(sessionRoom)
    .innerJoin(session, eq(sessionRoom.sessionId, session.id))
    .innerJoin(room, eq(sessionRoom.roomId, room.id))
    .where(
      and(
        eq(room.unitId, unitId),
        inArray(session.state, ["planned", "open"]),
        lt(session.start, time.end),
        gt(session.end, time.start),
        except ? ne(session.id, except) : undefined,
      ),
    );
  return rows.map((r) => r.id);
}

/** AD-085: cada fila tem no máximo uma sessão por vez; a que já tem uma no horário recusa a outra. */
async function queueBusy(db: TenantDatabase, queueId: string, time: Time, except: string | null) {
  const [other] = await db
    .select({ id: session.id })
    .from(session)
    .where(
      and(
        eq(session.queueId, queueId),
        inArray(session.state, ["planned", "open"]),
        lt(session.start, time.end),
        gt(session.end, time.start),
        except ? ne(session.id, except) : undefined,
      ),
    )
    .limit(1);
  if (other) throw new ApiError(400, "invalid_input", { bands: ["a fila já tem uma sessão nesse horário"] });
}

// RN-ENC-05 / AD-016 / AD-085: a configuração valida pelo domínio; erros de campo → 400, regulado público → 409.
async function verify(db: TenantDatabase, s: QueueRow, c: SessionConfig, time: Time, except: string | null) {
  if (isInternal(s)) throw new ApiError(400, "invalid_input", { queueId: ["a fila interna abre com a de entrada"] });
  // Uma sala e uma fila têm uma sessão por vez: as sessões da unidade são conferidas e gravadas uma de cada vez.
  await db.select({ id: unit.id }).from(unit).where(eq(unit.id, s.unitId)).for("update");
  await queueBusy(db, s.id, time, except);
  const { path, names } = await pathOf(db, s);
  const unitRooms = await db
    .select({ id: room.id })
    .from(room)
    .where(and(eq(room.unitId, s.unitId), isNull(room.archivedAt)));
  const v = validateSession(
    {
      mode: sessionMode(s.channels),
      unitRooms: unitRooms.map((r) => r.id),
      path: path.map((q) => ({ id: q.id, label: names.get(q.id) ?? "" })),
      channels: s.channels.map((ch) => ch.channel),
      busyRooms: await busyRooms(db, s.unitId, time, except),
    },
    c,
  );
  if (v.ok) return;
  if (v.error === "regulated_queue") throw new ApiError(409, "regulated_queue");
  throw new ApiError(400, "invalid_input", domainFields(v.fields ?? {}));
}

async function switchRooms(db: TenantDatabase, sessionId: string, rooms: SessionConfig["rooms"]) {
  await db.delete(sessionRoom).where(eq(sessionRoom.sessionId, sessionId));
  if (rooms.length > 0) await db.insert(sessionRoom).values(rooms.map((r) => ({ sessionId, ...r })));
}

export async function requireSession(db: TenantDatabase, id: string) {
  const [row] = await db
    .select({ s: session, queue })
    .from(session)
    .innerJoin(queue, eq(session.queueId, queue.id))
    .where(eq(session.id, id));
  if (!row) throw new ApiError(404, "not_found");
  return row;
}

type Breaks = { start: string; end: string }[];

/**
 * RN-SES-06 (HF1): as faixas recebidas → o início da primeira, o fim da última e os intervalos entre elas, como a
 * sessão guarda; sobrepostas ou encostadas, 400 no campo `bands`.
 */
function fromInput(bands: { start: string; end: string }[]): { start: Date; end: Date; breaks: Breaks } {
  const r = fromBands(bands.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })));
  if (!r.ok) throw new ApiError(400, "invalid_input", { bands: [r.error] });
  const iso = (t: number) => new Date(t).toISOString();
  return {
    start: new Date(r.start),
    end: new Date(r.end),
    breaks: r.breaks.map((b) => ({ start: iso(b.start), end: iso(b.end) })),
  };
}

/** Os intervalos gravados em ordem e no formato da resposta (ISO normalizado). */
const sorted = (breaks: Breaks): Breaks =>
  breaks
    .map((b) => ({ start: new Date(b.start).toISOString(), end: new Date(b.end).toISOString() }))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

// T2.5: sessão avulsa do serviço da unidade.
export async function createSession(ctx: ActionContext, unitId: string, data: SessionInput): Promise<Session> {
  await requireUnit(ctx.db, unitId);
  const s = await requireQueue(ctx.db, data.queueId).catch(() => null);
  if (!s || s.unitId !== unitId) throw new ApiError(400, "invalid_input", { queueId: ["fila desta unidade"] });
  return runAction(ctx, { action: CONFIGURE, target: { kind: "session", id: (x) => x.id }, unitId }, async (tx) => {
    const { start, end, breaks } = fromInput(data.bands);
    await verify(tx, s, data, { start, end }, null);
    const [row] = await tx
      .insert(session)
      .values({
        queueId: s.id,
        start,
        end,
        breaks,
        slots: data.slots,
        channelSlots: data.channelSlots,
        visibility: data.visibility,
        waivesPreRegistration: data.waivesPreRegistration,
        professional: data.professional,
      })
      .returning();
    const fresh = row as Row;
    await switchRooms(tx, fresh.id, data.rooms);
    return forSession(tx, fresh);
  });
}

function lock(current: Row, version: number) {
  if (current.version !== version)
    throw new ApiError(409, "outdated_version", undefined, "A sessão mudou. Recarregue.");
}

async function save(tx: TenantDatabase, current: Row, changes: Partial<typeof session.$inferInsert>): Promise<Row> {
  const [row] = await tx
    .update(session)
    .set({ ...changes, version: current.version + 1 })
    .where(and(eq(session.id, current.id), eq(session.version, current.version)))
    .returning();
  if (!row) throw new ApiError(409, "outdated_version", undefined, "A sessão mudou. Recarregue.");
  return row;
}

export async function editSession(ctx: ActionContext, id: string, data: SessionEdit): Promise<Session> {
  const { s: current, queue: srv } = await requireSession(ctx.db, id);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "session", id }, unitId: srv.unitId }, async (tx) => {
    lock(current, data.version);
    const time = data.bands
      ? fromInput(data.bands)
      : { start: current.start, end: current.end, breaks: sorted(current.breaks) };
    const { start, end, breaks } = time;
    const changedTime =
      start.getTime() !== current.start.getTime() ||
      end.getTime() !== current.end.getTime() ||
      // O jsonb devolve as chaves em outra ordem: os dois lados vão normalizados para comparar.
      JSON.stringify(breaks) !== JSON.stringify(sorted(current.breaks));
    if (changedTime && current.state !== "planned") throw new ApiError(409, "forbidden_transition");
    // Com a sessão aberta, as salas já estão no dia: tirar uma com paciente chamado travaria o encerramento.
    if (data.rooms && current.state !== "planned")
      throw new ApiError(409, "forbidden_transition", undefined, "As salas só mudam antes de abrir a sessão.");
    const slots = data.slots !== undefined ? data.slots : current.slots;
    if (slots !== null && slots < current.taken) {
      throw new ApiError(409, "slots_below_taken", undefined, undefined, { taken: current.taken });
    }
    const rooms = data.rooms ?? (await sessionRooms(tx, id));
    const channelSlots = data.channelSlots ?? current.channelSlots;
    await verify(
      tx,
      srv,
      {
        slots,
        visibility: current.visibility,
        waivesPreRegistration: current.waivesPreRegistration,
        professional: data.professional !== undefined ? data.professional : current.professional,
        rooms,
        channelSlots,
      },
      { start, end },
      id,
    );
    const row = await save(tx, current, {
      start,
      end,
      breaks,
      slots,
      channelSlots,
      ...(data.professional !== undefined ? { professional: data.professional } : {}),
    });
    if (data.rooms) await switchRooms(tx, id, data.rooms);
    if (changedTime) await noticeHoursChanged(tx, row, srv.unitId, { start, end, breaks });
    // RN-PUB-02: vaga a mais vai ao primeiro da reserva.
    const slotMore = current.slots !== null && (slots === null || slots > current.slots);
    if (slotMore && row.visibility === "public" && (row.state === "planned" || row.state === "open")) {
      await inSession(tx, id, async (c) => {
        const r = fillFromReserve(c.session, c.day, c.entries, { queue: c.queue, acceptedPhotos: [] }, ctx.now);
        if (!r.ok) return { result: null };
        return { day: r.state.day, session: r.state.session, entries: r.state.entries, result: null };
      });
      const [fresh] = await tx.select().from(session).where(eq(session.id, id));
      return forSession(tx, fresh ?? row);
    }
    return forSession(tx, row);
  });
}

/** HF3: o horário da sessão planejada mudou: um aviso a cada inscrito com conta (quem veio pelo balcão, não). */
async function noticeHoursChanged(
  tx: TenantDatabase,
  row: Row,
  unitId: string,
  time: { start: Date; end: Date; breaks: Breaks },
) {
  const u = await requireUnit(tx, unitId);
  const people = await tx
    .select({ id: entry.id, guardian: entry.guardianPatientId })
    .from(entry)
    .where(and(eq(entry.sessionId, row.id), notInArray(entry.state, [...INACTIVE_ENTRY_STATES])));
  const breaks = time.breaks.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }));
  const bands = toBands(time.start.getTime(), time.end.getTime(), breaks);
  const rows = people.flatMap((p) =>
    p.guardian
      ? [
          {
            ...hoursChangedText(
              { entryId: p.id, sessionId: row.id, version: row.version },
              { unit: u.name, timeZone: u.timeZone },
              bands,
            ),
            patientId: p.guardian,
            entryId: p.id,
          },
        ]
      : [],
  );
  if (rows.length === 0) return;
  // O aviso anterior que ainda não saiu teria o horário velho: perde a vez para o novo.
  await tx
    .update(notice)
    .set({ state: "stale" })
    .where(
      and(
        eq(notice.kind, "hours_changed"),
        eq(notice.state, "pending"),
        inArray(
          notice.entryId,
          rows.map((r) => r.entryId),
        ),
      ),
    );
  await tx.insert(notice).values(rows).onConflictDoNothing({ target: notice.key });
}

// RN-PUB-03: privada perde a dispensa; pública não vale em serviço regulado.
export async function changeSessionVisibility(ctx: ActionContext, id: string, data: VisibilityInput): Promise<Session> {
  const { s: current, queue: srv } = await requireSession(ctx.db, id);
  return runAction(ctx, { action: SESSION, target: { kind: "session", id }, unitId: srv.unitId }, async (tx) => {
    lock(current, data.version);
    // A visibilidade só muda com a sessão planejada ou aberta (encerrada ou cancelada não recebe ninguém).
    if (current.state !== "planned" && current.state !== "open") throw new ApiError(409, "forbidden_transition");
    const config: SessionConfig = {
      slots: current.slots,
      visibility: current.visibility,
      waivesPreRegistration: current.waivesPreRegistration,
      professional: current.professional,
      rooms: [],
      channelSlots: current.channelSlots,
    };
    const r = changeVisibility(config, data.visibility, sessionMode(srv.channels));
    if (!r.ok) throw new ApiError(409, r.error);
    let waives = r.state.waivesPreRegistration;
    if (data.waivesPreRegistration !== undefined) {
      if (data.waivesPreRegistration && r.state.visibility !== "public") {
        throw new ApiError(400, "invalid_input", { waivesPreRegistration: ["a dispensa só vale em sessão pública"] });
      }
      waives = data.waivesPreRegistration;
    }
    const row = await save(tx, current, { visibility: r.state.visibility, waivesPreRegistration: waives });
    return forSession(tx, row);
  });
}

const FINAL_STATES = INACTIVE_ENTRY_STATES;

// Só planejada e sem pacientes na v0.1 (o remanejamento vem depois).
export async function cancelSession(ctx: ActionContext, id: string): Promise<Session> {
  const { queue: srv } = await requireSession(ctx.db, id);
  return runAction(ctx, { action: SESSION, target: { kind: "session", id }, unitId: srv.unitId }, async (tx) => {
    // Trava a sessão como a inscrição faz: uma inscrição ao mesmo tempo espera e depois a vê cancelada,
    // em vez de cair na reserva de uma sessão que já não existe.
    const [current] = await tx.select().from(session).where(eq(session.id, id)).for("update");
    if (current?.state !== "planned") throw new ApiError(409, "forbidden_transition");
    const [withValue] = await tx
      .select({ id: entry.id })
      .from(entry)
      .where(and(eq(entry.sessionId, id), notInArray(entry.state, [...FINAL_STATES])));
    if (withValue) throw new ApiError(409, "session_has_patients", undefined, "Há pacientes nesta sessão.");
    const row = await save(tx, current, { state: "cancelled" });
    return forSession(tx, row);
  });
}

export async function listSessions(
  ctx: ActionContext,
  unitId: string,
  interval: { from: Date; until: Date },
): Promise<Session[]> {
  const queues = (await ctx.db.select({ id: queue.id }).from(queue).where(eq(queue.unitId, unitId))).map((s) => s.id);
  if (queues.length === 0) return [];
  const rows = await ctx.db
    .select()
    .from(session)
    .where(and(inArray(session.queueId, queues), gte(session.start, interval.from), lt(session.start, interval.until)))
    .orderBy(asc(session.start));
  return Promise.all(rows.map((s) => forSession(ctx.db, s)));
}
