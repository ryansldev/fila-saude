import { advancePauses, heldPause, type Pause, pausedBetween, queuePause, stopsForGood } from "./pause-time.ts";
import {
  arrivalDeadlineEnd,
  type ComeNowNotice,
  DEFAULT_CONFIG,
  deadlineClock,
  eligible,
  extendedDeadlineEnd,
  firstCallSpent,
  lateness,
  pathQueue,
  type QueueItem,
  queueOrder,
  type Room,
  type SessionDay,
  turnPassed,
  withinDeadline,
} from "./queue.ts";
import type { Event } from "./result.ts";

const MIN = 60_000;

export type Estimate =
  /** `pause`: a pausa da fila que atrasa a vez (atual ou à frente); o tempo já a soma, menos sem hora de volta. */
  | { kind: "position"; position: number; minutes: number; query?: { minutes: number }; pause?: Pause }
  | { kind: "come_now"; query?: { minutes: number } }
  | { kind: "awaiting_start" }
  | { kind: "manual_mode" }
  /** Chamado agora numa estação: o app mostra a chamada, não uma posição. */
  | { kind: "called" }
  /** Atendido, fora da fila, remanejado, ou sessão encerrada/cancelada: sem estimativa. */
  | { kind: "out_of_queue" };

type Options = { manualMode: boolean };

const median = (sorted: number[]): number => {
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[m] as number) : ((sorted[m - 1] as number) + (sorted[m] as number)) / 2;
};

const initial = (day: SessionDay, queueId: string): number =>
  pathQueue(day, queueId)?.initialTimeMin ?? day.config.initialAverageTimeMin;

/**
 * RN-ETA-05: duração = da chamada até a próxima chamada na mesma estação (a última de cada estação
 * não entra). Últimos 10 da fila, sem os fora da curva (< 1/3 ou > 3× a mediana); média dos que
 * sobram, ou o tempo inicial se forem menos de 3. Fila fora do caminho da sessão: o tempo inicial da unidade.
 */
export function averageTime(day: SessionDay, queueId: string, now: number): number {
  if (!pathQueue(day, queueId)) return initial(day, queueId);
  const byRoom = new Map<string, { at: number; skip: boolean }[]>();
  for (const c of day.calls) {
    if (c.queueId !== queueId || c.at > now) continue;
    byRoom.set(c.roomId, [...(byRoom.get(c.roomId) ?? []), { at: c.at, skip: Boolean(c.noShow) }]);
  }
  const durations: { end: number; min: number }[] = [];
  for (const [roomId, times] of byRoom) {
    const room = day.rooms.find((e) => e.id === roomId);
    const sorted = [...times].sort((a, b) => a.at - b.at);
    sorted.forEach((start, k) => {
      const next = sorted[k + 1];
      if (next === undefined || start.skip) return;
      // "Não compareceu" não é atendimento concluído (RN-ETA-05.2); a pausa no meio não é atendimento.
      // Consulta que atravessa o intervalo da sessão: não se sabe quanto foi atendimento, então não entra.
      if (inBreakBetween(day, start.at, next.at)) return;
      const paused = pausedBetween(day, room, start.at, next.at, false);
      durations.push({ end: next.at, min: (next.at - start.at - paused) / MIN });
    });
  }
  const last = durations
    .sort((a, b) => a.end - b.end)
    .slice(-10)
    .map((d) => d.min);
  if (last.length === 0) return initial(day, queueId);
  const doc = median([...last].sort((a, b) => a - b));
  const valid = last.filter((m) => m >= doc / 3 && m <= doc * 3);
  if (valid.length < 3) return initial(day, queueId);
  return valid.reduce((s, m) => s + m, 0) / valid.length;
}

/** A consulta atravessa o intervalo da sessão. */
const inBreakBetween = (day: SessionDay, a: number, b: number) =>
  (day.breaks ?? []).some((x) => x.start < b && x.end > a);

/**
 * Capacidade (PA3): a estação que para sem hora de volta antes da vez (`by`) não conta; a pausa com volta é
 * passageira e conta. Todas paradas: conta as abertas, para o tempo depois da volta (a pausa da fila decide).
 */
