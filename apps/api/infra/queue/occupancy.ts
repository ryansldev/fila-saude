import {
  advancePauses,
  enterRoom as decideEnter,
  firstName,
  instantToLocal,
  localToInstant,
  type Occupancy,
  type Occupant,
  occupancyOf,
  pausedAt,
  type SessionDay,
} from "@fila-saude/domain";
import type { EnteredRoom, RoomOccupancy, StationRooms, TodayRoom } from "@fila-saude/schemas/queue";
import { and, asc, count, desc, eq, gt, inArray, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { CONFIGURE, requireUnit } from "infra/config/common";
import { requireRoom } from "infra/config/rooms";
import { audit } from "infra/database/municipal/schema/audit";
import { staffUser } from "infra/database/municipal/schema/auth";
import { queue } from "infra/database/municipal/schema/queue";
import { room, roomOccupant } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import { unitLink } from "infra/database/municipal/schema/staff";
import { unit } from "infra/database/municipal/schema/unit";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { notifyUnit } from "infra/live/notify";
import { type ActionContext, runAction } from "infra/panel/action";
import { allowed } from "infra/panel/guard";
import { readDay } from "./day";
import { entryNames } from "./panel";
import { caveatsOf, OPERATE, openSession } from "./room";

// AD-086: só quem está na sala opera a sala; entrar, sair e assumir ficam aqui.

const HOUR = 3600_000;

type OccupantRow = Occupant & { name: string };

/**
 * Quem está na sala. Quem ficou de ontem (fechou o navegador sem sair) não tranca a sala de manhã, e quem chega entra
 * como numa sala livre; a exceção é a sessão da noite e a sala com alguém chamado (ver abaixo).
 */
async function occupantOf(db: TenantDatabase, roomId: string, now: number): Promise<OccupantRow | null> {
  const [row] = await db
    .select({ o: roomOccupant, name: staffUser.name, timeZone: unit.timeZone })
    .from(roomOccupant)
    .innerJoin(staffUser, eq(staffUser.id, roomOccupant.userId))
    .innerJoin(room, eq(room.id, roomOccupant.roomId))
    .innerJoin(unit, eq(unit.id, room.unitId))
    .where(eq(roomOccupant.roomId, roomId));
  if (!row) return null;
  // Ficou de ontem: a última ação foi antes de hoje. Segue na sala só na sessão em que estava (aberta, começou até
  // 1 h depois da última ação, como quem entra antes do início da sessão da noite, e ainda no horário) ou com alguém
  // chamado nela, mesmo passada a hora (SL15: a sala não fica livre com alguém chamado). A sessão que abriu depois
  // (a de hoje de manhã, a da noite para quem só trabalhou de manhã) e a esquecida aberta depois do fim não seguram.
  if (row.o.lastActionAt.getTime() < startOfLocalDay(now, row.timeZone)) {
    const [night] = await db
      .select({ id: session.id })
      .from(sessionRoom)
      .innerJoin(session, eq(sessionRoom.sessionId, session.id))
      .where(
        and(
          eq(sessionRoom.roomId, roomId),
          eq(session.state, "open"),
          lte(session.start, new Date(row.o.lastActionAt.getTime() + HOUR)),
          gt(session.end, new Date(now)),
        ),
      )
      .limit(1);
    if (!night) {
      const cur = await openSession(db, roomId);
      const day = cur ? await readDay(db, cur.session.id) : null;
      if (!roomNow(day, roomId, now).called) return null;
    }
  }
  return {
    userId: row.o.userId,
    since: row.o.since.getTime(),
    lastActionAt: row.o.lastActionAt.getTime(),
    name: row.name,
  };
}

async function ownRow(db: TenantDatabase, roomId: string, userId: string): Promise<OccupantRow | null> {
  const [row] = await db
    .select({ o: roomOccupant, name: staffUser.name })
    .from(roomOccupant)
    .innerJoin(staffUser, eq(staffUser.id, roomOccupant.userId))
    .where(and(eq(roomOccupant.roomId, roomId), eq(roomOccupant.userId, userId)));
  return row
    ? { userId, name: row.name, since: row.o.since.getTime(), lastActionAt: row.o.lastActionAt.getTime() }
    : null;
}

/** Quem está na sala agora, pela regra de hoje (para a lista de Salas). */
export const currentOccupant = (db: TenantDatabase, roomId: string, now: number) => occupantOf(db, roomId, now);

/** Quantas salas a pessoa assumiu na última hora (a auditoria é a fonte: não some com a sala). */
async function takeOversLastHour(db: TenantDatabase, userId: string, now: number): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(audit)
    .where(
      and(
        eq(audit.userId, userId),
        eq(audit.action, OPERATE),
        eq(audit.targetKind, "room"),
        sql`${audit.data}->>'command' = 'take_over'`,
        gt(audit.at, new Date(now - HOUR)),
      ),
    );
  return row?.n ?? 0;
}

