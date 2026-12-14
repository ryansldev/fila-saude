import { describe, expect, it } from "vitest";
import { unitDayMetrics } from "../src/day-metrics.ts";
import type { Call, QueueItem, SessionDay } from "../src/queue.ts";
import { dayWith, queueItem, triagePath } from "./fixtures.ts";

const T = Date.UTC(2026, 11, 13, 11, 0);
const MIN = 60_000;
const NONE = new Set<string>();

/** Item com as chegadas dadas (fila, minuto depois de T). */
const person = (id: string, arrivals: [string, number][], partial: Partial<QueueItem> = {}): QueueItem =>
  queueItem(id, 1, {
    state: "done_in_queue",
    arrivals: arrivals.map(([queueId, m]) => ({ queueId, at: T + m * MIN })),
    ...partial,
  });
const called = (itemId: string, queueId: string, m: number, partial: Partial<Call> = {}): Call => ({
  itemId,
  queueId,
  roomId: "e1",
  at: T + m * MIN,
  ...partial,
});
const day = (items: QueueItem[], calls: Call[], partial: Partial<SessionDay> = {}): SessionDay => ({
  ...dayWith([], { state: "closed", path: triagePath() }),
  items,
  calls,
  ...partial,
});

describe("unitDayMetrics: espera dentro da unidade", () => {
  it("acolhimento → consultório: a espera de cada fila conta pela chegada nela; a da pessoa é a soma", () => {
    const ana = person("ana", [
      ["triage", 0],
      ["care", 15],
    ]);
    const m = unitDayMetrics([day([ana], [called("ana", "triage", 10), called("ana", "care", 35)])], NONE, T);
    expect(m.wait.averageMin).toBe(30);
    expect(m.wait.longest).toEqual({ queueId: "care", min: 20 });
    expect(m.byQueue).toEqual([
      { queueId: "care", averageMin: 20, longestMin: 20 },
      { queueId: "triage", averageMin: 10, longestMin: 10 },
    ]);
  });

  it("a média é por pessoa", () => {
    const ana = person("ana", [["triage", 0]], { queueId: "triage" });
    const bia = person("bia", [["triage", 0]], { queueId: "triage" });
    const d = day([ana, bia], [called("ana", "triage", 10), called("bia", "triage", 30)]);
    expect(unitDayMetrics([d], NONE, T).wait.averageMin).toBe(20);
  });

  it("chamado ainda em casa (sem chegada antes da chamada): fora da média, contado à parte", () => {
    const ana = person("ana", [["triage", 0]]);
    const bia = person("bia", [["triage", 20]]);
    const d = day([ana, bia], [called("ana", "triage", 10), called("bia", "triage", 5)]);
    const m = unitDayMetrics([d], NONE, T);
    expect(m.wait.averageMin).toBe(10);
    expect(m.wait.calledFromHome).toBe(1);
  });

  it("pulou e voltou: da última chegada até a chamada que encerrou", () => {
    const ana = person("ana", [
      ["triage", 0],
      ["triage", 12],
    ]);
    const d = day([ana], [called("ana", "triage", 10, { noShow: true }), called("ana", "triage", 20)]);
    expect(unitDayMetrics([d], NONE, T).wait.averageMin).toBe(8);
  });

  it("rechamar não é chamada nova", () => {
    const ana = person("ana", [["triage", 0]]);
    const d = day([ana], [called("ana", "triage", 10, { recalls: [T + 14 * MIN] })]);
    expect(unitDayMetrics([d], NONE, T).wait.averageMin).toBe(10);
  });

  it("quem nunca foi chamado não entra na média; sem medida, a média é nula (não zero)", () => {
    const ana = person("ana", [["triage", 0]], { state: "left_queue", exitReason: "cancelled" });
    const m = unitDayMetrics([day([ana], [])], NONE, T);
    expect(m.wait).toEqual({ averageMin: null, longest: null, calledFromHome: 0 });
    expect(m.byQueue.map((q) => q.averageMin)).toEqual([null, null]);
  });

  it("dia gravado antes das chegadas: sem medida, e ninguém conta como chamado em casa", () => {
    const ana = queueItem("ana", 1, { state: "done_in_queue" });
    const m = unitDayMetrics([day([ana], [called("ana", "care", 10)])], NONE, T);
    expect(m.wait).toEqual({ averageMin: null, longest: null, calledFromHome: 0 });
  });
});

describe("unitDayMetrics: quem entrou e como saiu", () => {
  it("cada pessoa cai num só desfecho, e a soma fecha com quem entrou", () => {
    const items = [
      person("a", [], { state: "done_in_queue" }),
      person("b", [], { state: "done_in_queue", skips: 2 }),
      person("c", [], { state: "left_queue", exitReason: "no_show" }),
      person("d", [], { state: "left_queue", exitReason: "skips" }),
      person("e", [], { state: "left_queue", exitReason: "cancelled" }),
      person("f", [], { state: "reassigned" }),
      person("g", [], { state: "left_queue", exitReason: "not_verified" }),
      person("h", [], { state: "present" }),
      person("i", [], { state: "remote" }),
    ];
    const m = unitDayMetrics([day(items, [], { state: "open" })], new Set(["ent-a", "ent-b", "ent-c"]), T);
    expect(m.people).toEqual({
      entered: 9,
      attended: 2,
      noShows: 2,
      cancelled: 1,
      reassigned: 1,
      otherExits: 1,
      inQueue: 2,
      viaApp: 3,
    });
  });

  it("soma as sessões do dia da unidade", () => {
    const m = unitDayMetrics(
      [day([person("a", [])], [], { sessionId: "s1" }), day([person("b", [])], [], { sessionId: "s2" })],
      NONE,
      T,
    );
    expect(m.people.attended).toBe(2);
  });

  it("dia vazio: zeros e `empty`", () => {
    const m = unitDayMetrics([], NONE, T);
    expect(m.empty).toBe(true);
    expect(m.open).toBe(false);
    expect(m.people.entered).toBe(0);
    expect(m.byQueue).toEqual([]);
  });
});

describe("unitDayMetrics: dia aberto", () => {
  it("quem espera agora e há quanto tempo está a mais antiga", () => {
    const items = [
      person("a", [["triage", 0]], { state: "present", presentSince: T }),
      person("b", [["triage", 30]], { state: "present", presentSince: T + 30 * MIN }),
      person("c", [], { state: "remote" }),
    ];
    const m = unitDayMetrics([day(items, [], { state: "open" })], NONE, T + 40 * MIN);
    expect(m.open).toBe(true);
    expect(m.waitingNow).toEqual({ count: 2, oldestMin: 40 });
  });

  it("dia encerrado não tem quem espere agora", () => {
    expect(unitDayMetrics([day([person("a", [])], [])], NONE, T).waitingNow).toEqual({ count: 0, oldestMin: null });
  });
});
