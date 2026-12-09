import { callItem } from "./call.ts";
import { inManualMode, pendingOutage } from "./outage.ts";
import {
  advance,
  advancePauses,
  inBreak,
  leavePause,
  move,
  onlyHere,
  pauseNotices,
  withHeld,
  withStop,
} from "./pause-time.ts";
import {
  DEFAULT_CONFIG,
  eligible,
  extendedDeadlineEnd,
  type QueueItem,
  type Room,
  type SessionDay,
  withinDeadline,
} from "./queue.ts";
import { type Event, failure, ok, type Result } from "./result.ts";

export {
  advancePauses,
  callingAt,
  heldNow,
  type Pause,
  pausedAt,
  pauseState,
  queuePause,
  scheduledUntil,
} from "./pause-time.ts";

type Cmd = { roomId: string };
/** A volta: num horário, em minutos contados do início da pausa, ou sem hora (nulo). */
export type PauseBack = { at: number } | { inMin: number } | null;

const MIN = 60_000;

const withRoom = (day: SessionDay, e: Room): SessionDay => ({
  ...day,
  rooms: day.rooms.map((x) => (x.id === e.id ? e : x)),
});

/** Quem da fila está a caminho: recebeu "venha agora" e ainda está no prazo (a urgência que passou dele não, PA5). */
function onTheWay(
  day: SessionDay,
  queueId: string,
  now: number,
): { who: { id: string; by: number }[]; until: number | null } {
  const who = day.items
    .filter((i) => i.state === "remote" && i.queueId === queueId && withinDeadline(day, i, now))
    .map((i) => ({ id: i.id, by: extendedDeadlineEnd(day, i, now) }))
    .filter((w): w is { id: string; by: number } => w.by !== null);
  return { who, until: who.length > 0 ? Math.max(...who.map((w) => w.by)) : null };
}

/**
 * "Pausar" (RN-EST-06): sem pausa → marcada. A pausa nunca pega ninguém a caminho: com alguém da fila no prazo
 * do "venha agora" (ou no prazo estendido por uma queda), começa depois do prazo da unidade, ou do estendido se
 * for maior; senão, agora (e já entra em pausa). Com pausa marcada ou em curso, recusa (volte ou desmarque
 * antes). A volta é opcional; em minutos, conta do início; antes do início, recusa. Não pausa com paciente
 * chamado, estação fechada ou a unidade sem sinal (PA4).
 */
export function pauseRoom(day: SessionDay, cmd: Cmd & { back: PauseBack }, now: number): Result<SessionDay> {
  if (day.state !== "open") return failure("session_closed");
  const found = day.rooms.find((x) => x.id === cmd.roomId);
  if (!found?.open) return failure("forbidden_transition");
  const e = advance(day, found, now);
  if (e.pause) return failure("room_already_paused");
  if (e.calledItemId !== null) return failure("room_has_call");
  // Com queda aberta ou por confirmar, o prazo de quem vem pode crescer: não dá para saber quando pausar.
  if (inManualMode(day) || pendingOutage(day, now)) return failure("pause_during_outage");
  const deadline = (day.config.arrivalDeadlineMin ?? DEFAULT_CONFIG.arrivalDeadlineMin) * MIN;
  const coming = onTheWay(day, e.queueId, now);
  const from = coming.until === null ? now : Math.max(now + deadline, coming.until);
  const back = cmd.back;
  const until = back === null ? null : "at" in back ? back.at : from + back.inMin * MIN;
  if (until !== null && !(Number.isFinite(until) && until > from)) return failure("pause_back_before_start");
  // Opção C: quem está a caminho fica guardado; se chegar e não for chamado antes da pausa, a estação pergunta.
  const waitFor = coming.until === null ? {} : { waitFor: coming.who };
  const length = back !== null && "inMin" in back ? { length: back.inMin * MIN } : {};
  const scheduled = advance(day, { ...e, pause: { state: "scheduled", from, until, ...length, ...waitFor } }, now);
  return ok(withRoom(day, scheduled), [{ kind: "room_paused", roomId: e.id, data: { from, until } }]);
}

