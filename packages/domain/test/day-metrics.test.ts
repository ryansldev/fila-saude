import { describe, expect, it } from "vitest";
import { tally } from "../src/day-metrics.ts";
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

/** Soma os dias com o acumulador dos Indicadores. */
function sum(days: SessionDay[], viaApp: ReadonlySet<string> = NONE) {
  const t = tally();
  for (const d of days) for (const x of d.items) t.add(d, x, viaApp);
  return t.result();
}

describe("tally: espera dentro da unidade", () => {
  it("acolhimento → consultório: a espera de cada fila conta pela chegada nela; a da pessoa é a soma", () => {
    const ana = person("ana", [
      ["triage", 0],
      ["care", 15],
    ]);
    const d = day([ana], [called("ana", "triage", 10), called("ana", "care", 35)]);
    const waits = tally().add(d, ana, NONE);
    expect(new Map([...(waits ?? [])].map(([q, ms]) => [q, (ms ?? 0) / MIN]))).toEqual(
      new Map([
        ["triage", 10],
        ["care", 20],
      ]),
    );
    expect(sum([d]).wait.averageMin).toBe(30);
  });

  it("a média é por pessoa", () => {
    const ana = person("ana", [["triage", 0]], { queueId: "triage" });
    const bia = person("bia", [["triage", 0]], { queueId: "triage" });
    const d = day([ana, bia], [called("ana", "triage", 10), called("bia", "triage", 30)]);
    expect(sum([d]).wait.averageMin).toBe(20);
  });

  it("chamado ainda em casa (sem chegada antes da chamada): fora da média, contado à parte", () => {
    const ana = person("ana", [["triage", 0]]);
    const bia = person("bia", [["triage", 20]]);
    const d = day([ana, bia], [called("ana", "triage", 10), called("bia", "triage", 5)]);
    expect(sum([d]).wait).toEqual({ averageMin: 10, calledFromHome: 1 });
  });

  it("pulou e voltou: da última chegada até a chamada que encerrou", () => {
    const ana = person("ana", [
      ["triage", 0],
      ["triage", 12],
    ]);
    const d = day([ana], [called("ana", "triage", 10, { noShow: true }), called("ana", "triage", 20)]);
    expect(sum([d]).wait.averageMin).toBe(8);
  });

  it("rechamar não é chamada nova", () => {
    const ana = person("ana", [["triage", 0]]);
    const d = day([ana], [called("ana", "triage", 10, { recalls: [T + 14 * MIN] })]);
    expect(sum([d]).wait.averageMin).toBe(10);
  });

  it("quem nunca foi chamado não entra na média; sem medida, a média é nula (não zero)", () => {
    const ana = person("ana", [["triage", 0]], { state: "left_queue", exitReason: "cancelled" });
    expect(sum([day([ana], [])]).wait).toEqual({ averageMin: null, calledFromHome: 0 });
  });

  it("dia gravado antes das chegadas: sem medida, e ninguém conta como chamado em casa", () => {
    const ana = queueItem("ana", 1, { state: "done_in_queue" });
    expect(sum([day([ana], [called("ana", "care", 10)])]).wait).toEqual({ averageMin: null, calledFromHome: 0 });
  });
});

describe("tally: quem entrou e como saiu", () => {
  it("cada pessoa cai num só desfecho, e a soma fecha com quem entrou", () => {
    const items = [
      person("a", [], { state: "done_in_queue" }),
      person("b", [], { state: "done_in_queue", skips: 2 }),
      person("c", [], { state: "left_queue", exitReason: "no_show" }),
      person("d", [], { state: "left_queue", exitReason: "skips" }),
      // AD-100: não veio na última chamada também é falta.
      person("j", [], { state: "left_queue", exitReason: "last_call" }),
      person("e", [], { state: "left_queue", exitReason: "cancelled" }),
      person("f", [], { state: "reassigned" }),
      person("g", [], { state: "left_queue", exitReason: "not_verified" }),
      person("h", [], { state: "present" }),
      person("i", [], { state: "remote" }),
    ];
    expect(sum([day(items, [], { state: "open" })], new Set(["ent-a", "ent-b", "ent-c"])).people).toEqual({
      entered: 10,
      attended: 2,
      noShows: 3,
      cancelled: 1,
      reassigned: 1,
      otherExits: 1,
      inQueue: 2,
      viaApp: 3,
    });
  });

  it("soma as sessões do dia da unidade", () => {
    const m = sum([day([person("a", [])], [], { sessionId: "s1" }), day([person("b", [])], [], { sessionId: "s2" })]);
    expect(m.people.attended).toBe(2);
  });

  it("sem dias: zeros e espera sem medida", () => {
    const m = sum([]);
    expect(m.people.entered).toBe(0);
    expect(m.wait).toEqual({ averageMin: null, calledFromHome: 0 });
  });
});
