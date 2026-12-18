import {
  type Action,
  advancePauses,
  averageTime,
  type Call,
  callAgainAt,
  callNext,
  close,
  closeQueue,
  closeRoom,
  closingConsequence,
  destinationsOf,
  type Entry,
  type Event,
  eligible,
  entryClosed,
  entryOutcome,
  entryQueue,
  fillFromReserve,
  finish,
  firstName,
  noShow,
  OPERATE_CAVEAT,
  type PauseBack,
  pausedAt,
  pauseNow,
  pauseRoom,
  type QueueItem,
  type ReferredOutside,
  type Result,
  type RiskLevel,
  recall,
  reopenRoom,
  resumeRoom,
  type SessionDay,
  scheduledUntil,
  serveBeforePause,
  sessionOrigin,
  showedUp,
  showedUpAt,
  TARGET_TIME_MIN,
  toleranceExceeded,
  undoShowedUp,
  waitingBeforePause,
} from "@fila-saude/domain";
import type { RoomCommand, RoomOperation } from "@fila-saude/schemas/queue";
import { and, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { SESSION } from "infra/config/common";
import { requireRoom } from "infra/config/rooms";
import { entry } from "infra/database/municipal/schema/entry";
import { queue } from "infra/database/municipal/schema/queue";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import { unitLink } from "infra/database/municipal/schema/staff";
import { tv } from "infra/database/municipal/schema/tv";
import { unit } from "infra/database/municipal/schema/unit";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { allowed, type Caveats } from "infra/panel/guard";
import { inSession, readDay, type SessionContext, unitConfig } from "./day";
import { occupantForScreen, requireOccupant } from "./occupancy";
import { entryNames } from "./panel";
import { stageOf } from "./path";
import { roomSignal } from "./signal";

const IN_QUEUE = 3;
const MIN = 60_000;
/** Sem cor confirmada (ainda não triado), o tempo-alvo da pílula "o mais antigo". */
const UNCOLORED_TARGET_MIN = 30;

const targetTime = (day: SessionDay, i: QueueItem): number =>
  i.confirmedUrgency || i.attendedIn.some((q) => stageOf(day, q) === "triage")
    ? TARGET_TIME_MIN[i.risk]
    : UNCOLORED_TARGET_MIN;

export const OPERATE: Action = "operate_calls";

type RoomRow = Awaited<ReturnType<typeof requireRoom>>;

/** A sessão aberta da sala e a fila do caminho que a sala chama nela (AD-085); `null` sem sessão aberta. */
export type Current = {
  session: { id: string; queue: string; state: string };
  queue: { id: string; classifiesRisk: boolean; occupations: string[] };
};

const pathQueue = alias(queue, "path_queue");

export async function openSession(db: TenantDatabase, roomId: string): Promise<Current | null> {
  const [row] = await db
    .select({
      id: session.id,
      queue: queue.name,
      state: session.state,
      queueId: pathQueue.id,
      classifiesRisk: pathQueue.classifiesRisk,
      occupations: pathQueue.occupations,
    })
    .from(sessionRoom)
    .innerJoin(session, eq(sessionRoom.sessionId, session.id))
    .innerJoin(queue, eq(session.queueId, queue.id))
    .innerJoin(pathQueue, eq(sessionRoom.queueId, pathQueue.id))
    .where(and(eq(sessionRoom.roomId, roomId), eq(session.state, "open")))
    .orderBy(desc(session.start))
    .limit(1);
  if (!row) return null;
  return {
    session: { id: row.id, queue: row.queue, state: row.state },
    queue: { id: row.queueId, classifiesRisk: row.classifiesRisk, occupations: row.occupations },
  };
}

/**
 * PD-46 / AD-085: a ressalva de `operate_calls`: quem opera tem, na unidade, uma ocupação que a fila da sala aceita
 * agora. Sem sessão aberta a sala não chama ninguém, e a tela só mostra isso.
 */
export const caveatsOf = (ctx: ActionContext, unitId: string, current: Current | null): Caveats => ({
  [OPERATE_CAVEAT]: async () => {
    if (!current) return true;
    if (current.queue.occupations.length === 0) return false;
    const [link] = await ctx.db
      .select({ id: unitLink.userId })
      .from(unitLink)
      .where(
        and(
          eq(unitLink.userId, ctx.actor.userId),
          eq(unitLink.unitId, unitId),
          inArray(unitLink.occupation, current.queue.occupations as (typeof unitLink.$inferSelect)["occupation"][]),
        ),
      )
      .limit(1);
    return link !== undefined;
  },
});

// A prioridade de quem está chamado e, na triagem, a ficha para classificar (RN-RISCO-01/06): uma leitura só.
async function calledData(db: TenantDatabase, entryId: string, triage: boolean) {
  const [e] = await db.select({ c: entry.classification, p: entry.priority }).from(entry).where(eq(entry.id, entryId));
  const priority = e?.p.groups ?? [];
  if (!triage) return { priority };
  const form = e && { suggestedRisk: e.c.level, rule: e.c.rule, support: e.c.support };
  return { priority, triage: form };
}

async function build(
  db: TenantDatabase,
  e: RoomRow,
  cur: Current | null,
  day: SessionDay | null,
  now: number,
  who: Operator,
  notice: RoomOperation["notice"] = null,
): Promise<RoomOperation> {
  const { classifies } = who;
  const s = cur?.session ?? null;
  const here = cur?.queue ?? null;
  // O relógio da pausa até agora (a varredura grava o mesmo a cada giro).
  const current = day ? advancePauses(day, now) : null;
  const est = current?.rooms.find((x) => x.id === e.id);
  const item = est?.calledItemId ? day?.items.find((i) => i.id === est.calledItemId) : undefined;
  const waitingHere = day && est ? eligible(day, e.id) : [];
  const remote = day ? day.items.filter((i) => i.state === "remote" && i.queueId === here?.id) : [];
  const onTheWay = [...remote].sort((a, b) => a.number - b.number).slice(0, IN_QUEUE);
  const upcoming = waitingHere.slice(0, IN_QUEUE);
  // Opção C: quem chegou no prazo e espera a estação responder "atender antes de pausar?".
  const order =
    current && est?.pause?.state === "asking" ? inCallOrder(current, e.id, now) : { items: [], canServe: false };
  const asked = order.items;
  const names = await entryNames(db, [
    ...(item ? [item.entryId] : []),
    ...upcoming.map((i) => i.entryId),
    ...onTheWay.map((i) => i.entryId),
    ...asked.map((i) => i.entryId),
  ]);
  const short = (i: QueueItem) => firstName(names.get(i.entryId) ?? "");
  const since = (i: QueueItem) => new Date(i.presentSince ?? now).toISOString();
  const old = waitingHere
    .filter((i) => i.presentSince != null)
    .reduce<QueueItem | null>((m, i) => (m === null || (i.presentSince ?? 0) < (m.presentSince ?? 0) ? i : m), null);
  const came = day && item ? showedUpAt(day, e.id) : null;
  const last = item && day?.calls.findLast((ch) => ch.itemId === item.id && ch.queueId === item.queueId);
  return {
    room: {
      id: e.id,
      name: e.name,
      stage: here?.classifiesRisk ? "triage" : "care",
      closedAt: est?.closedAt === undefined ? null : new Date(est.closedAt).toISOString(),
      closing: day?.state === "open" ? closingConsequence(day, e.id) : null,
      pause:
        est?.pause && current
          ? pauseOf(est.pause, {
              waiting: asked.map((i) => ({ ticket: i.ticket, name: names.get(i.entryId) ?? "" })),
              canServe: order.canServe,
              avgMin: averageTime(current, here?.id ?? "", now),
              now,
            })
          : null,
      pauseStartsAt: day ? pauseStartsAt(day, e.id, now) : null,
    },
    session: s,
    called:
      item && day
        ? {
            itemId: item.id,
            ticket: item.ticket,
            name: names.get(item.entryId) ?? "",
            stage: stageOf(day, item.queueId),
            skips: item.skips,
            calledAt: new Date(last ? last.at : now).toISOString(),
            toleranceExceeded: toleranceExceeded(day, e.id, now),
            showedUpAt: came === null ? null : new Date(came).toISOString(),
            ...(await calledData(db, item.entryId, here?.classifiesRisk === true)),
          }
        : null,
    waiting: waitingHere.length,
    remote: remote.length,
    upcoming: upcoming.map((i) => ({ ticket: i.ticket, name: short(i), presentSince: since(i) })),
    onTheWay: onTheWay.map((i) => ({ ticket: i.ticket, name: short(i) })),
    oldest: old && day ? { presentSince: since(old), targetTimeMin: targetTime(day, old) } : null,
    toleranceMin: day?.config.toleranceMin ?? 0,
    notice,
    callAgainAt: await (async () => {
      // AD-083: a TV é da unidade; sem sessão (acabou de encerrar) ou sem TV pareada, nada a esperar.
      if (!s) return null;
      const highlight = await tvHighlightSeconds(db, e.unitId);
      if (highlight === null) return null;
      // As chamadas das outras sessões abertas da unidade (só a lista, não o dia inteiro); as desta, do dia como
      // acabou de ficar (o comando ainda pode não ter gravado).
      const others = await otherOpenCalls(db, e.unitId, s.id);
      const at = callAgainAt([...others, ...(day?.calls ?? [])], highlight);
      return at === null ? null : new Date(at).toISOString();
    })(),
    now: new Date(now).toISOString(),
    // RN-PERF-05: na fila que classifica, só o enfermeiro opera e manda a cor.
    classifies: here?.classifiesRisk === true && classifies,
    refersOutside: who.refersOutside,
    destinations: day && here ? await destinationsHere(db, day, here.id) : [],
    canCloseSession: who.closesSession,
    timeZone: day?.config.timeZone ?? null,
    occupant: who.occupant,
    servesQueue: true,
  };
}

/** AD-085: para onde quem sai da fila pode ir nesta sessão, com o nome e a mais comum (a próxima do caminho). */
async function destinationsHere(db: TenantDatabase, day: SessionDay, queueId: string) {
  const ids = destinationsOf(day, queueId);
  if (ids.length === 0) return [];
  const rows = await db.select({ id: queue.id, name: queue.name }).from(queue).where(inArray(queue.id, ids));
  const names = new Map(rows.map((r) => [r.id, r.name]));
  const next = day.path.find((q) => q.id === queueId)?.next ?? null;
  return ids.map((id) => ({ queueId: id, name: names.get(id) ?? "", mostCommon: id === next }));
}

/**
 * AD-083: o destaque da TV da unidade (o valor de agora, o mesmo que a TV usa), numa consulta só; `null` sem TV
 * pareada.
 */
async function tvHighlightSeconds(db: TenantDatabase, unitId: string): Promise<number | null> {
  const paired = db
    .select({ id: tv.id })
    .from(tv)
    .where(and(eq(tv.unitId, unit.id), isNull(tv.revokedAt), isNotNull(tv.pairedAt)));
  const [row] = await db
    .select({ u: unit, hasTv: sql<boolean>`exists (${paired})` })
    .from(unit)
    .where(eq(unit.id, unitId));
  return row?.hasTv ? unitConfig(row.u).tvHighlightSeconds : null;
}

/** AD-083: as chamadas das sessões abertas da unidade, fora `exceptSessionId`; só a lista de chamadas de cada dia. */
async function otherOpenCalls(db: TenantDatabase, unitId: string, exceptSessionId: string): Promise<Call[]> {
  const rows = await db
    .select({ calls: sql<Call[]>`${sessionDay.day}->'calls'` })
    .from(session)
    .innerJoin(queue, eq(session.queueId, queue.id))
    .innerJoin(sessionDay, eq(sessionDay.sessionId, session.id))
    .where(and(eq(queue.unitId, unitId), eq(session.state, "open"), ne(session.id, exceptSessionId)));
  return rows.flatMap((r) => r.calls ?? []);
}

const iso = (t: number) => new Date(t).toISOString();

/**
 * Opção C: quem espera a resposta, na ordem em que "atender antes" chama (os que esta estação pode chamar
 * primeiro), para o botão "Atender <nome>" nomear quem vai mesmo ser chamado.
 */
function inCallOrder(day: SessionDay, roomId: string, now: number): { items: QueueItem[]; canServe: boolean } {
  const waiting = waitingBeforePause(day, roomId, now);
  const ids = new Set(waiting.map((i) => i.id));
  const callable = eligible(day, roomId).filter((i) => ids.has(i.id));
  return { items: [...callable, ...waiting.filter((i) => !callable.includes(i))], canServe: callable.length > 0 };
}

type RoomPause = NonNullable<SessionDay["rooms"][number]["pause"]>;

type PausePanel = NonNullable<RoomOperation["room"]["pause"]>;
type Asked = { waiting: { ticket: string; name: string }[]; canServe: boolean; avgMin: number; now: number };
const isoOrNull = (t: number | null) => (t === null ? null : iso(t));

/**
 * A pausa na tela da estação. Perguntando (opção C): quem espera e a volta se atender o primeiro antes (a pausa
 * começa ao fim do atendimento, pelo tempo médio, com a mesma duração).
 */
function pauseOf(p: RoomPause, asked?: Asked): PausePanel {
  switch (p.state) {
    case "scheduled":
      // PE1: com a volta em minutos e o atendimento passando da hora, a volta anda com ele.
      return { state: p.state, from: iso(p.from), until: isoOrNull(asked ? scheduledUntil(p, asked.now) : p.until) };
    case "paused":
      return { state: p.state, from: iso(p.since), until: isoOrNull(p.until) };
    case "serving":
      return { state: p.state, lengthMin: p.length === null ? null : Math.round(p.length / MIN) };
    case "asking": {
      const servedAt = asked ? asked.now + asked.avgMin * MIN : null;
      const untilIfServed = p.until === null || servedAt === null ? null : servedAt + (p.until - p.since);
      return {
        state: p.state,
        from: iso(p.since),
        until: isoOrNull(p.until),
        waiting: asked?.waiting ?? [],
        untilIfServed: isoOrNull(untilIfServed),
        canServe: asked?.canServe ?? false,
      };
    }
  }
}

/** RN-EST-06: quando a pausa começaria se tocasse "Pausar" agora (o domínio decide, sem gravar); nulo se não pausa. */
function pauseStartsAt(day: SessionDay, roomId: string, now: number): string | null {
  const r = pauseRoom(day, { roomId, back: null }, now);
  const p = r.ok ? r.state.rooms.find((x) => x.id === roomId)?.pause : undefined;
  if (!p) return null;
  const view = pauseOf(p);
  return "from" in view ? view.from : null;
}

/** RN-PERF-05: só o enfermeiro confirma o nível de risco (Cofen 661/2021). */
const canClassify = (ctx: ActionContext, unitId: string) => allowed(ctx.actor.profiles, "confirm_risk_level", unitId);

/** Quem opera: classifica o risco (RN-PERF-05) e encerra a sessão (FE1, gestão da unidade). */
type Operator = {
  classifies: boolean;
  /** RN-CHAM-04: encaminha para fora da unidade (o médico). */
  refersOutside: boolean;
  closesSession: boolean;
  occupant: RoomOperation["occupant"];
};
const operator = async (ctx: ActionContext, unitId: string, db: TenantDatabase, roomId: string): Promise<Operator> => ({
  classifies: await canClassify(ctx, unitId),
  refersOutside: await allowed(ctx.actor.profiles, "refer_outside", unitId),
  closesSession: await allowed(ctx.actor.profiles, SESSION, unitId),
  occupant: await occupantForScreen(db, roomId, ctx.actor.userId, ctx.now),
});

/** `onUnit`: a unidade da estação, para o canal ao vivo (WS2). */
export async function roomOperation(
  ctx: ActionContext,
  roomId: string,
  onUnit?: (unitId: string) => void,
): Promise<RoomOperation> {
  const e = await requireRoom(ctx.db, roomId);
  onUnit?.(e.unitId);
  const cur = await openSession(ctx.db, roomId);
  if (!(await allowed(ctx.actor.profiles, OPERATE, e.unitId, caveatsOf(ctx, e.unitId, null))))
    throw new ApiError(403, "no_permission");
  const who = await operator(ctx, e.unitId, ctx.db, roomId);
  // AD-085/086: a pessoa entrou numa sala que agora chama a fila de outra ocupação (a de "mais tarde hoje"): a tela
  // abre e diz isso, sem ninguém da fila (nome de paciente só para quem atende a fila).
  if (!(await allowed(ctx.actor.profiles, OPERATE, e.unitId, caveatsOf(ctx, e.unitId, cur))))
    return { ...(await build(ctx.db, e, cur, null, ctx.now, who)), servesQueue: false };
  await roomSignal(ctx.db, roomId, ctx.now);
  const day = cur ? await readDay(ctx.db, cur.session.id) : null;
  return build(ctx.db, e, cur, day, ctx.now, who);
}

// Itens que ficaram finais nesta ação fecham a entrada (desfechoDaEntrada).
function closeEntries(day: SessionDay, entries: Entry[]): Entry[] {
  return entries.map((en) => {
    const item = day.items.find((i) => i.entryId === en.id);
    if (!item || en.state !== "in_queue") return en;
    const r = entryOutcome(en, item);
    return r.ok ? r.state : en;
  });
}

// INV-07: o risco que a triagem deu vai para a entrada (vermelho também, AD-059).
function withConfirmedRisk(entries: Entry[], events: Event[]): Entry[] {
  const level = new Map<string, RiskLevel>();
  for (const ev of events) {
    if (!ev.entryId) continue;
    if (ev.kind === "risk_confirmed") level.set(ev.entryId, ev.data?.level as RiskLevel);
  }
  return entries.map((en) => (level.has(en.id) ? { ...en, confirmedRisk: level.get(en.id) ?? null } : en));
}

/**
 * RN-EST-07: fechar a última estação (já confirmado) encerra a sessão ou fecha a triagem na mesma transação;
 * reabrir a triagem fechada põe a reserva nas vagas livres. Nulo quando o comando não mexe na sessão.
 */
function closingAfter(c: SessionContext, day: SessionDay, roomId: string, command: "close" | "reopen", now: number) {
  const before = c.day as SessionDay;
  const origin = sessionOrigin(c.session, c.queue);
  if (command === "reopen") {
    if (!entryClosed(before) || entryClosed(day)) return null;
    const r = fillFromReserve(c.session, day, c.entries, { queue: c.queue, acceptedPhotos: [] }, now);
    if (!r.ok) throw new ApiError(409, r.error);
    return {
      consequence: null,
      day: r.state.day ?? day,
      entries: r.state.entries,
      session: r.state.session,
      events: r.events,
    };
  }
  // Já fechada antes (toque duplo), o comando não mudou nada: a sessão também não muda.
  const consequence = closingConsequence(before, roomId);
  if (consequence === "closes_session") {
    const r = close(day, c.entries, now, { withoutSignalWithoutContingency: false, origin });
    if (!r.ok) throw new ApiError(409, r.error);
    return { consequence, day: r.state.day, entries: r.state.entries, session: null, events: r.events };
  }
  if (consequence === "closes_queue") {
    const r = closeQueue(day, c.entries, c.session, entryQueue(day), now, origin);
    if (!r.ok) throw new ApiError(409, r.error);
    return { consequence, day: r.state.day, entries: r.state.entries, session: r.state.session, events: r.events };
  }
  return null;
}

const COMMANDS: Record<
  RoomCommand,
  (
    d: SessionDay,
    cmd: { roomId: string; confirmedRisk?: RiskLevel; refer?: boolean; destination?: string | null; back?: PauseBack },
    now: number,
  ) => Result<SessionDay>
> = {
  call: callNext,
  recall,
  finish,
  "no-show": noShow,
  "showed-up": showedUp,
  "undo-showed-up": undoShowedUp,
  close: closeRoom,
  reopen: reopenRoom,
  pause: (d, cmd, now) => pauseRoom(d, { roomId: cmd.roomId, back: cmd.back ?? null }, now),
  resume: resumeRoom,
  "serve-before-pause": serveBeforePause,
  "pause-now": pauseNow,
};

// T3.7 / RN-CHAM: o comando trava a sessão (INV-04) e passa pelo guard e pela auditoria.
export async function commandInRoom(
  ctx: ActionContext,
  roomId: string,
  command: RoomCommand,
  body: {
    confirmedRisk?: RiskLevel | undefined;
    refer?: boolean | undefined;
    destination?: string | null | undefined;
    outside?: ReferredOutside | undefined;
    confirmed?: boolean | undefined;
    back?: { at: string } | { inMin: number } | null | undefined;
  } = {},
): Promise<RoomOperation> {
  const { confirmedRisk, refer, confirmed, destination, outside } = body;
  const back: PauseBack | undefined =
    body.back === undefined || body.back === null
      ? body.back
      : "at" in body.back
        ? { at: Date.parse(body.back.at) }
        : body.back;
  const e = await requireRoom(ctx.db, roomId);
  const who = await operator(ctx, e.unitId, ctx.db, roomId);
  const { classifies } = who;
  if (!classifies && (confirmedRisk !== undefined || refer))
    throw new ApiError(403, "no_permission", undefined, "A classificação de risco é do enfermeiro.");
  if (outside && !who.refersOutside)
    throw new ApiError(403, "no_permission", undefined, "Só o médico encaminha para fora da unidade.");
  // A auditoria diz sobre quem o comando caiu (`before`) e quem ficou chamado depois (`after`).
  let before: string | null = null;
  // AD-085: o destino escolhido ao finalizar fica na auditoria (`null`, não encaminhou).
  let sentTo: { destination: string | null } | { referredOutside: true } | null = null;
  // Fechar a última estação (RN-EST-07): o que aconteceu com a sessão fica na auditoria.
  let consequence: ReturnType<typeof closingConsequence> = null;
  return runAction(
    ctx,
    {
      action: OPERATE,
      target: { kind: "room", id: roomId },
      unitId: e.unitId,
      caveats: caveatsOf(ctx, e.unitId, await openSession(ctx.db, roomId)),
      data: (r) => ({
        command,
        before,
        after: r.called?.ticket ?? null,
        ...(sentTo ?? {}),
        ...(consequence ? { consequence } : {}),
      }),
    },
    async (tx) => {
      await roomSignal(tx, roomId, ctx.now);
      const s = await openSession(tx, roomId);
      if (!s) throw new ApiError(409, "session_closed", undefined, "Nenhuma sessão aberta nesta estação.");
      // A permissão foi decidida antes da transação; a sessão pode ter aberto no meio: confere de novo nesta.
      if (!(await allowed(ctx.actor.profiles, OPERATE, e.unitId, caveatsOf(ctx, e.unitId, s))))
        throw new ApiError(403, "no_permission");
      // AD-086: só quem está na sala opera; o comando conta como a última ação dela.
      await requireOccupant(tx, roomId, ctx.actor.userId, ctx.now);
      return inSession(tx, s.session.id, async (c) => {
        if (!c.day) throw new ApiError(409, "session_closed");
        // H3: na triagem, quem sai do chamado sai classificado (só o enfermeiro confirma, AD-056).
        const closes = command === "call" || command === "finish";
        const called = c.day.rooms.find((x) => x.id === roomId)?.calledItemId;
        before = c.day.items.find((i) => i.id === called)?.ticket ?? null;
        if (s.queue.classifiesRisk && closes && called && confirmedRisk === undefined) {
          throw new ApiError(422, "classify_risk", undefined, "Escolha a cor da classificação de risco.");
        }
        const extra =
          closes && called
            ? {
                ...(confirmedRisk ? { confirmedRisk } : {}),
                ...(refer ? { refer } : {}),
                ...(destination !== undefined ? { destination } : {}),
                ...(outside ? { outside } : {}),
              }
            : {};
        if (closes && called && destination !== undefined) sentTo = { destination };
        // RN-CHAM-04: só que foi para fora; o tipo fica de fora da auditoria (o CAPS diria saúde mental).
        if (closes && called && outside) sentTo = { referredOutside: true };
        const close = command === "close" && confirmed ? { confirmed } : {};
        // FE1: fechar a última do atendimento encerra a sessão, e isso é da gestão da unidade. Sem confirmar, o
        // domínio responde `closes_session` (a tela mostra a quem pedir).
        if (
          confirmed &&
          command === "close" &&
          !who.closesSession &&
          closingConsequence(c.day, roomId) === "closes_session"
        ) {
          throw new ApiError(403, "no_permission", undefined, "Só a gestão da unidade encerra a sessão.");
        }
        const pause = command === "pause" && back !== undefined ? { back } : {};
        const r = COMMANDS[command](c.day, { roomId, ...extra, ...close, ...pause }, ctx.now);
        if (!r.ok) {
          if (r.error === "none_eligible" && command === "call") {
            return { result: await build(tx, e, s, c.day, ctx.now, who, "nobody_waiting") };
          }
          if (r.error === "no_show_up") {
            throw new ApiError(409, r.error, undefined, "Marque Compareceu antes de classificar.");
          }
          throw new ApiError(409, r.error);
        }
        const after =
          command === "close" || command === "reopen" ? closingAfter(c, r.state, roomId, command, ctx.now) : null;
        if (after) consequence = after.consequence;
        const day = after?.day ?? r.state;
        const entries = after?.entries ?? closeEntries(day, withConfirmedRisk(c.entries, r.events));
        const events = [...r.events, ...(after?.events ?? [])];
        // Sem ninguém chamado depois de "chamar": ninguém aguardando, a não ser que a pausa tenha começado (só finalizou).
        const here = day.rooms.find((x) => x.id === roomId);
        const nobody = command === "call" && here !== undefined && !here.calledItemId && !pausedAt(day, here, ctx.now);
        // Encerrou a sessão: a estação fica sem sessão aberta (como na próxima consulta), com o aviso, sem "Reabrir".
        const ended = after?.consequence === "closes_session";
        const result = ended
          ? await build(tx, e, null, null, ctx.now, who, "session_closed")
          : await build(tx, e, s, day, ctx.now, who, nobody ? "nobody_waiting" : null);
        return { day, entries, events, ...(after?.session ? { session: after.session } : {}), result };
      });
    },
  );
}