const capacity = (rooms: Room[], by: number) => rooms.filter((e) => !stopsForGood(e, by)).length || rooms.length;

const open = (day: SessionDay, queueId: string) =>
  pathQueue(day, queueId) ? day.rooms.filter((e) => e.open && e.queueId === queueId) : [];

const inQueue = (i: QueueItem): boolean => i.state === "remote" || i.state === "present";

/**
 * Quantos de `set` vêm antes de `item` em ordem(todas), com as vagas dos idosos (RV7, AD-075): a mesma regra
 * da chamada, então o 80+ em casa é avisado na hora certa. As vagas só mexem nos idosos: os outros grupos
 * e quem não tem prioridade ficam no mesmo lugar que a senha lhes dá.
 */
const aheadIn = (day: SessionDay, set: QueueItem[], item: QueueItem): number =>
  queueOrder(day, item.queueId, set.some((i) => i.id === item.id) ? set : [...set, item]).findIndex(
    (i) => i.id === item.id,
  );

/** `unknown`: uma pausa sem hora de volta no caminho; não há como saber quando é a vez. */
type Waited = { minutes: number; pause?: Pause; blocked: boolean; unknown?: true };

/**
 * A pausa da fila no tempo (plano-pausa-e-fechar): em pausa agora, soma o resto dela; a vez de quem está em casa
 * que cairia a menos do prazo de chegada do início de uma pausa vai para a volta; quem seria chamado depois do
 * início de uma pausa à frente soma a duração. Sem hora de volta, o tempo não a soma. O "venha agora" (AD-080) sai
 * pelo tempo que daqui resulta.
 */

function withPause(
  seen: SessionDay,
  item: QueueItem,
  ahead: number,
  queue: number,
  now: number,
  ready: number,
): Waited {
  const r = waitedPause(pendingFor(seen, item.id), item, ahead, queue, now, ready);
  // Opção C: quem recebeu a justificativa vê a pausa da estação que o segurou ("antes da sua vez"), mesmo fechada.
  const held = heldPause(seen, item.id, now);
  return held ? { ...r, pause: held } : r;
}

const withoutOwnPause = ({ pause: _, ...rest }: SessionDay["rooms"][number]) => rest;

/** Opção C: quem a estação pode atender antes de pausar (perguntando ou atendendo antes) não vê essa pausa. */
function pendingFor(day: SessionDay, itemId: string): SessionDay {
  const pending = (e: SessionDay["rooms"][number]) =>
    (e.pause?.state === "asking" || e.pause?.state === "serving") && e.pause.waitFor.includes(itemId);
  if (!day.rooms.some(pending)) return day;
  return { ...day, rooms: day.rooms.map((e) => (pending(e) ? withoutOwnPause(e) : e)) };
}

function waitedPause(
  day: SessionDay,
  item: QueueItem,
  ahead: number,
  queue: number,
  now: number,
  ready: number,
): Waited {
  // Já com "venha agora" e a caminho (PA6): a pausa do consultório começa depois do prazo dele, então só o
  // intervalo da sessão, que não espera ninguém, entra no tempo. Uma queda que comece depois de marcada a pausa
  // pode fazê-lo chegar e esperar a volta (PA4).
  const onTheWay = item.state === "remote" && withinDeadline(day, item, now);
  if (onTheWay) {
    const sessionOnly = { ...day, rooms: day.rooms.map(({ pause: _, ...e }) => e) };
    const wait = pausedWait(sessionOnly, item.queueId, now, queue * MIN, 0);
    if (!wait.pause) return { minutes: queue, blocked: false };
    return { minutes: wait.end === null ? queue : (wait.end - now) / MIN, pause: wait.pause, blocked: false };
  }
  const p = queuePause(day, item.queueId, now);
  if (!p) return { minutes: queue, blocked: false };
  const deadline = (day.config.arrivalDeadlineMin ?? DEFAULT_CONFIG.arrivalDeadlineMin) * MIN;
  const remote = item.state === "remote";
  // O app não mostra "venha agora" ao primeiro em casa na pausa nem se o prazo cair nela (o aviso sai pelo tempo).
  const blocked = p.from <= now || (remote && ahead === 0 && p.from <= now + deadline);
  // Em casa, a vez vale com o prazo de chegada: a que cairia perto do início da pausa vai para a volta.
  const wait = pausedWait(day, item.queueId, now, queue * MIN, remote ? deadline : 0, ready);
  if (!wait.pause) return { minutes: queue, blocked };
  // Sem hora de volta no caminho (mesmo depois de outra pausa com volta): sem tempo. A 1ª pausa vai junto para o
  // app; `unknown` segura o "venha agora".
  if (wait.end === null) return { minutes: queue, pause: wait.pause, blocked, unknown: true };
  return { minutes: (wait.end - now) / MIN, pause: wait.pause, blocked };
}

