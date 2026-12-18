import { describe, expect, it } from "vitest";
import { callNext, finish, noShow } from "../src/call.ts";
import { averageTime, comeNowNotices, estimate, turnLostNotices } from "../src/estimate.ts";
import {
  callRound,
  checkIn,
  DEFAULT_CONFIG,
  lateness,
  leaving,
  onTheWayUntil,
  type Room,
  type SessionDay,
  turnLost,
} from "../src/queue.ts";
import type { Result } from "../src/result.ts";
import { alreadyNotified, dayWith, freeze, inRoom, queueItem, triagePath, withItem } from "./fixtures.ts";

const MIN = 60_000;
const T = Date.UTC(2026, 10, 12, 10, 0);
const AUTO = { manualMode: false };
const MANUAL = { manualMode: true };

function apply(r: Result<SessionDay>): SessionDay {
  if (!r.ok) throw new Error(`ação recusada: ${r.error}`);
  return freeze(r.state);
}
const enter = (day: SessionDay, id: string) => apply(checkIn(day, { itemId: id }, T));
const call = (day: SessionDay, roomId = "e1") => apply(callNext(inRoom(day, roomId), { roomId }, T));
const room = (id: string, queueId: string, open = true): Room => ({
  id,
  queueId,
  open,
  calledItemId: null,
});
const close = (day: SessionDay): SessionDay => freeze({ ...day, rooms: day.rooms.map((e) => ({ ...e, open: false })) });
const oneMore = (day: SessionDay): SessionDay => freeze({ ...day, rooms: [...day.rooms, room("e2", "care")] });

/** Ana, João, Bruno e Dora (risco urgente: vem antes dos outros de mesmo nível). */
const four = (): SessionDay => withItem(dayWith(["ana", "joao", "bruno", "dora"]), "dora", { risk: "urgent" });

describe("RN-ETA-01/01b/04: posição e tempo", () => {
  it("RN-ETA-01 queue: eta and position (remoto conta presentes e remotos à frente)", () => {
    let d = four(); // ordem: dora, ana, joao, bruno
    expect(estimate(d, "ana", T, AUTO)).toEqual({ kind: "position", position: 2, minutes: 15 });
    expect(estimate(d, "bruno", T, AUTO)).toEqual({ kind: "position", position: 4, minutes: 45 });
    d = oneMore(d); // 3 à frente × 15 ÷ 2 = 22,5 → 23
    expect(estimate(d, "bruno", T, AUTO)).toEqual({ kind: "position", position: 4, minutes: 23 });
  });

  it("RN-ETA-01b eta: present patient sees real call order (janela protegida)", () => {
    let d = four();
    d = enter(d, "joao");
    d = enter(d, "ana"); // ordem melhor que João, mas fica atrás dele (K=1)
    expect(estimate(d, "joao", T, AUTO)).toEqual({ kind: "position", position: 1, minutes: 0 });
    expect(estimate(d, "ana", T, AUTO)).toEqual({ kind: "position", position: 2, minutes: 15 });
    d = oneMore(d);
    expect(estimate(d, "ana", T, AUTO)).toEqual({ kind: "position", position: 2, minutes: 8 });
    // Remoto continua com RN-ETA-01: Dora, Ana e João à frente, presentes e remotos.
    expect(estimate(d, "bruno", T, AUTO)).toEqual({ kind: "position", position: 4, minutes: 23 });
  });

  it("RN-ETA-04/AD-003 eta: remote first sees come now; present first never does", () => {
    let d = dayWith(["ana", "joao", "dora"]);
    d = withItem(d, "dora", { risk: "urgent" });
    expect(estimate(d, "dora", T, AUTO)).toEqual({ kind: "come_now" });
    expect(estimate(d, "ana", T, AUTO)).toEqual({ kind: "position", position: 2, minutes: 15 });
    expect(estimate(close(d), "dora", T, AUTO)).toEqual({ kind: "awaiting_start" });
    d = enter(d, "dora");
    expect(estimate(d, "dora", T, AUTO)).toEqual({ kind: "position", position: 1, minutes: 0 });
  });

  const triageDay = (): SessionDay => {
    const d = dayWith(["ana", "joao"], {
      rooms: [room("tri", "triage"), room("e1", "care")],
      path: triagePath({ triage: 5 }),
    });
    return freeze({ ...d, items: d.items.map((i) => ({ ...i, queueId: "triage" as const })) });
  };

  it("RN-ETA-01c/AD-009 triage: eta sums both stages (tempo até a triagem, consulta à parte)", () => {
    const tri = triageDay();
    // 1 à frente × 5 min na triagem; consulta: 5 + 1 à frente × 15 min.
    expect(estimate(tri, "joao", T, AUTO)).toEqual({
      kind: "position",
      position: 2,
      minutes: 5,
      query: { minutes: 20 },
    });
    // Ana é a 1ª da triagem: venha agora, e a consulta dela segue à parte (0 + 0 à frente).
    expect(estimate(tri, "ana", T, AUTO)).toEqual({ kind: "come_now", query: { minutes: 0 } });
    // Triagem fechada: sem tempo.
    const closed = freeze({
      ...tri,
      rooms: tri.rooms.map((e) => (e.queueId === "triage" ? { ...e, open: false } : e)),
    });
    expect(estimate(closed, "joao", T, AUTO)).toEqual({ kind: "awaiting_start" });
  });

  it("RN-ETA-01c/AD-009 triage: a consulta conta quem já foi triado; remoto 1º na triagem vê venha agora com consulta", () => {
    let d = enter(triageDay(), "ana");
    d = call(d, "tri");
    d = apply(finish(inRoom(d, "tri"), { roomId: "tri" }, T)); // Ana triada, presente no consultório
    expect(estimate(d, "joao", T, AUTO)).toEqual({ kind: "come_now", query: { minutes: 15 } });
  });

  it("AD-076 triage: quem perdeu a vez vê a consulta contando todos da triagem à frente", () => {
    let d = alreadyNotified(triageDay(), "ana", T, 30);
    d = enter(d, "joao");
    // Ana (nº 1) perdeu o prazo: vai para o fim, atrás de João, na triagem e na consulta.
    expect(estimate(d, "ana", T + 31 * MIN, AUTO)).toEqual({
      kind: "position",
      position: 2,
      minutes: 5,
      query: { minutes: 20 },
    });
  });

  it("RN-ETA-01c/AD-009 triage: presente ainda não triado vê posição, tempo e consulta", () => {
    let d = enter(triageDay(), "ana");
    d = enter(d, "joao");
    expect(estimate(d, "joao", T, AUTO)).toEqual({
      kind: "position",
      position: 2,
      minutes: 5,
      query: { minutes: 20 },
    });
  });
});