/** O que a sala está fazendo agora: quem está chamado (e desde quando) e a pausa, pelo dia da sessão aberta. */
function roomNow(day: SessionDay | null, roomId: string, now: number) {
  // A pausa como está agora (a marcada em minutos só ganha a hora de volta quando começa).
  const r = (day ? advancePauses(day, now) : null)?.rooms.find((x) => x.id === roomId);
  if (!day || !r) return { called: null, paused: false, pausedUntil: null };
  const item = r.calledItemId ? day.items.find((i) => i.id === r.calledItemId) : undefined;
  const call = item && day.calls.findLast((c) => c.itemId === item.id);
  const pause = r.pause;
  // No intervalo entre as faixas (RN-SES-06) a volta é o fim do intervalo.
  const lunch = day.breaks?.find((b) => b.start <= now && now < b.end);
  return {
    called: item ? { item, since: call ? call.at : now } : null,
    paused: !item && pausedAt(day, r, now),
    pausedUntil: lunch ? lunch.end : pause && "until" in pause ? (pause.until ?? null) : null,
  };
}

async function situation(db: TenantDatabase, roomId: string, me: string, now: number, takeOvers?: number) {
  const occupant = await occupantOf(db, roomId, now);
  const cur = await openSession(db, roomId);
  const day = cur ? await readDay(db, cur.session.id) : null;
  const state = roomNow(day, roomId, now);
  const input = {
    occupant,
    me,
    calledSince: state.called?.since ?? null,
    paused: state.paused,
    pausedUntil: state.pausedUntil,
    takeOversLastHour: takeOvers ?? (await takeOversLastHour(db, me, now)),
    now,
  };
  return { occupant, state, input, occupancy: occupancyOf(input) };
}

async function forScreen(
  db: TenantDatabase,
  o: Occupancy,
  occupant: OccupantRow | null,
  state: ReturnType<typeof roomNow>,
  serves: boolean,
): Promise<RoomOccupancy> {
  const name = firstName(occupant?.name ?? "");
  switch (o.kind) {
    case "free":
    case "mine":
      return { kind: o.kind };
    case "serving": {
      const item = state.called?.item;
      // O nome do paciente só para quem atende a fila da sala (como na estação); para os outros, só a senha.
      const names = item && serves ? await entryNames(db, [item.entryId]) : new Map<string, string>();
      return {
        kind: "serving",
        name,
        ticket: item?.ticket ?? "",
        patient: firstName(item ? (names.get(item.entryId) ?? "") : ""),
        sinceMin: o.sinceMin,
      };
    }
    case "paused":
      return { kind: "paused", name, until: o.until === null ? null : new Date(o.until).toISOString() };
    case "in_use":
      return { kind: "in_use", name, idleMin: o.idleMin };
    case "idle":
      return { kind: "idle", name, idleMin: o.idleMin, canTakeOver: o.canTakeOver };
  }
}

/** Entrar, sair e avisar não dependem da fila de agora: só de operar alguma estação na unidade. */
const inUnit = (ctx: ActionContext, unitId: string) => caveatsOf(ctx, unitId, null);

/**
 * Entrar na sala (AD-086): a livre ocupa, a parada há 30 min só com `takeOver`, até 3 por hora. Uma pessoa, uma sala:
 * entrar noutra sai da anterior, a não ser que nela haja alguém chamado (ficaria sem quem finalize).
 */