/**
 * Em quanto tempo a estação tem alguém da fila à frente de `item` para atender: já, com alguém presente; quando
 * chega o primeiro a caminho ("venha agora"); ou, todos em casa, o prazo de chegada do primeiro chamado.
 */
function readyIn(day: SessionDay, inQueueNow: QueueItem[], item: QueueItem, now: number): number {
  const others = inQueueNow.filter((i) => i.id !== item.id && lateness(day, i, now) !== "late");
  if (others.some((i) => i.state === "present")) return 0;
  // Só quem ainda está no prazo tem hora prevista para chegar; quem passou dele (UN3) não entra na conta.
  const arrivals = others
    .filter((i) => withinDeadline(day, i, now))
    .map((i) => arrivalDeadlineEnd(day, i))
    .filter((e): e is number => e !== null);
  if (arrivals.length > 0) return Math.max(0, Math.min(...arrivals) - now);
  return (day.config.arrivalDeadlineMin ?? DEFAULT_CONFIG.arrivalDeadlineMin) * MIN;
}

/**
 * A espera com todas as pausas da fila no caminho (PA1): a fila anda até cada pausa, para nela e segue na
 * volta. `lead` é o prazo de chegada de quem está em casa: a vez que cairia a menos dele de uma pausa só sai
 * na volta. `ready` é quando a estação tem alguém para atender (o 1º da fila em casa ainda vem): antes da
 * 1ª pausa, só o tempo depois disso anda a fila. Devolve quando chega a vez (nulo se uma pausa sem hora de
 * volta cair no caminho) e a 1ª pausa. `origin`: o agora real (a pausa de quem atende antes conta dele).
 */
function pausedWait(
  day: SessionDay,
  queueId: string,
  start: number,
  work: number,
  lead: number,
  ready = 0,
  origin = start,
): { end: number | null; pause?: Pause } {
  let t = start;
  let wait = ready;
  let left = work;
  let first: Pause | undefined;
  for (let guard = 0; guard < 20; guard++) {
    const p = queuePause(day, queueId, t, origin);
    const busy = left > 0 ? wait : 0;
    if (!p || (p.from > t && t + busy + left + lead < p.from)) {
      return { end: t + left, ...(first ? { pause: first } : {}) };
    }
    first ??= p;
    if (p.until === null) return { end: null, pause: first };
    left = Math.max(0, left - Math.max(0, p.from - t - busy));
    t = p.until;
    wait = 0;
  }
  return { end: t + left, ...(first ? { pause: first } : {}) };
}

/**
 * RN-ETA-01/01b/01c/02/04 (AD-002, AD-003, AD-009) e RN-SES-05 (AD-043).
 * Presente: lugar na ordem de chamada real (janela protegida); remoto: quantos vêm antes em
 * ordem(todas), presentes e remotos. Quem está numa fila que encaminha vê o tempo até ela e, à parte,
 * a previsão da próxima. Só quem espera (remoto ou presente) na sessão aberta tem posição:
 * sessão planejada aguarda o início; encerrada ou cancelada, ou item em estado final, está fora
 * da fila; chamado vê a chamada. Item inexistente é erro de programação: lança.
 */
export function estimate(stored: SessionDay, itemId: string, now: number, options: Options): Estimate {
  return estimateDetail(stored, itemId, now, options, { unknown: false });
}