describe("RN-ETA-02: sem estação aberta", () => {
  it("RN-ETA-02: sem estação aberta → aguardando início (remoto e presente)", () => {
    let d = four();
    d = enter(d, "joao");
    const stopped = close(d);
    expect(estimate(stopped, "joao", T, AUTO)).toEqual({ kind: "awaiting_start" });
    expect(estimate(stopped, "bruno", T, AUTO)).toEqual({ kind: "awaiting_start" });
    expect(estimate(stopped, "dora", T, AUTO)).toEqual({ kind: "awaiting_start" });
  });

  it("RN-ETA-02: estação aberta de outra etapa não conta; estação fechada na etapa fica aguardando", () => {
    const d = dayWith(["ana", "joao"], { rooms: [room("e1", "care", false), room("tri", "triage")] });
    expect(estimate(d, "ana", T, AUTO)).toEqual({ kind: "awaiting_start" });
  });
});

describe("RN-ETA-03/AD-080: o aviso único ('venha agora' 30 min antes da vez)", () => {
  const notified = (events: { itemId?: string }[]) => events.map((e) => e.itemId);

  it("sai quando a vez está a menos do prazo de chegada, uma vez só, com quanto falta", () => {
    let d = four(); // dora 0, ana 15, joao 30, bruno 45
    const a1 = comeNowNotices(d, T, AUTO);
    expect(a1.events.every((e) => e.kind === "come_now")).toBe(true);
    expect(notified(a1.events).sort()).toEqual(["ana", "dora"]); // 30 min exatos não é "abaixo"
    expect(a1.events.find((e) => e.itemId === "ana")?.data).toEqual({
      queueId: "care",
      at: T,
      deadlineMin: 30,
      losesTurn: true,
      minutes: 15,
    });
    d = freeze(a1.day);
    expect(comeNowNotices(d, T, AUTO).events).toEqual([]);

    d = enter(d, "dora");
    d = call(d);
    const a2 = comeNowNotices(d, T, AUTO);
    expect(notified(a2.events)).toEqual(["joao"]); // 1 à frente (Ana) = 15 min
    expect(comeNowNotices(freeze(a2.day), T, AUTO).events).toEqual([]);
  });

  it("AD-080: a Bia é a 6ª e a sala atende uma a cada 10 min: o aviso sai quando ela é a 3ª", () => {
    const ids = ["a", "b", "c", "d", "e", "bia"];
    const d = dayWith(ids, { config: { ...DEFAULT_CONFIG, initialAverageTimeMin: 10 } });
    expect(notified(comeNowNotices(d, T, AUTO).events)).toEqual(["a", "b", "c"]);
    const third = freeze({ ...d, items: d.items.filter((i) => !["a", "b", "c"].includes(i.id)) });
    expect(notified(comeNowNotices(third, T, AUTO).events)).toEqual(["d", "e", "bia"]);
  });

  it("o limite é o prazo de chegada da unidade e vale 'abaixo de'", () => {
    const d = dayWith(["ana", "joao", "bruno"], { config: { ...DEFAULT_CONFIG, arrivalDeadlineMin: 31 } });
    expect(notified(comeNowNotices(d, T, AUTO).events)).toEqual(["ana", "joao", "bruno"]);
  });

  it("só remoto recebe; presente não, e sem estação aberta ninguém", () => {
    let d = dayWith(["ana", "joao"]);
    d = enter(d, "ana");
    expect(notified(comeNowNotices(d, T, AUTO).events)).toEqual(["joao"]);
    expect(comeNowNotices(close(dayWith(["ana"])), T, AUTO).events).toEqual([]);
  });

  it("sem volta: com a fila pior depois do aviso, o prazo segue e não sai outro", () => {
    // Ana e João já avisados; chega uma urgência confirmada na frente: a vez do João fica a 30 min.
    let d = withItem(dayWith(["ana", "joao", "dora"]), "dora", { confirmedUrgency: true });
    d = alreadyNotified(alreadyNotified(d, "ana", T), "joao", T);
    expect(estimate(d, "joao", T, AUTO)).toEqual({ kind: "position", position: 3, minutes: 30 });
    expect(notified(comeNowNotices(d, T, AUTO).events)).toEqual(["dora"]);
    // O prazo dele continua contando da hora do aviso.
    const joao = d.items.find((i) => i.id === "joao");
    if (!joao) throw new Error("joao");
    // Passado o prazo, com gente à frente, a vez ainda não chegou (UN3): não perde o lugar.
    expect(lateness(d, joao, T + 30 * MIN)).toBe("overdue");
  });

  it("a caminho até: a hora do aviso mais o prazo (estendido pelas quedas); nulo em casa sem aviso, presente ou atrasado", () => {
    let d = alreadyNotified(dayWith(["ana", "joao", "bia"]), "ana", T);
    expect(onTheWayUntil(d, "ana", T + MIN)).toBe(T + 30 * MIN);
    expect(onTheWayUntil(d, "joao", T + MIN)).toBeNull();
    expect(onTheWayUntil(d, "ana", T + 30 * MIN)).toBeNull(); // perdeu a vez
    d = freeze({ ...d, contingencies: [{ start: T + 10 * MIN, end: T + 20 * MIN }] });
    expect(onTheWayUntil(d, "ana", T + 35 * MIN)).toBe(T + 40 * MIN);
    expect(onTheWayUntil(enter(d, "ana"), "ana", T + MIN)).toBeNull();
  });

  it("perdeu a vez: só depois do prazo do aviso, fora de contingência", () => {
    const d = alreadyNotified(dayWith(["ana", "joao"]), "ana", T);
    expect(turnLost(d, "ana", T + 29 * MIN)).toBe(false);
    expect(turnLost(d, "ana", T + 30 * MIN)).toBe(true);
    expect(turnLost(d, "joao", T + 30 * MIN)).toBe(false); // sem aviso
    expect(turnLost(enter(d, "ana"), "ana", T + 30 * MIN)).toBe(false); // chegou
    // Urgência confirmada não perde a vez pelo prazo (AD-076).
    expect(turnLost(withItem(d, "ana", { confirmedUrgency: true }), "ana", T + 30 * MIN)).toBe(false);
  });

  it("RN-ORD-02: urgência confirmada vem antes de todos, então recebe na hora; atrás de outra, espera o prazo", () => {
    const ids = ["a", "b", "c", "dora"];
    const d = withItem(dayWith(ids, { config: { ...DEFAULT_CONFIG, arrivalDeadlineMin: 10 } }), "dora", {
      confirmedUrgency: true,
    });
    const sent = comeNowNotices(d, T, AUTO).events;
    expect(notified(sent)).toEqual(["dora"]); // a 1ª: 0 min; "a" fica a 15 min, acima de 10
    expect(sent[0]?.data).toMatchObject({ losesTurn: false });
    // Atrás de outra urgência, com a vez a 15 min (acima do prazo): não recebe ainda, para o prazo não vencer
    // antes da vez (ela perderia o lugar na conta dos outros e não receberia outro aviso).
    const two = withItem(d, "a", { confirmedUrgency: true }); // "a" se inscreveu antes: vem primeiro
    expect(notified(comeNowNotices(two, T, AUTO).events)).toEqual(["a"]);
  });

  it("RN-ETA-01c triage: um aviso por etapa (a triagem e, depois de 'vou sair', o consultório)", () => {
    let d = dayWith(["ana", "joao"], {
      rooms: [room("tri", "triage"), room("e1", "care")],
      config: { ...DEFAULT_CONFIG, arrivalDeadlineMin: 10 },
      path: triagePath({ triage: 5 }),
    });
    d = freeze({ ...d, items: d.items.map((i) => ({ ...i, queueId: "triage" as const })) });
    const a1 = comeNowNotices(d, T, AUTO);
    expect(a1.events.map((e) => [e.itemId, e.data?.queueId])).toEqual([
      ["ana", "triage"],
      ["joao", "triage"],
    ]); // João: ~5 min na triagem (a soma daria 20)
    d = freeze(a1.day);
    d = enter(enter(d, "ana"), "joao");
    d = call(d, "tri"); // Ana na triagem
    d = call(d, "tri"); // João na triagem; Ana triada, presente no atendimento
    d = apply(finish(inRoom(d, "tri"), { roomId: "tri" }, T)); // João triado
    d = apply(leaving(d, { itemId: "joao" }, T)); // fila do consultório: vai para casa
    // 1 à frente (Ana) × 15 min > 10: nada.
    expect(comeNowNotices(d, T, AUTO).events).toEqual([]);
    d = call(d, "e1"); // Ana entra no consultório
    const a2 = comeNowNotices(d, T, AUTO);
    expect(a2.events.map((e) => [e.itemId, e.data?.queueId])).toEqual([["joao", "care"]]);
    expect(comeNowNotices(freeze(a2.day), T, AUTO).events).toEqual([]);
  });
});

