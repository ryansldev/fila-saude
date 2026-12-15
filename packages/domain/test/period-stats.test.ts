import { describe, expect, it } from "vitest";
import { tally } from "../src/day-metrics.ts";
import { periodBucket, periodDays, periodStats, previousPeriod } from "../src/period-stats.ts";
import type { QueueItem, SessionDay } from "../src/queue.ts";
import { dayWith, queueItem, triagePath } from "./fixtures.ts";

const TZ = "America/Fortaleza"; // UTC-3, sem horário de verão
const MIN = 60_000;
const NONE = new Set<string>();
const NO_TIMES = new Map<string, number>();
/** O instante da hora local `hh:mm` na data `AAAA-MM-DD` (UTC-3). */
const at = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00-03:00`);

/** Chegou à fila de atendimento em `arrived` e foi chamada `waitMin` depois; ou o desfecho dado, sem chamada. */
function attended(id: string, arrived: number, waitMin: number): { item: QueueItem; call: SessionDay["calls"][0] } {
  return {
    item: queueItem(id, 1, { state: "done_in_queue", arrivals: [{ queueId: "care", at: arrived }] }),
    call: { itemId: id, queueId: "care", roomId: "e1", at: arrived + waitMin * MIN },
  };
}
const left = (id: string, arrived: number, exitReason: QueueItem["exitReason"]): QueueItem =>
  queueItem(id, 1, { state: "left_queue", exitReason, arrivals: [{ queueId: "care", at: arrived }] });

function day(sessionId: string, people: ReturnType<typeof attended>[], others: QueueItem[] = []): SessionDay {
  return {
    ...dayWith([], { sessionId, state: "closed", path: triagePath() }),
    items: [...people.map((p) => p.item), ...others],
    calls: people.map((p) => p.call),
  };
}

describe("periodDays, periodBucket e previousPeriod", () => {
  it("conta as datas das duas pontas", () => {
    expect(periodDays("2026-12-14", "2026-12-14")).toBe(1);
    expect(periodDays("2026-11-01", "2026-11-30")).toBe(30);
    expect(periodDays("2026-01-01", "2026-12-31")).toBe(365);
  });

  it("agrupa por hora num dia, por dia até 31, por semana até 120 e por mês acima", () => {
    expect(periodBucket("2026-12-14", "2026-12-14")).toBe("hour");
    expect(periodBucket("2026-12-08", "2026-12-14")).toBe("day");
    expect(periodBucket("2026-12-01", "2026-12-31")).toBe("day");
    expect(periodBucket("2026-11-30", "2026-12-31")).toBe("week");
    expect(periodBucket("2026-09-01", "2026-12-29")).toBe("week");
    expect(periodBucket("2026-09-01", "2026-12-30")).toBe("month");
  });

  it("um dia só compara com o mesmo dia da semana anterior (segunda com segunda)", () => {
    expect(previousPeriod("2026-12-14", "2026-12-14")).toEqual({ from: "2026-12-07", to: "2026-12-07" });
  });

  it("os outros comparam com os mesmos tantos dias logo antes", () => {
    expect(previousPeriod("2026-12-08", "2026-12-14")).toEqual({ from: "2026-12-01", to: "2026-12-07" });
    expect(previousPeriod("2026-03-01", "2026-03-31")).toEqual({ from: "2026-01-29", to: "2026-02-28" });
  });
});

describe("periodStats", () => {
  const d1 = "2026-12-08";
  const d3 = "2026-12-10";

  it("soma os dias do período e abre a série por dia, com os dias vazios sem medida", () => {
    const s = periodStats({
      from: d1,
      to: d3,
      timeZone: TZ,
      days: [
        {
          date: d1,
          day: day("a", [attended("ana", at(d1, "08:00"), 10)], [left("bia", at(d1, "08:05"), "cancelled")]),
        },
        {
          date: d3,
          day: day("b", [attended("caio", at(d3, "09:00"), 30)], [left("davi", at(d3, "09:10"), "no_show")]),
        },
      ],
      previousDays: [],
      viaApp: new Set(["ent-ana"]),
      enteredAt: NO_TIMES,
    });
    expect(s.bucket).toBe("day");
    expect(s.current.people).toMatchObject({ entered: 4, attended: 2, cancelled: 1, noShows: 1, viaApp: 1 });
    expect(s.current.wait.averageMin).toBe(20);
    expect(s.series.map((b) => [b.key, b.people.entered, b.wait.averageMin])).toEqual([
      ["2026-12-08", 2, 10],
      ["2026-12-09", 0, null],
      ["2026-12-10", 2, 30],
    ]);
  });

  it("o período anterior é somado à parte, para a variação", () => {
    const s = periodStats({
      from: d3,
      to: d3,
      timeZone: TZ,
      days: [],
      previousDays: [{ date: "2026-12-03", day: day("p", [attended("ana", at("2026-12-03", "08:00"), 12)]) }],
      viaApp: NONE,
      enteredAt: NO_TIMES,
    });
    expect(s.current.people.entered).toBe(0);
    expect(s.current.wait.averageMin).toBeNull();
    expect(s.previous.people.entered).toBe(1);
    expect(s.previous.wait.averageMin).toBe(12);
  });

  it("num dia só, cada pessoa entra na hora local em que se inscreveu; as 24 horas aparecem", () => {
    const s = periodStats({
      from: d1,
      to: d1,
      timeZone: TZ,
      days: [
        {
          date: d1,
          day: day(
            "a",
            [attended("ana", at(d1, "07:10"), 5), attended("bia", at(d1, "07:50"), 15)],
            [left("caio", at(d1, "13:00"), "cancelled")],
          ),
        },
      ],
      previousDays: [],
      viaApp: NONE,
      enteredAt: new Map([
        ["ent-ana", at(d1, "07:10")],
        ["ent-bia", at(d1, "07:50")],
        ["ent-caio", at(d1, "13:00")],
      ]),
    });
    expect(s.bucket).toBe("hour");
    expect(s.series).toHaveLength(24);
    const hour = (key: string) => s.series.find((b) => b.key === key);
    expect(hour("07")).toMatchObject({ people: { entered: 2, attended: 2 }, wait: { averageMin: 10 } });
    expect(hour("13")?.people).toMatchObject({ entered: 1, cancelled: 1 });
    expect(hour("10")?.people.entered).toBe(0);
  });

  it("quem se inscreveu de casa e chegou depois conta na hora da inscrição, não da chegada", () => {
    const s = periodStats({
      from: d1,
      to: d1,
      timeZone: TZ,
      days: [{ date: d1, day: day("a", [attended("eva", at(d1, "08:10"), 5)]) }],
      previousDays: [],
      viaApp: NONE,
      enteredAt: new Map([["ent-eva", at(d1, "06:30")]]),
    });
    expect(s.series.find((b) => b.key === "06")?.people.entered).toBe(1);
    expect(s.series.find((b) => b.key === "08")?.people.entered).toBe(0);
  });

  it("quem se inscreveu na véspera, ou sem hora conhecida, conta só no total, fora das horas", () => {
    const s = periodStats({
      from: d1,
      to: d1,
      timeZone: TZ,
      days: [{ date: d1, day: day("a", [attended("eva", at(d1, "08:00"), 5), attended("ivo", at(d1, "09:00"), 5)]) }],
      previousDays: [],
      viaApp: NONE,
      enteredAt: new Map([["ent-eva", at("2026-12-07", "21:00")]]),
    });
    expect(s.current.people.entered).toBe(2);
    expect(s.series.reduce((n, b) => n + b.people.entered, 0)).toBe(0);
  });

  it("dia fora do período não entra nem no total nem na série", () => {
    const s = periodStats({
      from: d1,
      to: d3,
      timeZone: TZ,
      days: [
        { date: d1, day: day("a", [attended("ana", at(d1, "08:00"), 10)]) },
        { date: "2026-12-11", day: day("b", [attended("bia", at("2026-12-11", "08:00"), 10)]) },
      ],
      previousDays: [],
      viaApp: NONE,
      enteredAt: NO_TIMES,
    });
    expect(s.current.people.entered).toBe(1);
    expect(s.series.reduce((n, b) => n + b.people.entered, 0)).toBe(1);
  });

  it("por semana, a chave é a segunda-feira; a primeira semana começa antes do período", () => {
    const s = periodStats({
      from: "2026-11-01",
      to: "2026-12-14",
      timeZone: TZ,
      days: [
        { date: "2026-11-01", day: day("a", [attended("ana", at("2026-11-01", "08:00"), 10)]) },
        { date: "2026-12-14", day: day("b", [attended("bia", at("2026-12-14", "08:00"), 10)]) },
      ],
      previousDays: [],
      viaApp: NONE,
      enteredAt: NO_TIMES,
    });
    expect(s.bucket).toBe("week");
    expect(s.series[0]).toMatchObject({ key: "2026-10-26", people: { entered: 1 } });
    expect(s.series.at(-1)).toMatchObject({ key: "2026-12-14", people: { entered: 1 } });
    expect(s.series).toHaveLength(8);
  });

  it("por mês, a chave é AAAA-MM", () => {
    const s = periodStats({
      from: "2026-01-01",
      to: "2026-12-31",
      timeZone: TZ,
      days: [{ date: "2026-03-15", day: day("a", [attended("ana", at("2026-03-15", "08:00"), 10)]) }],
      previousDays: [],
      viaApp: NONE,
      enteredAt: NO_TIMES,
    });
    expect(s.bucket).toBe("month");
    expect(s.series.map((b) => b.key)).toHaveLength(12);
    expect(s.series[2]).toMatchObject({ key: "2026-03", people: { entered: 1 } });
  });

  it("dia gravado antes das chegadas conta as pessoas, mas a espera fica sem medida", () => {
    const old = queueItem("ana", 1, { state: "done_in_queue" });
    const s = periodStats({
      from: d1,
      to: d1,
      timeZone: TZ,
      days: [{ date: d1, day: { ...day("a", []), items: [old] } }],
      previousDays: [],
      viaApp: NONE,
      enteredAt: NO_TIMES,
    });
    expect(s.current.people.attended).toBe(1);
    expect(s.current.wait.averageMin).toBeNull();
  });

  it("as pessoas e a espera do dia batem com a regra única (tally)", () => {
    const days = [
      day("a", [attended("ana", at(d1, "08:00"), 10), attended("bia", at(d1, "08:00"), 25)]),
      day("b", [], [left("caio", at(d1, "09:00"), "skips")]),
    ];
    const s = periodStats({
      from: d1,
      to: d1,
      timeZone: TZ,
      days: days.map((x) => ({ date: d1, day: x })),
      previousDays: [],
      viaApp: NONE,
      enteredAt: NO_TIMES,
    });
    const t = tally();
    for (const d of days) for (const x of d.items) t.add(d, x, NONE);
    expect(s.current).toEqual(t.result());
    expect(s.current.people).toMatchObject({ entered: 3, attended: 2, noShows: 1 });
    expect(s.current.wait.averageMin).toBe(18);
  });
});