/** `out.unknown`: uma pausa sem hora de volta no caminho da vez (o "venha agora" não sai). */
function estimateDetail(
  stored: SessionDay,
  itemId: string,
  now: number,
  options: Options,
  out: { unknown: boolean },
): Estimate {
  // O dia gravado pode estar um giro atrás (a pausa marcada que já pergunta, a volta que passou): o relógio da
  // pausa até agora, uma vez, para a fila e a pausa se verem do mesmo jeito.
  const day = advancePauses(stored, now);
  const item = day.items.find((i) => i.id === itemId);
  if (!item) throw new Error(`item ${itemId} não existe`);
  if (day.state === "planned") return { kind: "awaiting_start" };
  if (day.state !== "open" || (!inQueue(item) && item.state !== "called")) return { kind: "out_of_queue" };
  if (item.state === "called") return { kind: "called" };
  if (options.manualMode) return { kind: "manual_mode" };

  const rooms = open(day, item.queueId);
  const first = rooms[0];
  if (!first) return { kind: "awaiting_start" };

  const inQueueNow = day.items.filter((i) => inQueue(i) && i.queueId === item.queueId);
  // AD-076: remoto que perdeu o prazo de chegada perdeu a vez: vai para o fim ao chegar e não está "à
  // frente" de ninguém. Urgência confirmada não perde a vez, mas também não segura a fila parada. Com o
  // prazo estendido por uma contingência, ainda está a caminho.
  const pastDeadline = (i: QueueItem) => lateness(day, i, now) === "late";
  const passed = (i: QueueItem) => !i.confirmedUrgency && turnPassed(day, i, now);
  const account = (i: QueueItem) => !pastDeadline(i);
  const ahead =
    item.state === "present"
      ? eligible(day, first.id).findIndex((i) => i.id === item.id)
      : passed(item)
        ? inQueueNow.filter((i) => i.id !== item.id && account(i)).length
        : aheadIn(
            day,
            inQueueNow.filter((i) => i.id === item.id || account(i)),
            item,
          );
  if (ahead < 0) return { kind: "awaiting_start" };
  const avg = averageTime(day, item.queueId, now);
  const n = capacity(rooms, now + ((ahead * avg) / rooms.length) * MIN);
  const queue = (ahead * avg) / n;
  const { minutes, pause, blocked, unknown } = withPause(
    day,
    item,
    ahead,
    queue,
    now,
    readyIn(day, inQueueNow, item, now),
  );
  if (unknown) out.unknown = true;
  const comeNow = item.state === "remote" && ahead === 0 && !blocked;
  const primary: Estimate = comeNow
    ? { kind: "come_now" }
    : { kind: "position", position: ahead + 1, minutes: Math.ceil(minutes), ...(pause ? { pause } : {}) };
  const next = pathQueue(day, item.queueId)?.next ?? null;
  if (next === null) return primary;

  // RN-ETA-01c/AD-009: na fila que encaminha, a previsão da próxima vai à parte (inclusive com "venha agora").
  const nextRooms = open(day, next);
  if (nextRooms.length === 0) return primary;
  // Sem hora de volta aqui, não há como prever a próxima.
  if (pause?.until === null) return primary;
  // Quem já está na próxima fila é atendido antes de X chegar lá (RN-TRI-04: fila nova); desta fila, contam os
  // que vêm antes de X, como na posição (quem perdeu a vez vai para o fim, AD-076).
  const fromHere = passed(item)
    ? ahead
    : aheadIn(
        day,
        inQueueNow.filter((i) => i.id === item.id || account(i)),
        item,
      );
  const beforeNext = day.items.filter((i) => i.id !== item.id && inQueue(i) && i.queueId === next).length + fromHere;
  // Esta fila com a pausa dela (o tempo da posição); a próxima soma a pausa dela se cair na espera.
  const hereWeight = comeNow ? 0 : minutes;
  const nextStart = now + hereWeight * MIN;
  const nextAvg = averageTime(day, next, now);
  const nA = capacity(nextRooms, nextStart + ((beforeNext * nextAvg) / nextRooms.length) * MIN);
  const nextQueue = (beforeNext * nextAvg) / nA;
  // Todas as pausas da próxima no caminho; uma sem hora de volta: não há como prever.
  const nextWait = pausedWait(day, next, nextStart, nextQueue * MIN, 0, 0, now);
  if (nextWait.end === null) return primary;
  return { ...primary, query: { minutes: Math.ceil((nextWait.end - now) / MIN) } };
}