describe("RN-SES-05: modo manual", () => {
  it("RN-SES-05: modo manual não avisa e não estima", () => {
    const d = four();
    expect(estimate(d, "dora", T, MANUAL)).toEqual({ kind: "manual_mode" });
    expect(estimate(d, "bruno", T, MANUAL)).toEqual({ kind: "manual_mode" });
    const r = comeNowNotices(d, T, MANUAL);
    expect(r.events).toEqual([]);
    expect(r.day).toBe(d);
    // Ao voltar o sinal, quem não foi avisado ainda é avisado.
    expect(comeNowNotices(d, T, AUTO).events.length).toBeGreaterThan(0);
  });
});

describe("RN-ETA-05: tempo médio", () => {
  /** Chamadas na estação e1 com os intervalos dados (min) entre elas; a última não tem duração. */
  function withIntervals(gaps: number[], partial: Partial<SessionDay> = {}): SessionDay {
    let at = T;
    const times = [at, ...gaps.map((g) => (at += g * MIN))];
    const items = times.map((_, k) => queueItem(`x${k}`, k + 1));
    return dayWith([], {
      items,
      calls: times.map((t, k) => ({ itemId: `x${k}`, queueId: "care" as const, roomId: "e1", at: t })),
      ...partial,
    });
  }
  const end = T + 24 * 60 * MIN;

  it("RN-ETA-05: menos de 3 atendimentos válidos usa o tempo inicial (e o da unidade)", () => {
    expect(averageTime(dayWith(["a"]), "care", end)).toBe(15);
    expect(averageTime(withIntervals([10, 10]), "care", end)).toBe(15); // 2 < 3
    expect(averageTime(withIntervals([10, 10, 10]), "care", end)).toBe(10);
    const d = dayWith([], { config: { ...DEFAULT_CONFIG, initialAverageTimeMin: 20 } });
    expect(averageTime(d, "care", end)).toBe(20);
    expect(averageTime(dayWith([], { path: triagePath({ triage: 5 }) }), "triage", end)).toBe(5);
    expect(averageTime(dayWith([]), "outro", end)).toBe(15);
  });

  it("RN-ETA-05: média dos últimos 10, a última chamada da estação não entra", () => {
    // 12 durações: as 2 mais antigas (20, não fora da curva) ficam fora da janela; a última chamada não é duração.
    // Com a janela: 10 de 10 min = 10. Sem a janela: (2 x 20 + 10 x 10) / 12 = 11,67.
    const gaps = [20, 20, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10];
    expect(averageTime(withIntervals(gaps), "care", end)).toBe(10);
  });

  it("RN-ETA-05: descarta fora da curva (< 1/3 ou > 3× a mediana)", () => {
    const gaps = [10, 10, 10, 10, 10, 10, 10, 10, 2, 40]; // mediana 10: 2 < 3,33 e 40 > 30 saem
    expect(averageTime(withIntervals(gaps), "care", end)).toBe(10);
    // 30 min exatos (3×) não é "fora".
    const border = [10, 10, 10, 10, 10, 10, 10, 10, 30, 10];
    expect(averageTime(withIntervals(border), "care", end)).toBe(12);
  });

  it("RN-ETA-05: o limite inferior é 1/3 da mediana, inclusive (10/3 min não é fora da curva)", () => {
    // mediana 10; 10/3 min = 200 s exatos fica; (10/3 - 1/60) sai.
    const inside = withIntervals([10, 10, 10, 10, 10, 10, 10, 10 / 3, 10, 10]);
    expect(averageTime(inside, "care", end)).toBeCloseTo((9 * 10 + 10 / 3) / 10, 9);
    const outside = withIntervals([10, 10, 10, 10, 10, 10, 10, 10 / 3 - 1 / 60, 10, 10]);
    expect(averageTime(outside, "care", end)).toBe(10);
  });

  it("RN-ETA-05: o tempo médio calculado alimenta a estimativa", () => {
    const d = withIntervals([10, 10, 10, 10]);
    const day = freeze({
      ...d,
      items: [
        ...d.items.map((i) => ({ ...i, state: "done_in_queue" as const })),
        queueItem("a", 100),
        queueItem("b", 101),
        queueItem("c", 102),
      ],
    });
    expect(estimate(day, "c", end, AUTO)).toEqual({ kind: "position", position: 3, minutes: 20 });
  });

  it("RN-ETA-05: durações por estação, só da etapa pedida", () => {
    const d = dayWith([], {
      rooms: [room("e1", "care"), room("e2", "care")],
      items: [1, 2, 3, 4, 5, 6].map((n) => queueItem(`x${n}`, n)),
      calls: [
        { itemId: "x1", queueId: "care", roomId: "e1", at: T },
        { itemId: "x2", queueId: "care", roomId: "e2", at: T + 1 * MIN },
        { itemId: "x3", queueId: "care", roomId: "e1", at: T + 20 * MIN },
        { itemId: "x4", queueId: "care", roomId: "e2", at: T + 21 * MIN },
        { itemId: "x5", queueId: "care", roomId: "e1", at: T + 40 * MIN },
        { itemId: "x6", queueId: "triage", roomId: "tri", at: T + 41 * MIN },
      ],
    });
    // e1: 20, 20 (última não entra); e2: 20 (última não entra) → 3 válidas = 20.
    expect(averageTime(d, "care", end)).toBe(20);
  });
});

