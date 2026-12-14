import { describe, expect, it } from "vitest";
import { periodOperations } from "../src/period-operations.ts";
import type { SessionDay } from "../src/queue.ts";
import { dayWith, queueItem } from "./fixtures.ts";

const TZ = "America/Fortaleza"; // UTC-3
const at = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00-03:00`);
const D1 = "2026-12-07";
const D2 = "2026-12-08";

describe("periodOperations (IND-11, IND-12, IND-13)", () => {
  const d1: SessionDay = {
    ...dayWith([], { state: "closed" }),
    items: [
      queueItem("a", 1, { state: "done_in_queue", skips: 1, arrivals: [{ queueId: "care", at: at(D1, "07:10") }] }),
      queueItem("b", 2, { state: "done_in_queue", arrivals: [{ queueId: "care", at: at(D1, "07:40") }] }),
      queueItem("c", 3, {
        state: "left_queue",
        exitReason: "no_show",
        arrivals: [{ queueId: "care", at: at(D1, "08:30") }],
      }),
    ],
    calls: [
      { itemId: "a", queueId: "care", roomId: "e1", at: at(D1, "07:20"), recalls: [at(D1, "07:22")] },
      { itemId: "b", queueId: "care", roomId: "e2", at: at(D1, "07:50") },
      { itemId: "c", queueId: "care", roomId: "e1", at: at(D1, "08:40"), noShow: true },
    ],
    comeNow: [
      { itemId: "a", queueId: "care", at: at(D1, "07:00") },
      { itemId: "c", queueId: "care", at: at(D1, "08:00"), turnLostAt: at(D1, "08:25") },
    ],
    contingencies: [{ start: at(D1, "09:00"), end: at(D1, "09:15") }],
    outages: [{ start: at(D1, "10:00"), end: at(D1, "10:20") }],
    breaks: [{ start: at(D1, "12:00"), end: at(D1, "13:00") }],
  };
  const d2: SessionDay = {
    ...dayWith([], { sessionId: "s2", state: "closed" }),
    items: [queueItem("d", 1, { state: "done_in_queue", arrivals: [{ queueId: "care", at: at(D2, "07:05") }] })],
    calls: [{ itemId: "d", queueId: "care", roomId: "e1", at: at(D2, "07:30") }],
  };
  const o = periodOperations({
    from: D1,
    to: D2,
    timeZone: TZ,
    days: [
      { date: D1, day: d1, slots: 10, taken: 3 },
      { date: D2, day: d2, slots: 5, taken: 1 },
      { date: "2026-12-01", day: d2, slots: 99, taken: 99 }, // fora do período
    ],
  });

  it("chegadas e salas chamando por hora, na média por dia com sessão", () => {
    expect(o.team.hours).toEqual([7, 8]);
    // 7h: chegaram a, b (dia 1) e d (dia 2) = 3 em 2 dias; salas e1 e e2 (dia 1) e e1 (dia 2) = 3 em 2 dias.
    expect(o.team.arrivals).toEqual([1.5, 0.5]);
    expect(o.team.rooms).toEqual([1.5, 0.5]);
    expect(o.team.breakMin).toBe(60);
  });

  it("o sistema: venha agora a tempo, perdeu a vez, rechamadas, pulos e minutos em modo manual", () => {
    expect(o.system).toEqual({ comeNow: 2, comeNowInTime: 1, turnLost: 1, recalls: 1, skips: 1, manualMin: 35 });
  });

  it("vagas: oferecidas e ocupadas nas sessões do período", () => {
    expect(o.slots).toEqual({ offered: 15, taken: 4 });
  });
});