/**
 * RN-ETA-03/RN-ETA-06 (AD-057, AD-080): o aviso único. "Venha agora" para o remoto cuja vez está a menos do
 * prazo de chegada da unidade, pelo tempo estimado (com as pausas no caminho; sem hora de volta, não sai), uma
 * vez por item e fila enquanto ele não volta a remoto ("Vou sair" recomeça). Urgência confirmada vem antes de
 * todos e por isso, em geral, recebe na hora (RN-ORD-02). A hora fica em `day.comeNow`: o prazo de chegada conta dela e não tem volta. Em modo manual nada
 * é enviado nem registrado.
 */
export function comeNowNotices(day: SessionDay, now: number, options: Options): { day: SessionDay; events: Event[] } {
  if (options.manualMode || day.state !== "open") return { day, events: [] };
  const fresh: QueueItem[] = [];
  const events: Event[] = [];
  const deadlineMin = day.config.arrivalDeadlineMin ?? DEFAULT_CONFIG.arrivalDeadlineMin;
  for (const i of day.items) {
    if (i.state !== "remote" || arrivalDeadlineEnd(day, i) !== null) continue;
    const out = { unknown: false };
    const e = estimateDetail(day, i.id, now, options, out);
    // Pausa sem hora de volta no caminho (a 1ª ou uma depois dela): não há como saber quando é a vez.
    const known = e.kind === "position" && e.pause?.until !== null && !out.unknown;
    const minutes = e.kind === "come_now" ? 0 : known ? e.minutes : null;
    if (minutes === null || minutes >= deadlineMin) continue;
    fresh.push(i);
    const last = lastCallReason(day, i);
    events.push({
      kind: "come_now",
      itemId: i.id,
      entryId: i.entryId,
      sessionId: day.sessionId,
      data: {
        queueId: i.queueId,
        at: now,
        deadlineMin,
        // Urgência confirmada não perde a vez pelo prazo (AD-076): o aviso não diz que perde.
        losesTurn: !i.confirmedUrgency,
        // Quanto falta para a vez: o push diz "você é o próximo" ou "cerca de N min".
        minutes,
        // AD-100: a última chamada, e por quê ("again": a vez chegou de novo; "left": depois de "Vou sair").
        ...(last ? { last } : {}),
      },
    });
  }
  if (fresh.length === 0) return { day, events };
  // AD-100: o histórico fica (as duas chances contam por fila); vale o mais recente.
  const added: ComeNowNotice[] = fresh.map((i) =>
    firstCallSpent(day, i)
      ? { itemId: i.id, queueId: i.queueId, at: now, last: true }
      : { itemId: i.id, queueId: i.queueId, at: now },
  );
  const notified = { ...day, comeNow: [...(day.comeNow ?? []), ...added] };
  return { day: { ...notified, rooms: waitedByScheduled(notified, fresh, now) }, events };
}

/** AD-100, Q5: por que este "venha agora" já é a última chamada; nulo na 1ª. */
function lastCallReason(day: SessionDay, x: QueueItem): "again" | "left" | null {
  if (!firstCallSpent(day, x)) return null;
  const spent = (day.comeNow ?? []).filter(
    (a) => a.itemId === x.id && a.queueId === x.queueId && (a.turnLostAt !== undefined || a.last),
  );
  const since = Math.max(...spent.map((a) => a.turnLostAt ?? a.at));
  return x.leftAt !== null && x.leftAt > since ? "left" : "again";
}

/**
 * OC11: quem recebe "venha agora" com uma pausa já marcada na fila entra na lista dela, como quem estava a
 * caminho quando ela foi marcada: se chegar no prazo e ninguém mais o chamar, a estação pergunta na hora da pausa.
 */