describe("I4: estimativa só para quem espera na sessão aberta", () => {
  it('RN-ETA-01/RN-CHAM-02: chamado vê "chamado", não uma posição', () => {
    const d = call(enter(four(), "ana"));
    expect(estimate(d, "ana", T, AUTO)).toEqual({ kind: "called" });
    expect(estimate(d, "ana", T, MANUAL)).toEqual({ kind: "called" });
  });

  it("RN-ETA-01: atendido, fora da fila ou remanejado: fora da fila", () => {
    const d = apply(finish(call(enter(four(), "ana")), { roomId: "e1" }, T + MIN));
    expect(estimate(d, "ana", T, AUTO)).toEqual({ kind: "out_of_queue" });
    for (const state of ["left_queue", "reassigned"] as const) {
      expect(estimate(withItem(four(), "bruno", { state }), "bruno", T, AUTO)).toEqual({ kind: "out_of_queue" });
    }
  });

  it("RN-SES-05: sessão planejada aguarda o início; encerrada ou cancelada, fora da fila", () => {
    expect(estimate(freeze({ ...four(), state: "planned" as const }), "ana", T, AUTO)).toEqual({
      kind: "awaiting_start",
    });
    for (const state of ["closed", "cancelled"] as const) {
      expect(estimate(freeze({ ...four(), state }), "ana", T, AUTO)).toEqual({ kind: "out_of_queue" });
    }
  });
});

