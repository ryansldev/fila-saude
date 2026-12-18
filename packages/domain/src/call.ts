import { applyTransition, ITEM_TRANSITIONS, type ItemState } from "./contracts.ts";
import { isUrgent, type RiskLevel } from "./kinds.ts";
import { advance, closeNotices, dropWaiting, inBreak, leavePause, pausedAt, withHeld } from "./pause-time.ts";
import {
  arrived,
  type Call,
  closesAlone,
  eligible,
  orderKey,
  pathQueue,
  type QueueItem,
  type ReferredOutside,
  type Room,
  type SessionDay,
  stayEligible,
} from "./queue.ts";
import { type ErrorCode, type Event, failure, ok, type Result } from "./result.ts";

type Cmd = { roomId: string };

/**
 * Fechar o chamado da estação (Finalizar ou chamar o próximo). Na fila que classifica, o profissional pode
 * confirmar ou reclassificar o risco de quem sai dela (RN-TRI-03, RN-RISCO-01); `refer`, com vermelho,
 * encaminha à emergência e tira da fila desta unidade (AD-059). `destination` (AD-085): a fila do caminho para onde
 * quem sai vai; `null`, não encaminhar (termina aqui); sem ela, a mais comum.
 */
type CmdClose = Cmd & {
  confirmedRisk?: RiskLevel;
  refer?: boolean;
  destination?: string | null;
  /** RN-CHAM-04: para fora da unidade (quem pode, o médico, a API confere). */
  outside?: ReferredOutside;
};

const MIN = 60_000;
const EVENT_CALL = "Estação chama o próximo";
const EVENT_CLOSE = "Estação chama o próximo ou toca Finalizar";
const EVENT_NO_SHOW = '"Não compareceu"';

const withRoom = (day: SessionDay, roomId: string, partial: Partial<Room>): SessionDay => ({
  ...day,
  rooms: day.rooms.map((e) => (e.id === roomId ? { ...e, ...partial } : e)),
});

const withItem = (day: SessionDay, fresh: QueueItem): SessionDay => ({
  ...day,
  items: day.items.map((i) => (i.id === fresh.id ? fresh : i)),
});

/** Ninguém fica travado atrás de quem deixou a sala (chamado, foi para casa, saiu da fila). */
const releaseLocks = (day: SessionDay, itemId: string): SessionDay => ({
  ...day,
  items: day.items.map((i) =>
    i.lockedBehind.includes(itemId) ? { ...i, lockedBehind: i.lockedBehind.filter((t) => t !== itemId) } : i,
  ),
});

const base = (day: SessionDay, i: QueueItem, roomId: string) => ({
  itemId: i.id,
  entryId: i.entryId,
  roomId,
  sessionId: day.sessionId,
});

type CalledInRoom =
  | { ok: true; room: Room; item: QueueItem }
  | { ok: false; error: "session_closed" | "forbidden_transition" };

/**
 * O paciente chamado nesta estação, nesta sessão. Um chamado de outra sessão (item que não está
 * aqui) não é deste dia: as ações sobre ele recusam em vez de derrubá-lo.
 */
function calledInRoom(day: SessionDay, roomId: string): CalledInRoom {
  if (day.state !== "open") return { ok: false, error: "session_closed" };
  const room = day.rooms.find((e) => e.id === roomId);
  const item = room?.calledItemId ? day.items.find((i) => i.id === room.calledItemId) : undefined;
  if (!room || item?.state !== "called") return { ok: false, error: "forbidden_transition" };
  return { ok: true, room, item };
}

/** Índice da chamada em curso do item (a última dele). */
const lastCall = (day: SessionDay, itemId: string): number => day.calls.findLastIndex((c) => c.itemId === itemId);

const withCall = (day: SessionDay, idx: number, partial: { showedUpAt?: number }): SessionDay => ({
  ...day,
  calls: day.calls.map((c, i) => {
    if (i !== idx) return c;
    const { showedUpAt: _, ...rest } = c;
    return partial.showedUpAt === undefined ? rest : { ...rest, showedUpAt: partial.showedUpAt };
  }),
});