export async function enterRoom(
  ctx: ActionContext,
  roomId: string,
  takeOver: boolean,
  auto = false,
): Promise<EnteredRoom> {
  const e = await requireRoom(ctx.db, roomId);
  // A estação abrindo sozinha na sala em que a pessoa já está não é ação de gente: não conta nos 30 min, nem vai
  // para a auditoria.
  if (auto && (await ownRow(ctx.db, roomId, ctx.actor.userId)))
    return { state: "stayed", takeOversLastHour: await takeOversLastHour(ctx.db, ctx.actor.userId, ctx.now) };
  let from: string | null = null;
  let state: EnteredRoom["state"] = "entered";
  return runAction(
    ctx,
    {
      action: OPERATE,
      target: { kind: "room", id: roomId },
      unitId: e.unitId,
      // Entrar não depende da fila de agora (a sala de "mais tarde hoje" pode chamar agora outra ocupação): quem não
      // atende a fila só não chama, e a estação mostra por quê.
      caveats: inUnit(ctx, e.unitId),
      data: () => ({
        command: state === "took_over" ? "take_over" : state === "stayed" ? "stay" : "enter",
        ...(from ? { from } : {}),
      }),
    },
    async (tx) => {
      // Uma pessoa, uma sala: dois "entrar" da mesma pessoa (duas abas) ficam em série. Depois, a mesma ordem dos
      // comandos: a sala (ninguém chama nela enquanto alguém entra).
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`room_occupant:${ctx.actor.userId}`}))`);
      // A sala de antes (com o advisory, só esta pessoa a muda) e a nova, travadas por id: duas pessoas trocando de
      // sala uma com a outra não se travam.
      const [prev] = await tx
        .select({ roomId: roomOccupant.roomId })
        .from(roomOccupant)
        .where(and(eq(roomOccupant.userId, ctx.actor.userId), ne(roomOccupant.roomId, roomId)));
      const ids = [roomId, ...(prev ? [prev.roomId] : [])].sort();
      await tx.execute(sql`select 1 from ${room} where ${inArray(room.id, ids)} order by ${room.id} for update`);
      // Arquivada enquanto esperava a trava: não entra numa sala que já não existe.
      const [alive] = await tx
        .select({ id: room.id })
        .from(room)
        .where(and(eq(room.id, roomId), isNull(room.archivedAt)));
      if (!alive) throw new ApiError(404, "not_found");
      const now = await situation(tx, roomId, ctx.actor.userId, ctx.now);
      const r = decideEnter(now.input, takeOver);
      if (!r.ok) {
        if (r.error === "take_over_limit")
          throw new ApiError(409, "take_over_limit", undefined, "Você já assumiu 3 salas na última hora.");
        throw new ApiError(409, "room_occupied", undefined, undefined, {
          reason: r.reason,
          name: firstName(now.occupant?.name ?? ""),
          ...(now.occupancy.kind === "in_use" || now.occupancy.kind === "idle"
            ? { idleMin: now.occupancy.idleMin }
            : {}),
        });
      }
      state = r.state;
      if (r.state === "stayed") {
        // Confirmar "estou aqui" é ação de gente: a sala não fica "parada" para outra pessoa assumir.
        await tx
          .update(roomOccupant)
          .set({ lastActionAt: new Date(ctx.now) })
          .where(eq(roomOccupant.roomId, roomId));
        return { state, takeOversLastHour: now.input.takeOversLastHour };
      }
      if (prev) await leavePrevious(tx, ctx.actor.userId, prev.roomId, ctx.now);
      from = now.occupant?.userId ?? null;
      const at = new Date(ctx.now);
      await tx.delete(roomOccupant).where(eq(roomOccupant.roomId, roomId));
      await tx.insert(roomOccupant).values({ roomId, userId: ctx.actor.userId, since: at, lastActionAt: at });
      return { state, takeOversLastHour: now.input.takeOversLastHour + (r.state === "took_over" ? 1 : 0) };
    },
  );
}

/** Sai da sala de antes (já travada): só a linha desta pessoa; a de ontem, parada, sai sem conferir. */
async function leavePrevious(db: TenantDatabase, userId: string, prev: string, now: number) {
  // Lida antes da trava: alguém pode ter assumido ou liberado a sala nesse meio-tempo; aí ela já não é desta pessoa.
  const [still] = await db
    .select({ roomId: roomOccupant.roomId })
    .from(roomOccupant)
    .where(and(eq(roomOccupant.roomId, prev), eq(roomOccupant.userId, userId)));
  if (!still) return;
  if (await occupantOf(db, prev, now)) await requireNobodyCalled(db, prev, now);
  await db.delete(roomOccupant).where(and(eq(roomOccupant.roomId, prev), eq(roomOccupant.userId, userId)));
}

async function requireNobodyCalled(db: TenantDatabase, roomId: string, now: number) {
  const cur = await openSession(db, roomId);
  const day = cur ? await readDay(db, cur.session.id) : null;
  const called = roomNow(day, roomId, now).called;
  if (called)
    throw new ApiError(
      409,
      "room_has_call",
      undefined,
      `Finalize o atendimento de ${called.item.ticket} antes de sair da sala.`,
    );
}

/** Sair da sala: só quem está nela, e sem ninguém chamado. */
export async function leaveRoom(ctx: ActionContext, roomId: string): Promise<void> {
  const e = await requireRoom(ctx.db, roomId);
  // A sala já é de outra pessoa (ou de ninguém): nada a fazer, e nada na auditoria.
  const [mine] = await ctx.db
    .select({ roomId: roomOccupant.roomId })
    .from(roomOccupant)
    .where(and(eq(roomOccupant.roomId, roomId), eq(roomOccupant.userId, ctx.actor.userId)));
  if (!mine) return;
  await runAction(
    ctx,
    {
      action: OPERATE,
      target: { kind: "room", id: roomId },
      unitId: e.unitId,
      caveats: inUnit(ctx, e.unitId),
      data: () => ({ command: "leave" }),
    },
    async (tx) => {
      await tx.execute(sql`select 1 from ${room} where ${room.id} = ${roomId} for update`);
      // Assumiram a sala entre a conferência e a trava: nada a fazer (o chamado é de outra pessoa).
      const [still] = await tx
        .select({ roomId: roomOccupant.roomId })
        .from(roomOccupant)
        .where(and(eq(roomOccupant.roomId, roomId), eq(roomOccupant.userId, ctx.actor.userId)));
      if (!still) return;
      await requireNobodyCalled(tx, roomId, ctx.now);
      await tx
        .delete(roomOccupant)
        .where(and(eq(roomOccupant.roomId, roomId), eq(roomOccupant.userId, ctx.actor.userId)));
    },
  );
}

const ALREADY_SENT = new Error("not_me já enviado");

/**
 * "Não fui eu que saí": quem perdeu a sala avisa a coordenação; fica na auditoria com quem assumiu. Só de quem perdeu:
 * a última entrada na sala tem de ter tirado essa pessoa (`from`).
 */
export async function notMe(ctx: ActionContext, roomId: string): Promise<void> {
  const e = await requireRoom(ctx.db, roomId);
  const occupant = await occupantOf(ctx.db, roomId, ctx.now);
  if (!occupant || occupant.userId === ctx.actor.userId || !(await tookFrom(ctx.db, roomId, ctx.actor.userId)))
    throw new ApiError(409, "room_not_yours", undefined, "Só quem saiu da sala avisa que não foi quem saiu.");
  await runAction(
    ctx,
    {
      action: OPERATE,
      target: { kind: "room", id: roomId },
      unitId: e.unitId,
      caveats: inUnit(ctx, e.unitId),
      data: () => ({ command: "not_me", occupant: occupant.userId }),
    },
    async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`not_me:${roomId}:${ctx.actor.userId}`}))`);
      // Um aviso por sala assumida: tocar de novo (ou o pedido repetido) não manda outro.
      const [sent] = await tx
        .select({ id: audit.id })
        .from(audit)
        .where(
          and(
            eq(audit.targetKind, "room"),
            eq(audit.targetId, roomId),
            eq(audit.userId, ctx.actor.userId),
            sql`${audit.data}->>'command' = 'not_me'`,
            sql`${audit.at} > (select max(a.at) from ${audit} a where a.target_id = ${roomId} and a.data->>'command' = 'take_over')`,
          ),
        )
        .limit(1);
      if (sent) throw ALREADY_SENT;
    },
  ).catch((e) => {
    // Já avisado: a transação volta (sem outra linha na auditoria) e a resposta é a mesma.
    if (e !== ALREADY_SENT) throw e;
  });
}