describe("RN-ETA-06/AD-057: prazo de chegada depois do 'venha agora'", () => {
  const DEADLINE = DEFAULT_CONFIG.arrivalDeadlineMin * MIN;
  const notify = (day: SessionDay, at: number) => comeNowNotices(day, at, AUTO);
  const checkInAt = (day: SessionDay, id: string, at: number) => checkIn(day, { itemId: id }, at);
  const callAt = (day: SessionDay, at: number) => apply(callNext(day, { roomId: "e1" }, at));
  const lost = (r: ReturnType<typeof checkIn>) => {
    if (!r.ok) throw new Error(r.error);
    return r.events.find((e) => e.kind === "present")?.data?.lostTurn;
  };

  it("registra o 'venha agora' uma vez, com a hora, e avisa só quem está a menos do prazo (AD-080)", () => {
    const a1 = notify(dayWith(["ana", "bruno", "carla"]), T); // 0, 15 e 30 min
    expect(a1.events).toEqual([
      expect.objectContaining({
        kind: "come_now",
        itemId: "ana",
        data: { queueId: "care", at: T, deadlineMin: 30, losesTurn: true, minutes: 0 },
      }),
      expect.objectContaining({ kind: "come_now", itemId: "bruno" }),
    ]);
    expect(a1.day.comeNow).toEqual([
      { itemId: "ana", queueId: "care", at: T },
      { itemId: "bruno", queueId: "care", at: T },
    ]);
    expect(notify(freeze(a1.day), T + MIN).events).toEqual([]);
  });

  it("fila parada: quem não chega no prazo deixa de travar a estimativa do próximo", () => {
    // Uma a cada 30 min: o Bruno fica a 30 min e não recebe junto com a Ana.
    const slow = dayWith(["ana", "bruno"], { config: { ...DEFAULT_CONFIG, initialAverageTimeMin: 30 } });
    const d = freeze(notify(slow, T).day);
    expect(estimate(d, "bruno", T + DEADLINE - 1, AUTO)).toEqual({ kind: "position", position: 2, minutes: 30 });
    expect(estimate(d, "bruno", T + DEADLINE, AUTO)).toEqual({ kind: "come_now" });
    const a2 = notify(d, T + DEADLINE);
    expect(a2.events.map((e) => e.itemId)).toEqual(["bruno"]);
    // AD-076: Ana perdeu a vez pelo prazo, mesmo sem ninguém chamado: vai para o fim.
    expect(estimate(freeze(a2.day), "ana", T + DEADLINE, AUTO)).toEqual({ kind: "position", position: 2, minutes: 30 });
  });

  it("dentro do prazo, chamar quem vem depois não tira a vez de quem está a caminho", () => {
    let d = freeze(notify(dayWith(["ana", "pedro"]), T).day);
    d = apply(checkInAt(d, "pedro", T));
    d = callAt(d, T + DEADLINE - MIN);
    const r = checkInAt(d, "ana", T + DEADLINE - 1);
    expect(lost(r)).toBe(false);
  });

  it("depois do prazo, perde a vez (AD-076)", () => {
    let d = freeze(notify(dayWith(["ana", "pedro"]), T).day);
    d = apply(checkInAt(d, "pedro", T));
    d = callAt(d, T + DEADLINE);
    expect(lost(checkInAt(d, "ana", T + DEADLINE + MIN))).toBe(true);
  });

  it("antes do 'venha agora', ninguém perde a vez (o 10º não cai porque o balcão andou)", () => {
    // Ana #1 e Bia #2 remotas; Pedro #3 entra pelo balcão e é chamado antes de qualquer aviso.
    let d = apply(checkInAt(dayWith(["ana", "bia", "pedro"]), "pedro", T));
    d = callAt(d, T + MIN);
    expect(lost(checkInAt(d, "bia", T + 30 * MIN))).toBe(false);
    expect(estimate(d, "bia", T + 30 * MIN, AUTO)).toEqual({ kind: "position", position: 2, minutes: 15 });
  });

  it("'Vou sair' recomeça o prazo no próximo 'venha agora'", () => {
    let d = freeze(notify(dayWith(["ana", "bruno"]), T).day);
    d = apply(checkInAt(d, "ana", T + MIN));
    d = apply(leaving(d, { itemId: "ana" }, T + 30 * MIN));
    const a = notify(d, T + 31 * MIN);
    expect(a.events.map((e) => [e.itemId, e.data?.at])).toEqual([["ana", T + 31 * MIN]]);
    // AD-100: o histórico fica; vale o mais recente.
    expect(a.day.comeNow).toEqual([
      { itemId: "ana", queueId: "care", at: T },
      { itemId: "bruno", queueId: "care", at: T },
      { itemId: "ana", queueId: "care", at: T + 31 * MIN },
    ]);
  });

  it("UN3: passado o prazo, só perde a vez quando a vez chega (ninguém à frente)", () => {
    // Caio recebe às 10:00; Ana e Bruno estão na unidade, à frente dele.
    let d = alreadyNotified(dayWith(["ana", "bruno", "caio"]), "caio", T);
    d = apply(checkInAt(d, "ana", T));
    d = apply(checkInAt(d, "bruno", T));
    // 10:31: uma consulta demorou e os dois ainda esperam; o Caio chega e mantém o lugar.
    expect(turnLost(d, "caio", T + DEADLINE + MIN)).toBe(false);
    expect(lost(checkInAt(d, "caio", T + DEADLINE + MIN))).toBe(false);
    expect(turnLostNotices(d, T + DEADLINE + MIN, AUTO).events).toEqual([]);
    // Ana e Bruno são chamados: a vez do Caio chegou e ele não está: perde a vez.
    d = callAt(callAt(d, T + DEADLINE), T + DEADLINE);
    expect(turnLost(d, "caio", T + DEADLINE + MIN)).toBe(true);
    expect(lost(checkInAt(d, "caio", T + DEADLINE + MIN))).toBe(true);
    const r = turnLostNotices(d, T + DEADLINE + MIN, AUTO);
    expect(r.events.map((e) => e.itemId)).toEqual(["caio"]);
    // AD-100: com o "perdeu a vez" ele vai já para o fim (o próximo número) e espera a última chamada.
    expect(r.day.items.find((i) => i.id === "caio")?.number).toBe(4);
    // Depois do "perdeu a vez", não tem volta: uma urgência que chega na frente não devolve o lugar.
    const dora = queueItem("dora", 9, { confirmedUrgency: true, state: "present" });
    const after = freeze({ ...r.day, items: [...r.day.items, dora] });
    expect(callRound(after, "caio", T + DEADLINE + 2 * MIN)).toBe("moved_to_end");
    // Nem uma queda registrada depois do push, que estenderia o prazo, devolve o lugar.
    const fell = freeze({ ...r.day, contingencies: [{ start: T + 20 * MIN, end: T + 40 * MIN }] });
    expect(callRound(fell, "caio", T + DEADLINE + 2 * MIN)).toBe("moved_to_end");
  });

  it("UN3: quem já recebeu 'perdeu a vez' não volta a contar à frente, nem com uma queda registrada depois", () => {
    // Ana recebeu às 10:00 e Bruno às 9:45; nenhum dos dois veio. Às 10:31 a Ana recebe o "perdeu a vez".
    let d = alreadyNotified(alreadyNotified(dayWith(["ana", "bruno"]), "ana", T), "bruno", T - 15 * MIN);
    // Só o registro da Ana (o Bruno ainda não foi julgado neste giro).
    d = freeze({
      ...d,
      comeNow: (d.comeNow ?? []).map((a) => (a.itemId === "ana" ? { ...a, turnLostAt: T + 31 * MIN } : a)),
      // AD-100: o "perdeu a vez" manda para o fim (o próximo número).
      items: d.items.map((i) => (i.id === "ana" ? { ...i, number: 3 } : i)),
      nextNumber: 4,
    });
    // A recepção registra uma queda das 10:20 às 10:40: estenderia o prazo da Ana até 10:50 (o do Bruno acabou
    // às 10:15, antes dela). A Ana não volta a contar à frente, então às 10:35 a vez do Bruno chegou.
    d = freeze({ ...d, contingencies: [{ start: T + 20 * MIN, end: T + 40 * MIN }] });
    const bruno = d.items.find((i) => i.id === "bruno");
    if (!bruno) throw new Error("bruno");
    expect(lateness(d, bruno, T + 35 * MIN)).toBe("late");
  });

  it("UN3 com as vagas dos idosos: a vez é julgada na mesma ordem da posição", () => {
    const prio = (groups: ("elderly" | "elderly80" | "pregnant")[]) => ({
      priority: { groups, verified: true, verifiedAt: T - MIN },
    });
    // Xavier (60-79, #1, em casa), Gal (gestante, #2, na unidade) e Lia (80+, em casa, perdeu a vez e foi para o
    // fim, #4, AD-100). No fim, a Lia continua com a vaga dos idosos (RV7), como quem chegava atrasado.
    let d = dayWith(["xavier", "gal", "lia"]);
    d = withItem(
      withItem(withItem(d, "xavier", prio(["elderly"])), "gal", prio(["pregnant"])),
      "lia",
      prio(["elderly80"]),
    );
    d = alreadyNotified(alreadyNotified(d, "xavier", T), "lia", T - 40 * MIN);
    d = freeze({
      ...d,
      comeNow: (d.comeNow ?? []).map((a) => (a.itemId === "lia" ? { ...a, turnLostAt: T - 9 * MIN } : a)),
      items: d.items.map((i) => (i.id === "lia" ? { ...i, number: 4 } : i)),
      nextNumber: 5,
    });
    d = apply(checkInAt(d, "gal", T));
    const position = estimate(d, "xavier", T + DEADLINE - MIN, AUTO);
    // A posição e a vez andam juntas: quem não é o próximo pela posição não perde a vez pelo prazo.
    expect(turnLost(d, "xavier", T + DEADLINE + MIN)).toBe(position.kind === "come_now");
    expect(position).toEqual({ kind: "position", position: 3, minutes: 30 });
  });

  it("modo manual não registra nem avisa", () => {
    const d = dayWith(["ana"]);
    const r = comeNowNotices(d, T, MANUAL);
    expect(r.events).toEqual([]);
    expect(r.day).toBe(d);
  });
});