/**
 * "Voltar agora" (em pausa) ou "Desmarcar a pausa" (marcada): sem pausa (já sem ela, nada muda). Em pausa, ela vira parada no
 * histórico e o silêncio conta da volta. No intervalo da sessão, tira a pausa própria, mas a estação só chama
 * no fim dele (que já conta como volta).
 */
export function resumeRoom(day: SessionDay, cmd: Cmd, now: number): Result<SessionDay> {
  if (day.state !== "open") return failure("session_closed");
  const found = day.rooms.find((x) => x.id === cmd.roomId);
  if (!found?.open) return failure("forbidden_transition");
  const e = advance(day, found, now);
  // Já sem pausa (toque duplo, ou a hora de volta passou antes da varredura): nada muda além do relógio.
  if (!e.pause) return ok(e === found ? day : withRoom(day, e));
  const paused = e.pause.state === "paused";
  const back = leavePause(e, paused ? "Voltar agora" : "Desmarcar a pausa", now);
  // Em pausa ou perguntando, a estação estava parada: o silêncio conta da volta.
  const stopped = paused || e.pause.state === "asking";
  const since = stopped && !inBreak(day, now) ? { callingSince: now } : {};
  return ok(withRoom(day, { ...back, ...since }), [{ kind: "room_resumed", roomId: e.id }]);
}

/** Reabrir a estação fechada (fechou por engano): volta a chamar nesta sessão; o tempo fechada vira parada. */
export function reopenRoom(day: SessionDay, cmd: Cmd, now: number): Result<SessionDay> {
  if (day.state !== "open") return failure("session_closed");
  const e = day.rooms.find((x) => x.id === cmd.roomId);
  if (!e || e.open) return failure("forbidden_transition");
  const { closedAt, ...rest } = e;
  const closed = closedAt === undefined ? undefined : { start: closedAt, end: now };
  return ok(withRoom(day, { ...rest, ...withStop(e, closed), open: true, callingSince: now }), [
    { kind: "room_reopened", roomId: e.id },
  ]);
}

/** Opção C: quanto a estação tem para responder "atender antes de pausar?" antes da justificativa sair (PA7). */
export const PAUSE_ANSWER_MS = 3 * 60_000;

/** Opção C: quem chegou no prazo e espera a estação responder (perguntando) ou atender antes de pausar. */
export function waitingBeforePause(day: SessionDay, roomId: string, now: number): QueueItem[] {
  const found = day.rooms.find((x) => x.id === roomId);
  if (!found) return [];
  const e = advance(day, found, now);
  const p = e.pause;
  return p?.state === "asking" || p?.state === "serving" ? onlyHere(day, e, p.waitFor, now) : [];
}

type AskingEvent = "Pausar agora" | "Sem resposta" | "Ninguém dos que esperam pode ser chamado aqui";

/** Perguntando → em pausa, desde quando passou a perguntar, com a justificativa para quem esperava. */
function pauseAsking(day: SessionDay, e: Room, event: AskingEvent, now: number): Result<SessionDay> {
  const p = e.pause;
  if (p?.state !== "asking") return failure("forbidden_transition");
  move(e, event);
  const notices = pauseNotices(day, e, p.until, now);
  const pause = { state: "paused" as const, since: p.since, until: p.until };
  return ok(withHeld(withRoom(day, { ...e, pause }), notices, p.since), [
    ...notices,
    { kind: "room_paused", roomId: e.id, data: { from: p.since, until: p.until } },
  ]);
}

/** A pergunta já foi respondida (ou acabou): em pausa, atendendo antes ou sem pausa. */
const answered = (e: Room) => e.pause?.state !== "asking" && e.pause?.state !== "scheduled";

function asking(day: SessionDay, roomId: string, now: number): Result<Room> {
  if (day.state !== "open") return failure("session_closed");
  const found = day.rooms.find((x) => x.id === roomId);
  if (!found?.open) return failure("forbidden_transition");
  return ok(advance(day, found, now));
}