/**
 * Quem a fila ainda espera entrar na sala: item chamado (`called`) sem o "Compareceu" na última chamada.
 * Os avisos de chamada só saem para eles (AD-074): atendido, pulado ou já na sala, o aviso perdeu a hora.
 */
export function awaitedItems(day: SessionDay): Set<string> {
  const awaited = new Set<string>();
  for (const i of day.items) {
    if (i.state === "called" && (day.calls[lastCall(day, i.id)]?.showedUpAt ?? null) === null) awaited.add(i.id);
  }
  return awaited;
}

/**
 * Quem ainda espera em casa (remoto), com a fila em que espera. Os avisos de tempo ("venha agora", "perdeu a
 * vez") só saem para eles, na mesma fila (AD-074): quem já chegou à unidade não precisa mais deles.
 */
export function remoteItems(day: SessionDay): Map<string, string> {
  return new Map(day.items.filter((i) => i.state === "remote").map((i) => [i.id, i.queueId]));
}

/**
 * RN-TV-07 (AD-083): com TV, nenhuma sala chama ou rechama de novo enquanto a última senha chamada na unidade está
 * em destaque; assim a fila de anúncios não segura a próxima. A TV é da unidade: contam as chamadas de todas as
 * sessões abertas dela (`calls`), e cada "Rechamar" é um anúncio novo. `highlightSeconds`: o destaque da unidade, o
 * mesmo que a TV usa; `null` sem TV pareada. `null` também sem chamada.
 */
export function callAgainAt(calls: Call[], highlightSeconds: number | null): number | null {
  if (highlightSeconds === null) return null;
  const times = calls.flatMap((c) => [c.at, ...(c.recalls ?? [])]);
  if (times.length === 0) return null;
  return Math.max(...times) + highlightSeconds * 1000;
}

/** Hora do "Compareceu" de quem está chamado na estação, ou `null`. */
export function showedUpAt(day: SessionDay, roomId: string): number | null {
  const found = calledInRoom(day, roomId);
  if (!found.ok) return null;
  return day.calls[lastCall(day, found.item.id)]?.showedUpAt ?? null;
}

/** A pessoa chamada entrou na sala: grava a hora; repetir não muda nada. */
export function showedUp(day: SessionDay, cmd: Cmd, now: number): Result<SessionDay> {
  const found = calledInRoom(day, cmd.roomId);
  if (!found.ok) return failure(found.error);
  if (showedUpAt(day, cmd.roomId) !== null) return ok(day);
  return ok(withCall(day, lastCall(day, found.item.id), { showedUpAt: now }), [
    { kind: "showed_up", ...base(day, found.item, cmd.roomId), data: { at: now } },
  ]);
}

/** Desfaz o "Compareceu" (clique errado): volta a esperar a pessoa entrar. */
export function undoShowedUp(day: SessionDay, cmd: Cmd, _now: number): Result<SessionDay> {
  const found = calledInRoom(day, cmd.roomId);
  if (!found.ok) return failure(found.error);
  if (showedUpAt(day, cmd.roomId) === null) return failure("forbidden_transition");
  return ok(withCall(day, lastCall(day, found.item.id), {}));
}

/**
 * Fechar o chamado pede a pessoa na sala: na fila que classifica, sem "Compareceu" recusa (a classificação
 * exige a pessoa ali); nas outras, marca o comparecimento na hora de fechar.
 */
function requireShowUp(
  day: SessionDay,
  room: Room,
  item: QueueItem,
  now: number,
): { ok: true; day: SessionDay } | { ok: false } {
  const idx = lastCall(day, item.id);
  if (day.calls[idx]?.showedUpAt !== undefined) return { ok: true, day };
  if (pathQueue(day, room.queueId)?.classifiesRisk) return { ok: false };
  return { ok: true, day: withCall(day, idx, { showedUpAt: now }) };
}