describe("revisão 2026-11-13: estimativa honesta", () => {
  it("remoto cuja vez já passou não recebe outro 'venha agora' como se fosse o próximo", () => {
    // Ana #1 remota; Bruno #2 e Carla #3 presentes; Bruno é chamado: a vez de Ana passou (AD-010).
    let d = alreadyNotified(dayWith(["ana", "bruno", "carla"]), "ana");
    d = enter(d, "bruno");
    d = enter(d, "carla");
    d = call(d);
    const e = estimate(d, "ana", T, AUTO);
    expect(e.kind).toBe("position");
    // Ela vai para o fim: Carla presente vem antes.
    expect(e).toMatchObject({ position: 2 });
    expect(comeNowNotices(d, T, AUTO).events.filter((x) => x.itemId === "ana")).toEqual([]);
  });

  it("RN-ETA-05: chamada que terminou em 'não compareceu' não conta como atendimento no tempo médio", () => {
    let d = dayWith(["a", "b", "c", "d", "e", "f", "g"]);
    for (const id of ["a", "b", "c", "d", "e", "f", "g"]) d = enter(d, id);
    let t = T;
    const step = (min: number, skip: boolean) => {
      d = apply(callNext(d, { roomId: "e1" }, t));
      if (skip) d = apply(noShow(d, { roomId: "e1" }, t + min * MIN));
      t += min * MIN;
    };
    // atendimentos de 20 min intercalados com pulos de 5 min (a mediana não filtra os pulos)
    step(20, false);
    step(5, true);
    step(20, false);
    step(5, true);
    step(20, false);
    step(5, true);
    d = apply(callNext(d, { roomId: "e1" }, t));
    expect(averageTime(d, "care", t)).toBe(20);
  });
});

