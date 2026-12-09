import { describe, expect, it } from "vitest";
import { enterRoom, occupancyOf, TAKE_OVER_IDLE_MIN, TAKE_OVERS_PER_HOUR } from "../src/occupancy.ts";

const MIN = 60_000;
const NOW = Date.UTC(2026, 11, 7, 12);
const base = {
  occupant: { userId: "marta", lastActionAt: NOW - 40 * MIN, since: NOW - 3 * 60 * MIN },
  me: "bia",
  calledSince: null,
  pausedUntil: null,
  paused: false,
  takeOversLastHour: 0,
  now: NOW,
};

describe("quem está na sala (AD-086)", () => {
  it("as travas: 30 min parada e 3 por hora", () => {
    expect(TAKE_OVER_IDLE_MIN).toBe(30);
    expect(TAKE_OVERS_PER_HOUR).toBe(3);
  });

  it("livre e minha entram direto", () => {
    expect(occupancyOf({ ...base, occupant: null })).toEqual({ kind: "free" });
    expect(occupancyOf({ ...base, me: "marta" })).toEqual({ kind: "mine" });
  });

  it("com alguém chamado, em pausa ou com ação há menos de 30 min: não dá para assumir", () => {
    expect(occupancyOf({ ...base, calledSince: NOW - 40 * MIN })).toEqual({ kind: "serving", sinceMin: 40 });
    expect(occupancyOf({ ...base, paused: true, pausedUntil: NOW + 30 * MIN })).toEqual({
      kind: "paused",
      until: NOW + 30 * MIN,
    });
    expect(occupancyOf({ ...base, occupant: { ...base.occupant, lastActionAt: NOW - 18 * MIN } })).toEqual({
      kind: "in_use",
      idleMin: 18,
    });
  });

  it("livre e parada há 30 min ou mais: dá para assumir, até 3 por hora", () => {
    expect(occupancyOf(base)).toEqual({ kind: "idle", idleMin: 40, canTakeOver: true });
    expect(occupancyOf({ ...base, occupant: { ...base.occupant, lastActionAt: NOW - 30 * MIN } })).toMatchObject({
      kind: "idle",
      canTakeOver: true,
    });
    expect(occupancyOf({ ...base, takeOversLastHour: 3 })).toEqual({ kind: "idle", idleMin: 40, canTakeOver: false });
  });

  it("entrar: livre ocupa; minha segue; parada assume só se pedir; o resto recusa com o motivo", () => {
    expect(enterRoom({ ...base, occupant: null }, false)).toEqual({ ok: true, state: "entered" });
    expect(enterRoom({ ...base, me: "marta" }, false)).toEqual({ ok: true, state: "stayed" });
    expect(enterRoom(base, false)).toEqual({ ok: false, error: "room_occupied", reason: "idle" });
    expect(enterRoom(base, true)).toEqual({ ok: true, state: "took_over" });
    expect(enterRoom({ ...base, takeOversLastHour: 3 }, true)).toEqual({ ok: false, error: "take_over_limit" });
    expect(enterRoom({ ...base, calledSince: NOW - MIN }, true)).toEqual({
      ok: false,
      error: "room_occupied",
      reason: "serving",
    });
    expect(enterRoom({ ...base, paused: true }, true)).toEqual({ ok: false, error: "room_occupied", reason: "paused" });
    expect(enterRoom({ ...base, occupant: { ...base.occupant, lastActionAt: NOW - MIN } }, true)).toEqual({
      ok: false,
      error: "room_occupied",
      reason: "in_use",
    });
  });
});