/**
 * Risco confirmado na saída da fila que classifica (RN-TRI-03): só nela. Encaminhar à emergência só com
 * vermelho (AD-059). Quem pode classificar (o enfermeiro, RN-PERF-05) a API confere.
 */
/** Os destinos de quem sai da fila nesta sessão (AD-085). */
export function destinationsOf(day: SessionDay, queueId: string): string[] {
  const q = pathQueue(day, queueId);
  if (!q) return [];
  return q.destinations ?? (q.next === null ? [] : [q.next]);
}

/** O destino escolhido precisa ser um dos desta fila no caminho (AD-085). */
function invalidDestination(day: SessionDay, item: QueueItem | undefined, cmd: CmdClose): ErrorCode | null {
  if (cmd.outside) {
    if (cmd.destination !== undefined) return "invalid_destination";
    if (cmd.outside.kind === "other" && !cmd.outside.place?.trim()) return "outside_place_required";
    return null;
  }
  if (cmd.destination == null || item === undefined) return null;
  return destinationsOf(day, item.queueId).includes(cmd.destination) ? null : "invalid_destination";
}

function invalidRisk(day: SessionDay, item: QueueItem | undefined, cmd: CmdClose): ErrorCode | null {
  if (cmd.refer && (cmd.confirmedRisk !== "emergency" || cmd.outside)) return "forbidden_transition";
  if (cmd.confirmedRisk === undefined) return null;
  const classifies = item !== undefined && pathQueue(day, item.queueId)?.classifiesRisk;
  return item?.state !== "called" || !classifies ? "forbidden_transition" : null;
}

/**
 * Encerra o chamado como atendido na fila (RN-CHAM-02). Com a próxima fila do caminho (`next`), entra presente
 * nela com a mesma senha e o mesmo número, sem regra de atraso (RN-TRI-04), já com o risco confirmado pela fila
 * que classifica, se houver (RN-TRI-03/04: a ordem da próxima usa a classificação confirmada).
 */
function closeCalled(
  day: SessionDay,
  room: Room,
  item: QueueItem,
  now: number,
  confirmedRisk?: RiskLevel,
  refer = false,
  destination?: string | null,
  outside?: ReferredOutside,
): { day: SessionDay; events: Event[] } {
  if (applyTransition(ITEM_TRANSITIONS, item.state, EVENT_CLOSE) !== "done_in_queue") {
    throw new Error(`contrato: ${item.state} não encerra`);
  }
  const attendedIn = [...item.attendedIn, item.queueId];
  // AD-059: vermelho vai ao 1º lugar da próxima fila; só "encaminhar" tira da fila desta unidade.
  const emergency = refer && confirmedRisk === "emergency";
  const chosen = destination === undefined ? (pathQueue(day, item.queueId)?.next ?? null) : destination;
  const referredOutside = outside && {
    kind: outside.kind,
    place: outside.kind === "samu" ? null : outside.place?.trim() || null,
  };
  const nextQueueId = emergency || referredOutside ? null : chosen;
  const events: Event[] = [
    { kind: "attended", ...base(day, item, room.id), data: { queueId: item.queueId, nextQueueId, at: now } },
  ];
  // O risco confirmado fica no item do dia, inclusive de quem é encaminhado: o dia e a entrada concordam.
  // A API grava entry.confirmedRisk (INV-07: só agendador ou a fila que classifica).
  const risked: QueueItem =
    confirmedRisk === undefined ? item : { ...item, risk: confirmedRisk, confirmedUrgency: isUrgent(confirmedRisk) };
  const confirmed: QueueItem = referredOutside ? { ...risked, referredOutside } : risked;
  if (confirmedRisk !== undefined) {
    events.push({
      kind: "risk_confirmed",
      ...base(day, item, room.id),
      data: { level: confirmedRisk, queueId: item.queueId },
    });
  }
  if (emergency) {
    events.push({ kind: "referred_to_emergency", ...base(day, item, room.id), data: { queueId: item.queueId } });
  }
  if (referredOutside) {
    events.push({
      kind: "referred_outside",
      ...base(day, item, room.id),
      data: { queueId: item.queueId, kind: referredOutside.kind },
    });
  }
  const free = withRoom(day, room.id, { calledItemId: null });
  if (nextQueueId === null) {
    return { day: withItem(free, { ...confirmed, state: "done_in_queue", attendedIn }), events };
  }
  // RN-TRI-04 (2026-11-13): a próxima fila é uma fila nova. Quem chega encaminhado recebe o próximo número e
  // entra atrás de quem já estava nela, dentro do seu nível de risco e prioridade; sem janela protegida e sem
  // regra de atraso (a pessoa estava na unidade). A senha não muda.
  const forwarded: QueueItem = {
    ...confirmed,
    queueId: nextQueueId,
    attendedIn,
    leftAt: null,
    state: "present",
    number: free.nextNumber,
    lockedBehind: [],
    presentSince: now,
    arrivals: arrived(confirmed, nextQueueId, now),
  };
  return { day: { ...withItem(free, forwarded), nextNumber: free.nextNumber + 1 }, events };
}