describe("RV7: em casa, a posição usa as vagas dos idosos, como a chamada (AD-075)", () => {
  const g = (x: string[]) => ({ groups: x as never, verified: false, verifiedAt: null });
  const pos = (d: ReturnType<typeof dayWith>, id: string) => {
    const e = estimate(d, id, T, AUTO);
    return e.kind === "position" ? e.position : e.kind;
  };

  it("o 80+ fica com a primeira vaga de idoso; a gestante não sai do lugar", () => {
    let d = dayWith(["bia", "gil", "ana"]);
    d = withItem(d, "bia", { priority: g(["elderly"]) });
    d = withItem(d, "gil", { priority: g(["pregnant"]) });
    d = withItem(d, "ana", { priority: g(["elderly80"]) });
    expect(pos(d, "ana")).toBe("come_now");
    expect(pos(d, "gil")).toBe(2);
    expect(pos(d, "bia")).toBe(3);
  });

  it("o 80+ já chamado continua com a vaga: a Bia (70) em casa fica no lugar que era dele", () => {
    let d = dayWith(["bia", "gil", "ana"]);
    d = withItem(d, "bia", { priority: g(["elderly"]) });
    d = withItem(d, "gil", { priority: g(["pregnant"]) });
    d = withItem(d, "ana", { priority: g(["elderly80"]), state: "called" });
    d = { ...d, calls: [{ itemId: "ana", queueId: "care", roomId: "e1", at: T }] };
    expect(pos(d, "gil")).toBe("come_now");
    expect(pos(d, "bia")).toBe(2);
  });

  it("o idoso de 60-79 que também é de outro grupo fica no lugar da senha (AD-075)", () => {
    let d = dayWith(["bia", "ana"]);
    d = withItem(d, "bia", { priority: g(["elderly", "disability"]) });
    d = withItem(d, "ana", { priority: g(["elderly80"]) });
    expect(pos(d, "bia")).toBe("come_now");
    expect(pos(d, "ana")).toBe(2);
  });
});