/**
 * Opção C, "atender antes de pausar": chama o primeiro de quem chegou no prazo (na ordem de sempre, que esta
 * estação pode chamar) e a pausa espera o fim do atendimento, com a mesma duração. Sem nenhum deles que esta
 * estação chame, entra em pausa com a justificativa.
 */
export function serveBeforePause(day: SessionDay, cmd: Cmd, now: number): Result<SessionDay> {
  const found = asking(day, cmd.roomId, now);
  if (!found.ok) return found;
  const e = found.state;
  // Toque duplo, tela velha ou a varredura pausou antes: a pergunta já acabou, nada muda além do relógio.
  if (answered(e)) return ok(withRoom(day, e));
  if (inBreak(day, now)) return failure("session_break");
  const p = e.pause;
  if (p?.state !== "asking") return failure("forbidden_transition");
  const ids = new Set(onlyHere(day, e, p.waitFor, now).map((i) => i.id));
  const next = eligible(day, e.id).find((i) => ids.has(i.id));
  if (!next) return pauseAsking(day, e, "Ninguém dos que esperam pode ser chamado aqui", now);
  move(e, "Atender antes de pausar");
  const length = p.until === null ? null : p.until - p.since;
  // O tempo perguntando a estação não chamou: vira parada, e o silêncio conta de agora.
  const stopped = { ...e, ...withStop(e, { start: p.since, end: now }), callingSince: now };
  const serving = withRoom(day, { ...stopped, pause: { state: "serving", length, waitFor: p.waitFor } });
  return callItem(serving, e.id, next, now);
}

/** Opção C, "pausar agora": entra em pausa e quem chegou no prazo recebe a justificativa. */
export function pauseNow(day: SessionDay, cmd: Cmd, now: number): Result<SessionDay> {
  const found = asking(day, cmd.roomId, now);
  if (!found.ok) return found;
  // Toque duplo, tela velha ou a varredura pausou antes: a pergunta já acabou, nada muda além do relógio.
  if (answered(found.state)) return ok(withRoom(day, found.state));
  return pauseAsking(day, found.state, "Pausar agora", now);
}

/** Na queda, de quanto em quanto tempo o relógio da pergunta "pausar agora?" é reiniciado. */
const ASKED_RESTART_MS = 60_000;

/**
 * Varredura (opção C): o relógio da pausa e, perguntando há `PAUSE_ANSWER_MS` (desde que a pergunta foi vista)
 * sem resposta, entra em pausa e manda a justificativa, uma vez. Não com a unidade sem sinal.
 */
export function pauseAnswerTimeouts(day: SessionDay, now: number): { day: SessionDay; events: Event[] } {
  let current = advancePauses(day, now);
  const events: Event[] = [];
  // Com a unidade sem sinal, a estação pode não estar conseguindo responder: ninguém pausa por ela, e os 3 min
  // recomeçam quando o sinal voltar (de 2 a 3 min depois). O relógio é reiniciado no máximo uma vez por minuto: com
  // o giro de 5 s, reiniciar a cada giro regravaria o dia e remontaria as telas a cada 5 s durante a queda.
  if (inManualMode(current) || pendingOutage(current, now)) {
    const rooms = current.rooms.map((e) =>
      e.pause?.state === "asking" && now - e.pause.askedAt >= ASKED_RESTART_MS
        ? { ...e, pause: { ...e.pause, askedAt: now } }
        : e,
    );
    return { day: rooms.some((e, k) => e !== current.rooms[k]) ? { ...current, rooms } : current, events };
  }
  for (const e of current.rooms) {
    const p = e.pause;
    if (p?.state !== "asking" || now - p.askedAt < PAUSE_ANSWER_MS) continue;
    const r = pauseAsking(current, e, "Sem resposta", now);
    if (!r.ok) continue;
    current = r.state;
    events.push(...r.events);
  }
  return { day: current, events };
}