const roomOf = (day: SessionDay, id: string): Room => day.rooms.find((e) => e.id === id) as Room;
const withRoomState = (day: SessionDay, e: Room): SessionDay =>
  e === roomOf(day, e.id) ? day : { ...day, rooms: day.rooms.map((x) => (x.id === e.id ? e : x)) };

/**
 * O relógio da pausa da estação depois de um atendimento (`callEnded`): a marcada que chegou nele começa agora;
 * atendendo antes de pausar (opção C), a pausa começa (com o evento) ou a estação pergunta de novo. `ended`: quem
 * saiu da chamada; nulo sem chamada encerrada.
 */
function afterCall(day: SessionDay, roomId: string, now: number, ended: string | null): Result<SessionDay> {
  // Quem saiu da chamada (atendido) não segura mais a pausa de ninguém.
  if (ended !== null) day = dropWaiting(day, ended);
  const callEnded = ended !== null;
  const before = roomOf(day, roomId);
  const after = advance(day, before, now, callEnded);
  const current = withRoomState(day, after);
  if (before.pause?.state !== "serving" || after.pause?.state !== "paused") return ok(current);
  return ok(current, [{ kind: "room_paused", roomId, data: { from: after.pause.since, until: after.pause.until } }]);
}

/** Chama `next` na estação (RN-CHAM-01): o item vira "chamado", a chamada fica registrada e as travas sobre ele acabam. */
export function callItem(day: SessionDay, roomId: string, next: QueueItem, now: number): Result<SessionDay> {
  if (applyTransition(ITEM_TRANSITIONS, next.state, EVENT_CALL) !== "called") {
    throw new Error(`contrato: ${next.state} não é chamado`);
  }
  let current = releaseLocks(day, next.id);
  // Chamado: a pausa antes da vez (opção C) acabou para ele.
  if (current.heldByPause?.some((h) => h.id === next.id)) {
    current = { ...current, heldByPause: current.heldByPause.filter((h) => h.id !== next.id) };
  }
  current = withItem(current, { ...next, state: "called", lockedBehind: [] });
  current = withRoom(current, roomId, { calledItemId: next.id });
  current = {
    ...current,
    calls: [...current.calls, { itemId: next.id, queueId: next.queueId, roomId, at: now, orderKey: orderKey(next) }],
  };
  return ok(current, [
    { kind: "called", ...base(day, next, roomId), data: { ticket: next.ticket, queueId: next.queueId, at: now } },
  ]);
}

