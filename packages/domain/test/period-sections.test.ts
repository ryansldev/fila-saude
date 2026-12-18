import { describe, expect, it } from "vitest";
import { periodSections } from "../src/period-sections.ts";
import type { QueueItem, SessionDay } from "../src/queue.ts";
import { dayWith, queueItem } from "./fixtures.ts";

const TZ = "America/Fortaleza"; // UTC-3, sem horário de verão
const MIN = 60_000;
const at = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00-03:00`);

/** Atendida: chegou em `arrived` e foi chamada `waitMin` depois. */
function attended(id: string, arrived: number, waitMin: number, partial: Partial<QueueItem> = {}) {
  return {
    item: queueItem(id, 1, { state: "done_in_queue", arrivals: [{ queueId: "care", at: arrived }], ...partial }),
    call: { itemId: id, queueId: "care", roomId: "e1", at: arrived + waitMin * MIN },
  };
}

function day(queue: string, people: ReturnType<typeof attended>[], others: QueueItem[] = []): SessionDay {
  return {
    ...dayWith([], { sessionId: `s-${queue}`, sessionQueueId: queue, state: "closed" }),
    items: [...people.map((p) => p.item), ...others],
    calls: people.map((p) => p.call),
  };
}

describe("periodSections (IND-07 a IND-10)", () => {
  // Segunda 2026-12-07 e segunda 2026-12-14; terça 2026-12-08.
  const a = attended("a", at("2026-12-07", "07:30"), 10, { risk: "urgent", confirmedUrgency: true });
  const b = attended("b", at("2026-12-07", "07:40"), 20, {
    priority: { groups: ["elderly"], verified: true, verifiedAt: 0 },
  });
  const c = attended("c", at("2026-12-14", "07:10"), 30, { referredOutside: { kind: "hospital", place: "Trauma" } });
  const d = attended("d", at("2026-12-08", "09:00"), 5, { referredOutside: { kind: "samu", place: null } });
  const gone = queueItem("e", 1, { state: "left_queue", exitReason: "cancelled" });
  const days = [
    { date: "2026-12-07", day: day("medica", [a, b]) },
    { date: "2026-12-14", day: day("medica", [c]) },
    { date: "2026-12-08", day: day("odonto", [d], [gone]) },
  ];
  const enteredAt = new Map([
    ["ent-a", at("2026-12-07", "07:05")],
    ["ent-b", at("2026-12-06", "20:00")], // na véspera
    ["ent-c", at("2026-12-10", "08:00")], // 4 dias antes
    ["ent-d", at("2026-12-08", "09:00")],
    ["ent-e", at("2026-12-06", "10:00")], // 2 dias antes
  ]);
  const people = new Map([
    ["ent-a", { personId: "p1", birthDate: "1950-01-01" }],
    ["ent-b", { personId: "p2", birthDate: "2015-06-01" }],
    ["ent-c", { personId: "p1", birthDate: "1950-01-01" }],
    ["ent-d", { personId: "p3", birthDate: "1990-03-03" }],
  ]);
  const s = periodSections({ from: "2026-12-07", to: "2026-12-14", timeZone: TZ, days, enteredAt, people });

  it("chegadas à unidade por dia da semana e hora, na média por dia daquele dia da semana; o pico em destaque", () => {
    // Segundas no período: 2 (dias 7 e 14). Às 7h da segunda chegaram a, b e c: 1,5 por segunda.
    const cell = (weekday: number, hour: number) =>
      s.demand?.cells.find((x) => x.weekday === weekday && x.hour === hour)?.perDay ?? 0;
    expect(cell(1, 7)).toBe(1.5);
    expect(cell(2, 9)).toBe(1);
    expect(s.demand?.peak).toEqual({ weekday: 1, hour: 7, perDay: 1.5 });
    expect(s.demand?.hours).toEqual([7, 8, 9]);
  });

  it("procura por serviço (a fila de entrada), da mais procurada; espera média de quem foi chamado", () => {
    expect(s.services).toEqual([
      { queueId: "medica", entered: 3, attended: 3, waitMin: 20 },
      { queueId: "odonto", entered: 2, attended: 1, waitMin: 5 },
    ]);
  });

  it("quem atendemos: risco, prioridade legal, urgência confirmada, idade e quem voltou", () => {
    expect(s.who.risk).toMatchObject({ routine: 4, urgent: 1 });
    expect(s.who).toMatchObject({ legalPriority: 1, urgencyConfirmed: 1, returning: 1, withPerson: 4 });
    // Idade na data do dia: p1 (76 anos) duas vezes, p2 (11), p3 (36).
    expect(s.who.ages).toEqual({ "0–11": 1, "12–17": 0, "18–39": 1, "40–59": 0, "60+": 2 });
  });

  it("RN-CHAM-04: os encaminhados para fora da unidade, por tipo", () => {
    expect(s.referredOutside).toEqual({ upa: 0, hospital: 1, maternity: 0, caps: 0, other: 0, samu: 1 });
  });

  it("com quanto tempo se inscreveram antes do dia", () => {
    expect(s.advance).toEqual({ sameDay: 2, oneDay: 1, twoToThree: 1, fourOrMore: 1 });
  });

  it("um dia só: a procura é a linha daquele dia da semana, com o total de cada hora", () => {
    const one = periodSections({
      from: "2026-12-08",
      to: "2026-12-08",
      timeZone: TZ,
      days,
      enteredAt,
      people,
    });
    expect(one.demand?.cells).toEqual([{ weekday: 2, hour: 9, perDay: 1 }]);
    expect(one.services).toEqual([{ queueId: "odonto", entered: 2, attended: 1, waitMin: 5 }]);
  });
});