/**
 * Liberar a sala (gestão da unidade, a mesma de configurar as salas): tira quem está nela, mesmo atendendo ou em
 * pausa. É a saída para a sala largada (a pessoa foi embora com alguém chamado), que ninguém assume (AD-086): quem
 * entrar depois finaliza o atendimento que ficou aberto. Fica na auditoria com quem estava.
 */
export async function releaseRoom(ctx: ActionContext, roomId: string): Promise<void> {
  const e = await requireRoom(ctx.db, roomId);
  let from: string | null = null;
  await runAction(
    ctx,
    {
      action: CONFIGURE,
      target: { kind: "room", id: roomId },
      unitId: e.unitId,
      data: () => ({ command: "release", ...(from ? { from } : {}) }),
    },
    async (tx) => {
      await tx.execute(sql`select 1 from ${room} where ${room.id} = ${roomId} for update`);
      const [gone] = await tx.delete(roomOccupant).where(eq(roomOccupant.roomId, roomId)).returning();
      from = gone?.userId ?? null;
    },
  );
}

/**
 * Logout consciente: a pessoa sai de todas as salas em que está. Com alguém chamado numa delas, recusa (o atendimento
 * em andamento ficaria sem quem finalize). Sem permissão a conferir: sair do painel vale para qualquer pessoa logada.
 */