/**
 * RN-CHAM-01/02: encerra o chamado anterior desta estação e chama o 1º elegível dela. Na fila que classifica,
 * `confirmedRisk` confirma ou reclassifica o risco de quem sai (RN-TRI-03).
 * Sem elegível, o chamado anterior é finalizado e a estação fica livre (ok, sem evento "chamado");
 * sem chamado anterior (ou estação fechada), `nenhum_elegivel` sem mudar nada. Em pausa (RN-EST-06), só
 * finaliza o chamado anterior; sem ele, `room_paused`. A seleção usa o estado recebido: uma 2ª estação chamando
 * sobre o estado devolvido pela 1ª não pega o mesmo paciente (INV-04).
 */
export function callNext(day: SessionDay, cmd: CmdClose, now: number): Result<SessionDay> {
  if (day.state !== "open") return failure("session_closed");
  const room = day.rooms.find((e) => e.id === cmd.roomId);
  if (!room?.open) return failure("none_eligible");
  const previous = room.calledItemId ? day.items.find((i) => i.id === room.calledItemId) : undefined;
  // Chamado de outra sessão em aberto nesta estação: não é derrubado.
  if (room.calledItemId !== null && previous === undefined) return failure("room_busy");
  const invalid = invalidRisk(day, previous, cmd) ?? invalidDestination(day, previous, cmd);
  if (invalid) return failure(invalid);

  let current = day;
  const events: Event[] = [];
  if (previous?.state === "called") {
    const present = requireShowUp(current, room, previous, now);
    if (!present.ok) return failure("no_show_up");
    current = present.day;
    const closed = closeCalled(
      current,
      room,
      previous,
      now,
      cmd.confirmedRisk,
      cmd.refer,
      cmd.destination,
      cmd.outside,
    );
    current = closed.day;
    events.push(...closed.events);
  }
  // O relógio da pausa: o atendimento que acabou de terminar deixa a pausa marcada começar agora.
  const clock = afterCall(current, room.id, now, events.length > 0 && previous ? previous.id : null);
  if (!clock.ok) return clock;
  current = clock.state;
  events.push(...clock.events);
  const own = roomOf(current, room.id).pause;
  // Opção C: perguntando, a estação escolhe atender antes ou pausar agora (só finaliza o anterior).
  if (own?.state === "asking") {
    if (events.length > 0) return ok(current, events);
    return failure(inBreak(current, now) ? "session_break" : "pause_has_waiting");
  }
  // Em pausa (RN-EST-06): só finaliza o chamado anterior, não chama ninguém.
  if (pausedAt(current, roomOf(current, room.id), now)) {
    if (events.length > 0) return ok(current, events);
    // No intervalo da sessão, "voltar agora" não resolve, a não ser que a pausa própria passe dele.
    const breakEnd = Math.max(...(current.breaks ?? []).filter((b) => b.start <= now && now < b.end).map((b) => b.end));
    // A pausa própria em curso, ou marcada para começar ainda no intervalo, que passa dele.
    const ownInBreak = own?.state === "paused" || (own?.state === "scheduled" && own.from < breakEnd);
    const ownPastBreak = own !== undefined && ownInBreak && (own.until === null || own.until > breakEnd);
    return failure(inBreak(current, now) && !ownPastBreak ? "session_break" : "room_paused");
  }
  const next = eligible(current, room.id)[0];
  // RN-CHAM-01: sem elegível, o chamado anterior fica encerrado e a estação livre ("ninguém aguardando").
  if (!next) return events.length > 0 ? ok(current, events) : failure("none_eligible");
  const called = callItem(current, room.id, next, now);
  return called.ok ? ok(called.state, [...events, ...called.events]) : called;
}

/** RN-CHAM-02: repete o anúncio; a tolerância conta da chamada, então não reinicia. */
export function recall(day: SessionDay, cmd: Cmd, now: number): Result<SessionDay> {
  const found = calledInRoom(day, cmd.roomId);
  if (!found.ok) return failure(found.error);
  if (applyTransition(ITEM_TRANSITIONS, found.item.state, "Rechamar") !== "(mesmo)")
    return failure("forbidden_transition");
  if (showedUpAt(day, cmd.roomId) !== null) return failure("forbidden_transition");
  const last = day.calls.findLastIndex((c) => c.itemId === found.item.id);
  const calls = day.calls.map((c, i) => (i === last ? { ...c, recalls: [...(c.recalls ?? []), now] } : c));
  return ok({ ...day, calls }, [
    { kind: "recalled", ...base(day, found.item, cmd.roomId), data: { ticket: found.item.ticket, at: now } },
  ]);
}