function waitedByScheduled(day: SessionDay, fresh: QueueItem[], now: number): SessionDay["rooms"] {
  return day.rooms.map((e) => {
    const p = e.pause;
    if (p?.state !== "scheduled" || !pathQueue(day, e.queueId)) return e;
    // Um novo "venha agora" troca o prazo de quem já estava na lista.
    const add = fresh
      .filter((i) => i.queueId === e.queueId)
      .map((i) => ({ id: i.id, by: extendedDeadlineEnd(day, i, now) }))
      .filter((w): w is { id: string; by: number } => w.by !== null);
    if (add.length === 0) return e;
    const ids = new Set(add.map((w) => w.id));
    return { ...e, pause: { ...p, waitFor: [...(p.waitFor ?? []).filter((w) => !ids.has(w.id)), ...add] } };
  });
}

/**
 * AD-076 e AD-100: o prazo do "venha agora" acabou. Na 1ª chamada, com a vez chegada e fora de contingência, a
 * pessoa vai já para o fim (o próximo número), ainda em casa, com o push "perdeu a vez"; a urgência confirmada não
 * vai para o fim e recebe na hora a última chamada, com outro prazo. Vencido o prazo da última chamada (pelo
 * relógio, sem esperar a vez), sai da fila com falta "não veio na última chamada" (RN-FALTA-02). Com o sinal da
 * unidade parado o atraso espera (PV5). Em modo manual nada é enviado nem registrado.
 */
export function turnLostNotices(day: SessionDay, now: number, options: Options): { day: SessionDay; events: Event[] } {
  if (options.manualMode || day.state !== "open") return { day, events: [] };
  const events: Event[] = [];
  let d = day;
  for (const id of day.items.map((i) => i.id)) {
    const i = d.items.find((x) => x.id === id);
    if (i?.state !== "remote") continue;
    const notices = (d.comeNow ?? []).filter((a) => a.itemId === i.id && a.queueId === i.queueId);
    const notice = notices.at(-1);
    if (!notice || notice.turnLostAt !== undefined || (i.leftAt !== null && notice.at < i.leftAt)) continue;
    if (notice.last) {
      if (deadlineClock(d, i, now) !== "late") continue;
      d = {
        ...d,
        comeNow: (d.comeNow ?? []).map((a) => (a === notice ? { ...a, missedAt: now } : a)),
        items: d.items.map((x) => (x.id === i.id ? { ...x, state: "left_queue", exitReason: "last_call" } : x)),
      };
      const ids = { itemId: i.id, entryId: i.entryId, sessionId: d.sessionId };
      events.push(
        { kind: "last_call_missed", ...ids, data: { queueId: i.queueId, at: now, comeNowAt: notice.at } },
        { kind: "no_show", ...ids, reason: "não veio na última chamada" },
        { kind: "left_queue", ...ids },
      );
      continue;
    }
    if (!turnPassed(d, i, now)) continue;
    const spent = (d.comeNow ?? []).map((a) => (a === notice ? { ...a, turnLostAt: now } : a));
    if (i.confirmedUrgency) {
      const deadlineMin = d.config.arrivalDeadlineMin ?? DEFAULT_CONFIG.arrivalDeadlineMin;
      d = { ...d, comeNow: [...spent, { itemId: i.id, queueId: i.queueId, at: now, last: true }] };
      // OC11: a pausa marcada espera o prazo novo, como num "venha agora".
      d = { ...d, rooms: waitedByScheduled(d, [i], now) };
      events.push({
        kind: "come_now",
        itemId: i.id,
        entryId: i.entryId,
        sessionId: d.sessionId,
        data: { queueId: i.queueId, at: now, deadlineMin, losesTurn: false, minutes: 0, last: "kept" },
      });
      continue;
    }
    const number = d.nextNumber;
    d = {
      ...d,
      comeNow: spent,
      nextNumber: number + 1,
      items: d.items.map((x) => (x.id === i.id ? { ...x, number } : x)),
    };
    events.push({
      kind: "turn_lost",
      itemId: i.id,
      entryId: i.entryId,
      sessionId: d.sessionId,
      data: { queueId: i.queueId, at: now, comeNowAt: notice.at, number },
    });
  }
  return events.length === 0 ? { day, events } : { day: d, events };
}