export async function leaveRoomsOnSignOut(db: TenantDatabase, userId: string, now: number): Promise<void> {
  await db.transaction(async (tx) => {
    // Mesma ordem de entrar: a pessoa (um "entrar" seu em outra aba espera) e as salas, por id.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`room_occupant:${userId}`}))`);
    const rows = await tx
      .select({ roomId: roomOccupant.roomId, unitId: room.unitId })
      .from(roomOccupant)
      .innerJoin(room, eq(room.id, roomOccupant.roomId))
      .where(eq(roomOccupant.userId, userId))
      .orderBy(asc(roomOccupant.roomId));
    if (rows.length === 0) return;
    await tx.execute(
      sql`select 1 from ${room} where ${inArray(
        room.id,
        rows.map((r) => r.roomId),
      )} order by ${room.id} for update`,
    );
    for (const r of rows) await requireNobodyCalled(tx, r.roomId, now);
    await tx.delete(roomOccupant).where(eq(roomOccupant.userId, userId));
    await tx.insert(audit).values(
      rows.map((r) => ({
        userId,
        action: OPERATE,
        targetKind: "room",
        targetId: r.roomId,
        unitId: r.unitId,
        data: { command: "sign_out" },
        at: new Date(now),
      })),
    );
    for (const unitId of new Set(rows.map((r) => r.unitId))) await notifyUnit(tx, unitId);
  });
}

/** A sala foi assumida de `userId`: a última entrada nela (não o "continuo aqui") tirou essa pessoa. */
async function tookFrom(db: TenantDatabase, roomId: string, userId: string): Promise<boolean> {
  const [last] = await db
    .select({ data: audit.data })
    .from(audit)
    .where(
      and(
        eq(audit.targetKind, "room"),
        eq(audit.targetId, roomId),
        sql`${audit.data}->>'command' in ('enter', 'take_over')`,
      ),
    )
    .orderBy(desc(audit.at))
    .limit(1);
  return last?.data?.command === "take_over" && last.data.from === userId;
}

