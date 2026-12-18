import { describe, expect, it } from "vitest";
import { callNext } from "../src/call.ts";
import { comeNowNotices, estimate, turnLostNotices } from "../src/estimate.ts";
import { pauseRoom } from "../src/pause.ts";
import { callRound, checkIn, DEFAULT_CONFIG, leaving, type SessionDay, verifyAndMark } from "../src/queue.ts";
import type { Result } from "../src/result.ts";
import { dayWith, freeze, triagePath, withItem } from "./fixtures.ts";

const MIN = 60_000;
const T = Date.UTC(2026, 11, 15, 12, 0);
const AUTO = { manualMode: false };
const MANUAL = { manualMode: true };
const DEADLINE = DEFAULT_CONFIG.arrivalDeadlineMin * MIN;

function apply(r: Result<SessionDay>): SessionDay {
  if (!r.ok) throw new Error(r.error);
  return freeze(r.state);
}

/** Um atendimento a cada 30 min: só o 1º da fila recebe o "venha agora". */
const slow = (ids: string[], partial: Partial<SessionDay> = {}) =>
  dayWith(ids, { config: { ...DEFAULT_CONFIG, initialAverageTimeMin: 30 }, ...partial });
/** A varredura dos avisos da API: "venha agora" e depois o prazo vencido. */
const sweep = (day: SessionDay, at: number, options = AUTO) => {
  const come = comeNowNotices(day, at, options);
  const lost = turnLostNotices(freeze(come.day), at, options);
  return { day: freeze(lost.day), events: [...come.events, ...lost.events] };
};
const kinds = (r: { events: { kind: string; itemId?: string }[] }) => r.events.map((e) => [e.kind, e.itemId]);
const ana = (d: SessionDay) => d.items.find((i) => i.id === "ana");