/** RN-CHAM-02: encerra o atendimento atual sem chamar outro; na fila que classifica, com o risco confirmado (RN-TRI-03). */
export function finish(day: SessionDay, cmd: CmdClose, now: number): Result<SessionDay> {
  const found = calledInRoom(day, cmd.roomId);
  if (!found.ok) return failure(found.error);
  const invalid = invalidRisk(day, found.item, cmd) ?? invalidDestination(day, found.item, cmd);
  if (invalid) return failure(invalid);
  const present = requireShowUp(day, found.room, found.item, now);
  if (!present.ok) return failure("no_show_up");
  const closed = closeCalled(
    present.day,
    found.room,
    found.item,
    now,
    cmd.confirmedRisk,
    cmd.refer,
    cmd.destination,
    cmd.outside,
  );
  const clock = afterCall(closed.day, found.room.id, now, found.item.id);
  return clock.ok ? ok(clock.state, [...closed.events, ...clock.events]) : clock;
}

/** Linha do contrato escolhida pelos pulos no dia (a transição depende da condição). */
function skipDestination(skips: number): ItemState {
  const condition = `Pulos no dia = ${Math.min(skips, 1)}`;
  const row = ITEM_TRANSITIONS.find((t) => t.de === "called" && t.event === EVENT_NO_SHOW && t.condition === condition);
  if (!row || row.for === "(mesmo)" || row.for === "(não cria)") {
    throw new Error(`contrato: sem linha para ${condition}`);
  }
  return row.for;
}

/**
 * RN-CHAM-03 (AD-076): os pulos somam as filas do caminho. 1º: a vez fica guardada, presente atrás dos próximos K,
 * sem atraso; 2º: sai da fila com falta "não compareceu à chamada" (RN-FALTA-02), também com urgência
 * confirmada; a entrada vai a "Encerrada sem atendimento" com `entryOutcome` (ou no encerramento).
 */
export function noShow(day: SessionDay, cmd: Cmd, now: number): Result<SessionDay> {
  const found = calledInRoom(day, cmd.roomId);
  if (!found.ok) return failure(found.error);
  const { item } = found;
  if (showedUpAt(day, cmd.roomId) !== null) return failure("forbidden_transition");
  const to = skipDestination(item.skips);
  const skips = item.skips + 1;
  const free = withRoom(day, cmd.roomId, { calledItemId: null });
  const ids = base(day, item, cmd.roomId);
  const skipped: Event = { kind: "skipped", ...ids, data: { skips, for: to, at: now } };
  const lastCall = day.calls.findLastIndex((c) => c.itemId === item.id);
  // O atendimento terminou: a pausa marcada que chegou nele começa agora (e a de quem atendia antes, opção C).
  const markSkip = (d: SessionDay, evs: Event[]): Result<SessionDay> => {
    const marked = { ...d, calls: d.calls.map((c, i) => (i === lastCall ? { ...c, noShow: true } : c)) };
    const clock = afterCall(marked, cmd.roomId, now, item.id);
    return clock.ok ? ok(clock.state, [...evs, ...clock.events]) : clock;
  };

  if (to === "present") {
    const eleg = stayEligible(withItem(free, { ...item, skips }), item.id, now, { applyDelay: false });
    return markSkip(eleg.state, [skipped]);
  }
  const outside: QueueItem = {
    ...item,
    state: to,
    skips,
    lockedBehind: [],
    presentSince: null,
    exitReason: "skips",
  };
  const current = releaseLocks(withItem(free, outside), item.id);
  return markSkip(current, [
    skipped,
    { kind: "no_show", ...ids, reason: "não compareceu à chamada" },
    { kind: "left_queue", ...ids },
  ]);
}