/**
 * AD-086, dentro da transação do comando: só quem está na sala opera; a ação conta como a última (a sala não fica
 * "parada" para ser assumida). Trava a sala antes do dia, na mesma ordem de entrar.
 */
export async function requireOccupant(db: TenantDatabase, roomId: string, userId: string, now: number) {
  await db.execute(sql`select 1 from ${room} where ${room.id} = ${roomId} for update`);
  // A própria pessoa segue dona da sala mesmo parada desde ontem (a regra de ontem é para quem chega).
  const [own] = await db
    .select({ roomId: roomOccupant.roomId })
    .from(roomOccupant)
    .where(and(eq(roomOccupant.roomId, roomId), eq(roomOccupant.userId, userId)));
  const occupant = own ? { userId, name: "" } : await occupantOf(db, roomId, now);
  if (!occupant)
    throw new ApiError(
      409,
      "room_not_entered",
      undefined,
      "Entre na sala antes de chamar (Estação, “trocar de sala”).",
    );
  if (occupant.userId !== userId)
    throw new ApiError(409, "room_not_yours", undefined, `${firstName(occupant.name)} está nesta sala agora.`, {
      name: firstName(occupant.name),
    });
  await db
    .update(roomOccupant)
    .set({ lastActionAt: new Date(now) })
    .where(eq(roomOccupant.roomId, roomId));
}

/** Quem está na sala, para a tela da estação; quem não agiu hoje (parado) não conta. */
export async function occupantForScreen(db: TenantDatabase, roomId: string, me: string, now: number) {
  // A própria linha conta sempre (como nos comandos): a tela não diz "você não está mais nesta sala" à toa.
  const o = (await occupantOf(db, roomId, now)) ?? (await ownRow(db, roomId, me));
  if (!o) return null;
  const mine = o.userId === me;
  return {
    mine,
    name: firstName(o.name),
    since: new Date(o.since).toISOString(),
    // Só quem perdeu a sala para outra pessoa vê o "não fui eu que saí".
    tookOver: !mine && (await tookFrom(db, roomId, me)),
  };
}

/**
 * A lista "em qual sala você está?" (estacao-sala.md): as salas ativas da unidade, com o que cada uma chama agora e
 * mais tarde hoje (sessões planejadas ou abertas) e se a pessoa atende essa fila, e quem está em cada uma.
 */