describe("AD-100: duas chamadas (RN-ETA-06)", () => {
  it("perdeu o 1º prazo: vai já para o fim, ainda em casa, e quem estava atrás anda", () => {
    const first = sweep(slow(["ana", "bruno"]), T);
    expect(kinds(first)).toEqual([["come_now", "ana"]]);
    const r = sweep(first.day, T + DEADLINE);
    expect(r.events).toContainEqual(
      expect.objectContaining({ kind: "turn_lost", itemId: "ana", data: expect.objectContaining({ number: 3 }) }),
    );
    expect(ana(r.day)).toMatchObject({ state: "remote", number: 3 });
    expect(r.day.nextNumber).toBe(4);
    // O Bruno passa a ser o próximo e recebe o "venha agora" dele.
    expect(r.events).toContainEqual(expect.objectContaining({ kind: "come_now", itemId: "bruno" }));
    expect(estimate(r.day, "ana", T + DEADLINE, AUTO)).toEqual({ kind: "position", position: 2, minutes: 30 });
    expect(callRound(r.day, "ana", T + DEADLINE)).toBe("moved_to_end");
  });

  it("no instante do 1º prazo vencido, antes da varredura, o app já diz que foi para o fim", () => {
    const d = sweep(slow(["ana", "bruno"]), T).day;
    expect(callRound(d, "ana", T + DEADLINE - 1)).toBe("first");
    expect(callRound(d, "ana", T + DEADLINE)).toBe("moved_to_end");
    // Na unidade, ou de volta em casa depois de "Vou sair" (antes do próximo aviso), não há chamada em curso.
    const here = apply(checkIn(d, { itemId: "ana" }, T + MIN));
    expect(callRound(here, "ana", T + MIN)).toBeNull();
    expect(callRound(apply(leaving(here, { itemId: "ana" }, T + 2 * MIN)), "ana", T + 2 * MIN)).toBeNull();
  });

  it("quando a vez chega de novo, sai a última chamada; quem vem nela e chega a tempo fica com o número novo", () => {
    let d = sweep(slow(["ana", "bruno"]), T).day;
    d = sweep(d, T + DEADLINE).day;
    // O Bruno chega e é chamado: a Ana volta a ser a próxima.
    d = apply(checkIn(d, { itemId: "bruno" }, T + DEADLINE + MIN));
    d = apply(callNext(d, { roomId: "e1" }, T + DEADLINE + 2 * MIN));
    const last = sweep(d, T + DEADLINE + 3 * MIN);
    expect(last.events).toEqual([
      expect.objectContaining({ kind: "come_now", itemId: "ana", data: expect.objectContaining({ last: "again" }) }),
    ]);
    expect(callRound(last.day, "ana", T + DEADLINE + 3 * MIN)).toBe("last");
    const r = checkIn(last.day, { itemId: "ana" }, T + 2 * DEADLINE);
    expect(r.ok && r.events.find((e) => e.kind === "present")?.data).toMatchObject({ number: 3, lostTurn: false });
  });

  it("chegar antes da última chamada não manda para o fim de novo", () => {
    let d = sweep(slow(["ana", "bruno"]), T).day;
    d = sweep(d, T + DEADLINE).day;
    const r = checkIn(d, { itemId: "ana" }, T + DEADLINE + 5 * MIN);
    expect(r.ok && r.events.find((e) => e.kind === "present")?.data).toMatchObject({ number: 3, lostTurn: false });
  });

  it("não veio na última chamada: sai da fila de hoje com falta, sem esperar a vez", () => {
    let d = sweep(slow(["ana", "bruno"]), T).day;
    d = sweep(d, T + DEADLINE).day;
    d = apply(checkIn(d, { itemId: "bruno" }, T + DEADLINE + MIN));
    d = apply(callNext(d, { roomId: "e1" }, T + DEADLINE + 2 * MIN));
    d = sweep(d, T + DEADLINE + 3 * MIN).day;
    expect(sweep(d, T + 2 * DEADLINE + 3 * MIN - 1).events).toEqual([]);
    const r = sweep(d, T + 2 * DEADLINE + 3 * MIN);
    expect(kinds(r)).toEqual([
      ["last_call_missed", "ana"],
      ["no_show", "ana"],
      ["left_queue", "ana"],
    ]);
    expect(r.events.find((e) => e.kind === "no_show")).toMatchObject({ reason: "não veio na última chamada" });
    expect(ana(r.day)).toMatchObject({ state: "left_queue", exitReason: "last_call" });
    // O app diz o mesmo já no instante do prazo vencido, antes da varredura, e depois dela.
    expect(callRound(d, "ana", T + 2 * DEADLINE + 3 * MIN)).toBe("missed");
    expect(callRound(r.day, "ana", T + 2 * DEADLINE + 3 * MIN)).toBe("missed");
    expect(sweep(r.day, T + 3 * DEADLINE).events).toEqual([]);
  });

  it("passado o prazo da última chamada, o QR é recusado mesmo antes da varredura", () => {
    let d = sweep(slow(["ana", "bruno"]), T).day;
    d = sweep(d, T + DEADLINE).day;
    d = apply(checkIn(d, { itemId: "bruno" }, T + DEADLINE + MIN));
    d = apply(callNext(d, { roomId: "e1" }, T + DEADLINE + 2 * MIN));
    d = sweep(d, T + DEADLINE + 3 * MIN).day;
    expect(checkIn(d, { itemId: "ana" }, T + 2 * DEADLINE + 3 * MIN - 1).ok).toBe(true);
    expect(checkIn(d, { itemId: "ana" }, T + 2 * DEADLINE + 3 * MIN)).toEqual({
      ok: false,
      error: "forbidden_transition",
    });
    // A recepção também não marca presença; "não confere" continua possível.
    const at = T + 2 * DEADLINE + 3 * MIN;
    expect(verifyAndMark(d, { itemId: "ana", result: "matches" }, at)).toEqual({
      ok: false,
      error: "forbidden_transition",
    });
    expect(verifyAndMark(d, { itemId: "ana", result: "does_not_match", reason: "x" }, at).ok).toBe(true);
  });

  it("a urgência na última chamada segura a pausa marcada até o prazo novo (OC11)", () => {
    let d = withItem(slow(["ana", "bruno"]), "ana", { confirmedUrgency: true, risk: "urgent" });
    d = sweep(d, T).day;
    d = apply(pauseRoom(d, { roomId: "e1", back: null }, T + 20 * MIN));
    d = sweep(d, T + DEADLINE).day;
    const waitFor = d.rooms[0]?.pause?.state === "scheduled" ? d.rooms[0].pause.waitFor : undefined;
    expect(waitFor).toEqual([{ id: "ana", by: T + 2 * DEADLINE }]);
  });

  it("a queda estende o prazo da última chamada, como o do 1º aviso (Q2)", () => {
    let d = sweep(slow(["ana", "bruno"]), T).day;
    d = sweep(d, T + DEADLINE).day;
    d = apply(checkIn(d, { itemId: "bruno" }, T + DEADLINE + MIN));
    d = apply(callNext(d, { roomId: "e1" }, T + DEADLINE + 2 * MIN));
    d = sweep(d, T + DEADLINE + 3 * MIN).day;
    const fall = freeze({ ...d, contingencies: [{ start: T + DEADLINE + 10 * MIN, end: T + DEADLINE + 20 * MIN }] });
    expect(sweep(fall, T + 2 * DEADLINE + 3 * MIN).events).toEqual([]);
    expect(kinds(sweep(fall, T + 2 * DEADLINE + 13 * MIN))[0]).toEqual(["last_call_missed", "ana"]);
  });

  it("urgência confirmada não vai para o fim: a última chamada sai logo depois do 1º prazo", () => {
    let d = withItem(slow(["ana", "bruno"]), "ana", { confirmedUrgency: true, risk: "urgent" });
    d = sweep(d, T).day;
    const r = sweep(d, T + DEADLINE);
    expect(r.events).toContainEqual(
      expect.objectContaining({
        kind: "come_now",
        itemId: "ana",
        data: expect.objectContaining({ at: T + DEADLINE, last: "kept" }),
      }),
    );
    expect(ana(r.day)).toMatchObject({ state: "remote", number: 1 });
    expect(callRound(r.day, "ana", T + DEADLINE)).toBe("last");
    expect(kinds(sweep(r.day, T + 2 * DEADLINE))[0]).toEqual(["last_call_missed", "ana"]);
  });

  it('"Vou sair" não zera a conta da etapa: o próximo aviso já é a última chamada, com o motivo (Q5)', () => {
    let d = sweep(slow(["ana"]), T).day;
    d = sweep(d, T + DEADLINE).day;
    d = apply(checkIn(d, { itemId: "ana" }, T + DEADLINE + MIN));
    d = apply(leaving(d, { itemId: "ana" }, T + DEADLINE + 2 * MIN));
    const r = sweep(d, T + DEADLINE + 3 * MIN);
    expect(r.events).toContainEqual(
      expect.objectContaining({ kind: "come_now", itemId: "ana", data: expect.objectContaining({ last: "left" }) }),
    );
  });

  it('chegar atrasado antes da varredura também gasta a 1ª chamada: depois de "Vou sair", vem a última', () => {
    let d = sweep(slow(["ana"]), T).day;
    // O prazo venceu, mas a varredura ainda não passou: o QR manda para o fim.
    const late = checkIn(d, { itemId: "ana" }, T + DEADLINE + 1);
    expect(late.ok && late.events.find((e) => e.kind === "present")?.data).toMatchObject({ lostTurn: true });
    d = apply(late);
    d = apply(leaving(d, { itemId: "ana" }, T + DEADLINE + 2 * MIN));
    const r = sweep(d, T + DEADLINE + 3 * MIN);
    expect(r.events).toContainEqual(
      expect.objectContaining({ kind: "come_now", itemId: "ana", data: expect.objectContaining({ last: "left" }) }),
    );
  });

  it("as duas chances valem por etapa: perder o prazo na triagem não faz da consulta a última (Q4)", () => {
    let d = slow(["ana", "bruno"], { path: triagePath({ triage: 30, care: 30 }), rooms: [] });
    d = freeze({ ...d, items: d.items.map((i) => ({ ...i, queueId: "triage" })) });
    d = freeze({ ...d, rooms: [{ id: "t1", queueId: "triage", open: true, calledItemId: null }] });
    d = sweep(d, T).day;
    d = sweep(d, T + DEADLINE).day;
    // A Ana chega, é triada e passa à consulta, em casa de novo depois de "Vou sair".
    d = freeze({
      ...d,
      items: d.items.map((i) => (i.id === "ana" ? { ...i, queueId: "care", leftAt: T + DEADLINE } : i)),
    });
    d = freeze({ ...d, rooms: [...d.rooms, { id: "e1", queueId: "care", open: true, calledItemId: null }] });
    const r = sweep(d, T + DEADLINE + MIN);
    const notice = r.events.find((e) => e.kind === "come_now" && e.itemId === "ana");
    expect(notice?.data?.last).toBeUndefined();
  });

  it("em modo manual nada sai, nem a saída da fila", () => {
    let d = sweep(slow(["ana", "bruno"]), T).day;
    d = sweep(d, T + DEADLINE).day;
    expect(sweep(d, T + 3 * DEADLINE, MANUAL)).toEqual({ day: d, events: [] });
  });
});