/** Outra estação aberta (fora `except`) chama da fila `queueId`. */
export const openIn = (day: SessionDay, queueId: string, except: string) =>
  day.rooms.some((e) => e.id !== except && e.open && e.queueId === queueId);

/**
 * RN-EST-07: o que fechar a estação faz com a fila. Fechar é de verdade (só a pausa é passageira): sem outra
 * estação aberta na fila de entrada de um caminho que continua, a entrada fecha: quem espera por ela sai como no
 * encerramento (`closes_queue`, `closeQueue`) e a sessão não aceita gente nova até reabrir (`entryClosed`). Sem
 * outra numa fila depois dela, ninguém mais seria atendido e a sessão é encerrada (`closes_session`). Nulo quando
 * a fila segue com as outras estações.
 */
export function closingConsequence(day: SessionDay, roomId: string): "closes_session" | "closes_queue" | null {
  const room = day.rooms.find((e) => e.id === roomId);
  if (!room?.open || !pathQueue(day, room.queueId)) return null;
  if (openIn(day, room.queueId, room.id)) return null;
  return closesAlone(day, room.queueId) ? "closes_queue" : "closes_session";
}

/**
 * RN-EST-05: não fecha com paciente chamado (de qualquer sessão); finalize ou marque "Não compareceu".
 * Como as ações vizinhas, só com a sessão aberta (m5). Se fechar encerra a sessão ou a fila de entrada
 * (`closingConsequence`), recusa com esse código até vir `confirmed`; quem chama encerra em seguida
 * (`close` ou `closeQueue`).
 */
export function closeRoom(day: SessionDay, cmd: Cmd & { confirmed?: boolean }, now: number): Result<SessionDay> {
  if (day.state !== "open") return failure("session_closed");
  const room = day.rooms.find((e) => e.id === cmd.roomId);
  if (!room) return failure("forbidden_transition");
  // Já fechada (toque duplo, nova tentativa): nada muda.
  if (!room.open) return ok(day);
  if (room.calledItemId !== null) return failure("room_has_call");
  const consequence = closingConsequence(day, room.id);
  if (consequence !== null && !cmd.confirmed) return failure(consequence);
  // A sessão só encerra sem ninguém chamado (RN-SES-01): sem isso, o atendimento ficaria sem estação.
  const anyCalled = day.rooms.some((e) => e.calledItemId !== null) || day.items.some((i) => i.state === "called");
  if (consequence === "closes_session" && anyCalled) return failure("room_has_call");
  // A pausa sai (em pausa, vira parada no histórico); o tempo fechada conta a partir de agora.
  const current = advance(day, room, now);
  // Opção C: quem chegou no prazo e esperava recebe a justificativa, sem hora de volta.
  // Fechando a última estação, a sessão (ou a fila de entrada) encerra: ninguém espera a volta.
  const notices = consequence === null ? closeNotices(day, current, now) : [];
  const left = current.pause ? leavePause(current, "Fechar a estação", now) : current;
  const closed = { ...left, open: false, closedAt: now };
  return ok(withHeld({ ...day, rooms: day.rooms.map((e) => (e.id === room.id ? closed : e)) }, notices, now), [
    ...notices,
    { kind: "room_closed", roomId: room.id },
  ]);
}

/**
 * AD-006: a tolerância é só um contador desde a chamada (Rechamar não reinicia); esgotada,
 * a estação avisa, mas ninguém é pulado sozinho.
 */
export function toleranceExceeded(day: SessionDay, roomId: string, now: number): boolean {
  const found = calledInRoom(day, roomId);
  if (!found.ok) return false;
  const last = day.calls.findLast((c) => c.itemId === found.item.id && c.queueId === found.item.queueId);
  if (!last || last.showedUpAt !== undefined) return false;
  return now - last.at >= day.config.toleranceMin * MIN;
}
