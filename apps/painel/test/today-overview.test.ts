import type { QueueWaitlist, StationRoom, TodayList } from "@fila-saude/schemas/queue";
import { describe, expect, it } from "vitest";
import { dayNumbers, roomNow, sessionsOfDay, splitRooms, waitingQueues } from "@/lib/today-overview";

const TZ = "America/Sao_Paulo";
type Session = TodayList["sessions"][number];

const session = (o: Partial<Session> & { id: string; start: string; end: string }): Session =>
  ({
    queueId: "q",
    breaks: [],
    bands: [],
    taken: 0,
    state: "open",
    version: 1,
    slots: null,
    visibility: "public",
    waivesPreRegistration: false,
    professional: null,
    rooms: [],
    channelSlots: {},
    queue: "Acolhimento",
    reserve: 0,
    counts: { inQueue: 0, inUnit: 0, onTheWay: 0, called: 0, attended: 0 },
    ...o,
  }) as Session;

const room = (name: string, occupancy: StationRoom["occupancy"], now: StationRoom["now"] = null): StationRoom => ({
  id: name,
  name,
  now,
  later: [],
  occupancy,
});

describe("dayNumbers", () => {
  it("soma as sessões de hoje e deixa as canceladas de fora", () => {
    const counts = { inQueue: 0, inUnit: 2, onTheWay: 3, called: 0, attended: 4 };
    const n = dayNumbers([
      session({ id: "a", start: "2026-12-21T10:00:00Z", end: "2026-12-21T14:00:00Z", taken: 10, counts }),
      session({ id: "b", start: "2026-12-21T10:00:00Z", end: "2026-12-21T14:00:00Z", taken: 5, counts }),
      session({
        id: "c",
        start: "2026-12-21T10:00:00Z",
        end: "2026-12-21T14:00:00Z",
        taken: 9,
        counts,
        state: "cancelled",
      }),
    ]);
    expect(n).toEqual({ taken: 15, inUnit: 4, onTheWay: 6, attended: 8 });
  });
});

describe("roomNow", () => {
  const now = {
    queueId: "q",
    queue: "Acolhimento",
    occupations: [],
    serves: true,
    from: "2026-12-21T10:00:00Z",
    until: "2026-12-21T14:00:00Z",
  } as NonNullable<StationRoom["now"]>;
  it("mostra a senha em atendimento, nunca o nome do paciente", () => {
    const r = roomNow(
      room("Consultório 1", { kind: "serving", name: "Ana", ticket: "C-012", patient: "Maria", sinceMin: 4 }, now),
      TZ,
    );
    expect(r).toEqual({ queue: "Acolhimento até 11:00", state: "Atendendo C-012", tone: "success" });
    expect(JSON.stringify(r)).not.toContain("Maria");
  });
  it("pausa com e sem hora de volta, sala parada e sala fechada", () => {
    expect(roomNow(room("S", { kind: "paused", name: "Ana", until: "2026-12-21T13:30:00Z" }), TZ)).toMatchObject({
      state: "Em pausa até 10:30",
      tone: "warning",
      queue: "Sem fila agora",
    });
    expect(roomNow(room("S", { kind: "paused", name: "Ana", until: null }), TZ).state).toBe("Em pausa");
    expect(roomNow(room("S", { kind: "idle", name: "Ana", idleMin: 35, canTakeOver: true }), TZ)).toMatchObject({
      state: "Parada há 35 min",
      tone: "warning",
    });
    expect(roomNow(room("S", { kind: "free" }), TZ)).toMatchObject({ state: "Fechada", tone: "neutral" });
  });
});

describe("splitRooms", () => {
  it("as salas em uso numa lista; as fechadas só pelo nome, em ordem", () => {
    const rooms = [
      room("Sala B", { kind: "free" }),
      room("Sala C", { kind: "in_use", name: "x", idleMin: 1 }),
      room("Sala A", { kind: "free" }),
    ];
    const s = splitRooms(rooms);
    expect(s.active.map((r) => r.name)).toEqual(["Sala C"]);
    expect(s.closed).toEqual(["Sala A", "Sala B"]);
  });
});

describe("sessionsOfDay", () => {
  it("ordena pelo início e escreve o horário e a ocupação", () => {
    const list = sessionsOfDay(
      [
        session({ id: "tarde", start: "2026-12-21T16:00:00Z", end: "2026-12-21T19:00:00Z", taken: 3, slots: 12 }),
        session({ id: "manha", start: "2026-12-21T10:00:00Z", end: "2026-12-21T14:00:00Z", taken: 28 }),
      ],
      TZ,
    );
    expect(list.map((s) => [s.id, s.when, s.taken])).toEqual([
      ["manha", "07:00–11:00", "28 inscritos"],
      ["tarde", "13:00–16:00", "3 de 12"],
    ]);
  });
});

describe("waitingQueues", () => {
  it("só as filas com alguém esperando, as com alerta primeiro", () => {
    const q = (name: string, waiting: number, alerts: number) =>
      ({ queue: { id: name, name, mode: "direct" }, waiting, alerts, sessions: [] }) as QueueWaitlist;
    expect(
      waitingQueues([q("Vacina", 0, 0), q("Odonto", 3, 0), q("Clínico", 8, 0), q("Pré-natal", 1, 1)]).map(
        (x) => x.name,
      ),
    ).toEqual(["Pré-natal", "Clínico", "Odonto"]);
  });
});