describe('AD-076: push "perdeu a vez" quando o prazo de chegada acaba', () => {
  const DEADLINE = DEFAULT_CONFIG.arrivalDeadlineMin * MIN;
  const lostNotices = (day: SessionDay, at: number, options = AUTO) => turnLostNotices(day, at, options);

  it("avisa uma vez, quando o prazo acaba, com a etapa e a hora do 'venha agora'", () => {
    const d = alreadyNotified(dayWith(["ana", "bruno"]), "ana", T);
    expect(lostNotices(d, T + DEADLINE - 1).events).toEqual([]);
    const r = lostNotices(d, T + DEADLINE);
    expect(r.events).toEqual([
      expect.objectContaining({
        kind: "turn_lost",
        itemId: "ana",
        data: { queueId: "care", at: T + DEADLINE, comeNowAt: T, number: 3 },
      }),
    ]);
    expect(lostNotices(freeze(r.day), T + DEADLINE + MIN).events).toEqual([]);
  });

  it("não avisa quem chegou, quem tem urgência confirmada, o prazo parado por contingência nem o modo manual", () => {
    const d = alreadyNotified(dayWith(["ana", "bruno"]), "ana", T);
    expect(lostNotices(enter(d, "ana"), T + DEADLINE).events).toEqual([]);
    // AD-100: a urgência confirmada não perde a vez; recebe a última chamada.
    const urgent = withItem(d, "ana", { confirmedUrgency: true, risk: "urgent" });
    expect(lostNotices(urgent, T + DEADLINE).events.map((e) => [e.kind, e.data?.last])).toEqual([["come_now", "kept"]]);
    const fall = freeze({ ...d, contingencies: [{ start: T + MIN, end: T + 11 * MIN }] });
    expect(lostNotices(fall, T + DEADLINE).events).toEqual([]);
    expect(lostNotices(fall, T + DEADLINE + 10 * MIN).events).toHaveLength(1);
    expect(lostNotices(d, T + DEADLINE, MANUAL)).toEqual({ day: d, events: [] });
  });

  it("AD-100: depois do 'perdeu a vez', o próximo 'venha agora' é a última chamada, e perdê-la tira da fila", () => {
    let d = alreadyNotified(dayWith(["ana"]), "ana", T);
    d = freeze(lostNotices(d, T + DEADLINE).day);
    const last = comeNowNotices(d, T + DEADLINE + MIN, AUTO);
    expect(last.events.map((e) => e.data?.last)).toEqual(["again"]);
    expect(lostNotices(freeze(last.day), T + 2 * DEADLINE + MIN).events.map((e) => e.kind)).toEqual([
      "last_call_missed",
      "no_show",
      "left_queue",
    ]);
  });
});

describe('AD-076: o "venha agora" diz se a pessoa perde a vez', () => {
  it("urgência confirmada não perde a vez pelo prazo", () => {
    const d = withItem(dayWith(["ana", "bruno"]), "ana", { confirmedUrgency: true, risk: "urgent" });
    expect(comeNowNotices(d, T, AUTO).events[0]?.data).toMatchObject({ losesTurn: false });
  });
});
