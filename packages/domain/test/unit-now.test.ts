import { describe, expect, it } from "vitest";
import type { SessionDay } from "../src/queue.ts";
import { unitNow } from "../src/unit-now.ts";
import { dayWith, queueItem } from "./fixtures.ts";

const MIN = 60_000;
const NOW = Date.parse("2026-12-14T10:00:00-03:00");

describe("unitNow (IND-06)", () => {
  const open: SessionDay = {
    ...dayWith([]),
    items: [
      queueItem("a", 1, { state: "present", presentSince: NOW - 40 * MIN }),
      queueItem("b", 2, { state: "present", presentSince: NOW - 10 * MIN }),
      queueItem("c", 3, { state: "remote" }),
      queueItem("d", 4, { state: "called" }),
    ],
    calls: [
      { itemId: "d", queueId: "care", roomId: "e1", at: NOW - 5 * MIN },
      { itemId: "x", queueId: "care", roomId: "e1", at: NOW - 30 * MIN, recalls: [NOW - 25 * MIN] },
    ],
    rooms: [
      { id: "e1", queueId: "care", open: true, calledItemId: "d" },
      {
        id: "e2",
        queueId: "care",
        open: true,
        calledItemId: null,
        pause: { state: "paused", since: NOW - MIN, until: null },
      },
      { id: "e3", queueId: "care", open: false, calledItemId: null },
    ],
  };
  const closed: SessionDay = {
    ...dayWith(["z"]),
    state: "closed",
    calls: [{ itemId: "z", queueId: "care", roomId: "e9", at: NOW - 120 * MIN }],
  };

  it("quem espera na unidade agora, a mais antiga e a média; salas chamando das abertas; chamados hoje", () => {
    expect(unitNow([open, closed], NOW)).toEqual({
      waiting: 2,
      oldestMin: 40,
      averageMin: 25,
      roomsCalling: 1,
      roomsOpen: 2,
      calledToday: 3,
    });
  });

  it("sem sessão aberta, ninguém esperando e nenhuma sala", () => {
    expect(unitNow([closed], NOW)).toEqual({
      waiting: 0,
      oldestMin: null,
      averageMin: null,
      roomsCalling: 0,
      roomsOpen: 0,
      calledToday: 1,
    });
  });
});

describe("unitNow: a mesma sala em duas sessões abertas (review)", () => {
  it("conta a sala uma vez", () => {
    const room = { id: "sala-1", queueId: "care", open: true, calledItemId: null };
    const a: SessionDay = { ...dayWith([]), rooms: [room] };
    const b: SessionDay = { ...dayWith([], { sessionId: "s2" }), rooms: [room] };
    expect(unitNow([a, b], NOW)).toMatchObject({ roomsCalling: 1, roomsOpen: 1 });
  });
});