export async function stationRooms(ctx: ActionContext, unitId: string): Promise<StationRooms> {
  const u = await requireUnit(ctx.db, unitId);
  // A lista é de quem opera alguma estação na unidade; a fila de cada sala diz depois se a pessoa a atende.
  if (!(await allowed(ctx.actor.profiles, OPERATE, unitId, caveatsOf(ctx, unitId, null))))
    throw new ApiError(403, "no_permission");
  const rooms = await ctx.db
    .select({ id: room.id, name: room.name })
    .from(room)
    .where(and(eq(room.unitId, unitId), isNull(room.archivedAt)))
    .orderBy(asc(room.name));
  const endOfDay = endOfLocalDay(ctx.now, u.timeZone);
  const slots = await ctx.db
    .select({
      roomId: sessionRoom.roomId,
      queueId: queue.id,
      queue: queue.name,
      occupations: queue.occupations,
      start: session.start,
      end: session.end,
      state: session.state,
    })
    .from(sessionRoom)
    .innerJoin(session, eq(sessionRoom.sessionId, session.id))
    .innerJoin(queue, eq(sessionRoom.queueId, queue.id))
    .where(
      and(
        eq(queue.unitId, unitId),
        or(
          eq(session.state, "open"),
          and(eq(session.state, "planned"), gt(session.end, new Date(ctx.now)), lt(session.start, new Date(endOfDay))),
        ),
      ),
    )
    .orderBy(asc(session.start));
  const mine = new Set(
    (
      await ctx.db
        .select({ occupation: unitLink.occupation })
        .from(unitLink)
        .where(and(eq(unitLink.userId, ctx.actor.userId), eq(unitLink.unitId, unitId)))
    ).map((l) => l.occupation as string),
  );
  const ids = rooms.map((r) => r.id);
  const occupied = new Set(
    ids.length === 0
      ? []
      : (
          await ctx.db
            .select({ roomId: roomOccupant.roomId })
            .from(roomOccupant)
            .where(inArray(roomOccupant.roomId, ids))
        ).map((o) => o.roomId),
  );
  const takeOvers = await takeOversLastHour(ctx.db, ctx.actor.userId, ctx.now);
  const list: StationRooms["rooms"] = [];
  for (const r of rooms) {
    const own = slots.filter((s) => s.roomId === r.id);
    const slot = (s: (typeof own)[number]) => ({
      queueId: s.queueId,
      queue: s.queue,
      occupations: s.occupations as StationRooms["rooms"][number]["later"][number]["occupations"],
      serves: s.occupations.some((o) => mine.has(o)),
      from: s.start.toISOString(),
      until: s.end.toISOString(),
    });
    // A sessão aberta é a de agora; sem ela, a planejada que já devia ter começado.
    // Com duas abertas (a de ontem não encerrada), a mais recente, como na estação e nos comandos (`openSession`).
    const current = own.filter((s) => s.state === "open").at(-1) ?? own.find((s) => s.start.getTime() <= ctx.now);
    // Só a sala com alguém dentro precisa do dia: as livres são a maioria e respondem sem ler nada.
    const occupancy: RoomOccupancy = occupied.has(r.id)
      ? await (async () => {
          const s = await situation(ctx.db, r.id, ctx.actor.userId, ctx.now, takeOvers);
          return forScreen(ctx.db, s.occupancy, s.occupant, s.state, current ? slot(current).serves : false);
        })()
      : { kind: "free" };
    list.push({
      id: r.id,
      name: r.name,
      now: current ? slot(current) : null,
      // A planejada que já devia ter começado (a aberta antes passou da hora) também, para quem a atende achar a sala.
      later: own.filter((s) => s !== current && (s.start.getTime() > ctx.now || s.state === "planned")).map(slot),
      occupancy,
    });
  }
  return {
    now: new Date(ctx.now).toISOString(),
    timeZone: u.timeZone,
    takeOversLastHour: takeOvers,
    rooms: list,
  };
}

/**
 * As salas em Atendimentos do dia, para quem está no balcão: a situação e a senha, sem nenhum nome. `open` são as
 * sessões abertas, da mais antiga para a mais recente, com o dia já lido (com duas na sala, vale a mais recente).
 */
export async function roomsToday(
  db: TenantDatabase,
  rooms: { id: string; name: string }[],
  open: { id: string; roomIds: string[]; day: SessionDay | null }[],
  now: number,
): Promise<TodayRoom[]> {
  const ids = rooms.map((r) => r.id);
  const rows =
    ids.length === 0
      ? []
      : await db.select({ id: roomOccupant.roomId }).from(roomOccupant).where(inArray(roomOccupant.roomId, ids));
  const occupied = new Set(rows.map((o) => o.id));
  return Promise.all(
    rooms.map(async ({ id, name }) => {
      const cur = open.findLast((s) => s.roomIds.includes(id));
      const state = roomNow(cur?.day ?? null, id, now);
      const base = { id, name, sessionId: cur?.id ?? null, ticket: null, until: null };
      if (state.called) return { ...base, state: "serving" as const, ticket: state.called.item.ticket };
      if (!occupied.has(id) || !(await occupantOf(db, id, now))) return { ...base, state: "empty" as const };
      if (!state.paused) return { ...base, state: "ready" as const };
      const until = state.pausedUntil === null ? null : new Date(state.pausedUntil).toISOString();
      return { ...base, state: "paused" as const, until };
    }),
  );
}

function startOfLocalDay(now: number, timeZone: string): number {
  return localToInstant(`${instantToLocal(now, timeZone).slice(0, 10)}T00:00`, timeZone);
}

function endOfLocalDay(now: number, timeZone: string): number {
  const date = instantToLocal(now, timeZone).slice(0, 10);
  const next = new Date(Date.parse(`${date}T12:00:00.000Z`) + 864e5).toISOString().slice(0, 10);
  return localToInstant(`${next}T00:00`, timeZone);
}
