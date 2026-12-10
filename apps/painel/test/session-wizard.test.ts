import type { QueueSetup, UnitHours } from "@fila-saude/domain";
import type { Session } from "@fila-saude/schemas/session";
import { describe, expect, it } from "vitest";
import {
  busyRoomsAt,
  draftFromSession,
  EMPTY_SESSION,
  lastSessionOf,
  roomStatus,
  type SessionDraft,
  sessionBody,
  sessionStepProblem,
  sessionSteps,
  sessionWarning,
  slotChannels,
  summaryButton,
  totalSlots,
} from "@/lib/forms/session-wizard";

const TZ = "America/Sao_Paulo";
const ch = (...cs: string[]) => cs.map((channel) => ({ channel, releaseBefore: "opening" })) as QueueSetup["channels"];
const q = (id: string, extra: Partial<QueueSetup> = {}): QueueSetup => ({
  id,
  name: id,
  prefix: id.toUpperCase(),
  channels: ch("app", "desk"),
  classifiesRisk: false,
  occupations: ["nurse"],
  destinations: [],
  mostCommon: null,
  averageTimeMin: 10,
  ...extra,
});
const triage = q("Triagem", { classifiesRisk: true, destinations: ["Consulta"], mostCommon: "Consulta" });
const clinic = q("Consulta", { prefix: null, channels: ch("forward") });
const path = [
  { id: "Triagem", label: "Triagem" },
  { id: "Consulta", label: "Consulta clínica" },
];

const session = (extra: Partial<Session> = {}): Session => ({
  id: "s1",
  queueId: "Triagem",
  start: "2026-11-30T10:00:00.000Z",
  end: "2026-11-30T20:00:00.000Z",
  breaks: [{ start: "2026-11-30T14:00:00.000Z", end: "2026-11-30T16:00:00.000Z" }],
  bands: [],
  taken: 0,
  state: "closed",
  version: 3,
  slots: 30,
  visibility: "public",
  waivesPreRegistration: false,
  professional: null,
  rooms: [
    { roomId: "t1", queueId: "Triagem" },
    { roomId: "c1", queueId: "Consulta" },
    { roomId: "c2", queueId: "Consulta" },
  ],
  channelSlots: { app: 20, desk: 10 },
  ...extra,
});

describe("abrir a sessão, uma pergunta por tela (AD-085)", () => {
  it("as perguntas: a vaga pelo app só quando o app é caminho da fila", () => {
    expect(sessionSteps(triage)).toEqual(["queue", "when", "rooms", "slots", "access", "summary"]);
    expect(sessionSteps(q("Orto", { channels: ch("regulation", "desk") }))).toEqual([
      "queue",
      "when",
      "rooms",
      "slots",
      "summary",
    ]);
    expect(sessionSteps(undefined)).toEqual(["queue", "when", "rooms", "slots", "summary"]);
  });

  it("as vagas são dos caminhos de chegada; quem vem encaminhado não ocupa vaga desta sessão", () => {
    expect(slotChannels(q("X", { channels: ch("app_referral", "desk", "forward") }))).toEqual(["app_referral", "desk"]);
  });

  it("a última sessão da fila (sem as canceladas) preenche o resumo: horário, salas por fila, vagas e o app", () => {
    const old = session({ id: "old", start: "2026-11-23T10:00:00.000Z" });
    const cancelled = session({ id: "x", start: "2026-12-01T10:00:00.000Z", state: "cancelled" });
    const other = session({ id: "o", queueId: "Outra", start: "2026-12-02T10:00:00.000Z" });
    const NOW = Date.parse("2026-12-04T12:00:00.000Z");
    const future = session({ id: "f", start: "2026-12-20T10:00:00.000Z", state: "planned" });
    // A última é a que já começou: a planejada para depois não conta.
    expect(lastSessionOf("Triagem", [old, session(), cancelled, other, future], NOW)?.id).toBe("s1");
    const ctx = { queues: [triage, clinic], roomIds: ["t1", "c1", "c2"] };
    expect(draftFromSession(session(), TZ, ctx)).toEqual({
      queueId: "Triagem",
      bands: [
        { start: "07:00", end: "11:00" },
        { start: "13:00", end: "17:00" },
      ],
      rooms: { Triagem: ["t1"], Consulta: ["c1", "c2"] },
      slots: { app: 20, desk: 10 },
      visibility: "public",
      waivesPreRegistration: false,
    } satisfies SessionDraft);
    // Sessão antiga sem vagas por caminho: o total fica no primeiro.
    expect(draftFromSession(session({ channelSlots: {} }), TZ, ctx).slots).toEqual({ app: 30 });
    // O que mudou desde então fica de fora: sala arquivada, fila que saiu do caminho, caminho de chegada tirado.
    const changed = draftFromSession(
      session({
        rooms: [
          { roomId: "t1", queueId: "Triagem" },
          { roomId: "old", queueId: "Consulta" },
          { roomId: "c1", queueId: "Curativo" },
        ],
        channelSlots: { app: 20, regulation: 10 },
      }),
      TZ,
      ctx,
    );
    expect(changed.rooms).toEqual({ Triagem: ["t1"] });
    expect(changed.slots).toEqual({ app: 20 });
    // Sessão antiga sem vagas por caminho: o total vai para o primeiro caminho que a fila tem.
    const orto = q("Triagem", { channels: ch("regulation", "desk") });
    expect(draftFromSession(session({ channelSlots: {} }), TZ, { ...ctx, queues: [orto] }).slots).toEqual({
      regulation: 30,
    });
  });

  it("a sala ocupada noutra sessão do horário, ou já noutra fila do caminho, aparece apagada com o motivo", () => {
    const d: SessionDraft = { ...EMPTY_SESSION, queueId: "Triagem", rooms: { Triagem: ["t1"], Consulta: [] } };
    const names = new Map([["Triagem", "Triagem"]]);
    expect(roomStatus("t1", "Triagem", d, [], names)).toEqual({ free: true });
    expect(roomStatus("t1", "Consulta", d, [], names)).toEqual({ free: false, why: "na Triagem" });
    expect(roomStatus("c9", "Consulta", d, ["c9"], names)).toEqual({ free: false, why: "ocupada" });
  });

  it("ocupadas: as salas das sessões do dia (não canceladas) que cruzam o horário, de ponta a ponta", () => {
    const day = [
      session({ id: "a", start: "2026-12-07T10:00:00.000Z", end: "2026-12-07T14:00:00.000Z", state: "planned" }),
      session({
        id: "b",
        start: "2026-12-07T16:00:00.000Z",
        end: "2026-12-07T20:00:00.000Z",
        state: "cancelled",
        rooms: [{ roomId: "z", queueId: "Triagem" }],
      }),
    ];
    expect(busyRoomsAt(day, "2026-12-07", [{ start: "10:30", end: "12:00" }], TZ, null)).toEqual(["t1", "c1", "c2"]);
    // 07:00–11:00 local é a sessão "a"; das 13:00 às 17:00 só cruza a cancelada.
    expect(busyRoomsAt(day, "2026-12-07", [{ start: "13:00", end: "17:00" }], TZ, null)).toEqual([]);
    expect(busyRoomsAt(day, "2026-12-07", [{ start: "11:00", end: "12:00" }], TZ, "a")).toEqual([]);
    // Em faixas: a sala conta de ponta a ponta (06:00 às 13:00 cruza a "a").
    expect(
      busyRoomsAt(
        day,
        "2026-12-07",
        [
          { start: "06:00", end: "06:30" },
          { start: "12:00", end: "13:00" },
        ],
        TZ,
        null,
      ),
    ).toEqual(["t1", "c1", "c2"]);
  });

  it("o que falta em cada pergunta", () => {
    const d: SessionDraft = { ...EMPTY_SESSION, queueId: "Triagem", rooms: { Triagem: ["t1"] } };
    expect(sessionStepProblem("queue", EMPTY_SESSION, path)).toBe("escolha a fila");
    expect(sessionStepProblem("when", { ...d, bands: [{ start: "12:00", end: "08:00" }] }, path)).toBe(
      "fim deve ser depois do início",
    );
    expect(sessionStepProblem("rooms", d, path)).toBe("inclua uma sala de Consulta clínica");
    expect(sessionStepProblem("slots", { ...d, slots: { app: 0 } }, path)).toBe("ao menos 1 pessoa");
    expect(sessionStepProblem("slots", { ...d, slots: { app: 5 } }, path)).toBeNull();
  });

  it("o corpo da API: faixas no fuso, uma sala por fila, total das vagas e a vaga pelo app", () => {
    const d: SessionDraft = {
      queueId: "Triagem",
      bands: [{ start: "07:00", end: "11:00" }],
      rooms: { Triagem: ["t1"], Consulta: ["c1"] },
      slots: { app: 6, desk: 4, regulation: 0 },
      visibility: "private",
      waivesPreRegistration: true,
    };
    expect(totalSlots(d)).toBe(10);
    expect(sessionBody(d, "2026-12-07", TZ, [triage, clinic])).toEqual({
      ok: true,
      body: {
        queueId: "Triagem",
        bands: [{ start: "2026-12-07T10:00:00.000Z", end: "2026-12-07T14:00:00.000Z" }],
        slots: 10,
        visibility: "private",
        waivesPreRegistration: false,
        professional: null,
        rooms: [
          { roomId: "t1", queueId: "Triagem" },
          { roomId: "c1", queueId: "Consulta" },
        ],
        channelSlots: { app: 6, desk: 4 },
      },
    });
    // Fila sem o app: sempre privada, sem a dispensa.
    const orto = q("Orto", { channels: ch("regulation", "desk") });
    const r = sessionBody({ ...d, queueId: "Orto", rooms: { Orto: ["t1"] }, visibility: "public" }, "2026-12-07", TZ, [
      orto,
    ]);
    expect(r.ok && r.body.visibility).toBe("private");
  });
});

describe("o dia curto da última sessão", async () => {
  const { shortDay } = await import("@/lib/forms/session-wizard");
  it("dia da semana e data no fuso da unidade, sem o ponto", () => {
    expect(shortDay("2026-11-30T10:00:00.000Z", TZ)).toBe("seg, 30/11");
    // 23:30 de domingo em Brasília já é segunda em UTC.
    expect(shortDay("2026-12-07T02:30:00.000Z", TZ)).toBe("dom, 06/12");
  });
});

describe("o dia da sessão preenchida", async () => {
  const { nextDayLike } = await import("@/lib/forms/session-wizard");
  it("o próximo dia da mesma semana que a última, a partir de hoje", () => {
    // A última foi segunda, 30/11; hoje é sexta, 04/12: a próxima segunda é 07/12.
    const at = (h: string) => Date.parse(`2026-12-04T${h}:00-03:00`);
    const monday = { start: "2026-11-30T10:00:00.000Z", end: "2026-11-30T14:00:00.000Z" };
    expect(nextDayLike(monday, "2026-12-04", TZ, at("09:00"))).toBe("2026-12-07");
    // Hoje já é o mesmo dia da semana (sex, 07:00–11:00): hoje, se ainda não acabou; senão, na outra semana.
    const friday = { start: "2026-11-27T10:00:00.000Z", end: "2026-11-27T14:00:00.000Z" };
    expect(nextDayLike(friday, "2026-12-04", TZ, at("09:00"))).toBe("2026-12-04");
    expect(nextDayLike(friday, "2026-12-04", TZ, at("14:00"))).toBe("2026-12-11");
    // A que vai até a meia-noite (18:00–00:00) ainda vale hoje às 10:00.
    const night = { start: "2026-11-27T21:00:00.000Z", end: "2026-11-28T03:00:00.000Z" };
    expect(nextDayLike(night, "2026-12-04", TZ, at("10:00"))).toBe("2026-12-04");
  });
});

describe("RN-HOR-08, decisão 1: o aviso ao abrir a sessão fora do horário da unidade", () => {
  const TZ = "America/Sao_Paulo";
  const ubs: UnitHours = {
    timeZone: TZ,
    alwaysOpen: false,
    specialDates: [],
    time: Object.fromEntries(["1", "2", "3", "4", "5"].map((d) => [d, [{ opens: "07:00", closes: "17:00" }]])),
  };
  const at = (bands: [string, string][]) => bands.map(([start, end]) => ({ start, end }));

  it("texto 1: toda fora (a UBS não abre aos sábados)", () => {
    expect(sessionWarning(ubs, "2027-01-09", at([["08:00", "12:00"]]))).toBe(
      "A unidade está fechada nesse horário. A sessão pode ser aberta mesmo assim, e os pacientes conseguem se inscrever.",
    );
  });
  it("texto 2: passa do fechamento", () => {
    expect(sessionWarning(ubs, "2027-01-11", at([["16:00", "18:00"]]))).toBe(
      "A unidade fecha às 17:00, antes do fim da sessão. A sessão pode ser aberta mesmo assim.",
    );
  });
  it("2026-12-10: começa antes de a unidade abrir", () => {
    expect(sessionWarning(ubs, "2027-01-11", at([["06:00", "10:00"]]))).toBe(
      "A unidade abre às 07:00, depois do começo da sessão. A sessão pode ser aberta mesmo assim.",
    );
  });
  it("o botão vira 'Abrir mesmo assim' com o aviso; sem ele, 'Criar sessão'", () => {
    expect(summaryButton("A unidade está fechada nesse horário.")).toBe("Abrir mesmo assim");
    expect(summaryButton(null)).toBe("Criar sessão");
  });
  it("começa antes de abrir e passa do fechamento: vale o texto 2", () => {
    expect(sessionWarning(ubs, "2027-01-11", at([["06:00", "18:00"]]))).toBe(
      "A unidade fecha às 17:00, antes do fim da sessão. A sessão pode ser aberta mesmo assim.",
    );
  });
  it("uma faixa toda fora, com outra dentro, também avisa (e o botão vira 'Abrir mesmo assim')", () => {
    const night = sessionWarning(
      ubs,
      "2027-01-11",
      at([
        ["08:00", "11:00"],
        ["18:00", "20:00"],
      ]),
    );
    expect(night).toBe("A unidade fecha às 17:00, antes do fim da sessão. A sessão pode ser aberta mesmo assim.");
    expect(summaryButton(night)).toBe("Abrir mesmo assim");
    expect(
      sessionWarning(
        ubs,
        "2027-01-11",
        at([
          ["05:00", "06:00"],
          ["08:00", "11:00"],
        ]),
      ),
    ).toBe("A unidade abre às 07:00, depois do começo da sessão. A sessão pode ser aberta mesmo assim.");
  });
  it("dentro do horário, ou sem a unidade ou as horas, nada muda", () => {
    expect(sessionWarning(ubs, "2027-01-11", at([["08:00", "17:00"]]))).toBeNull();
    expect(sessionWarning(null, "2027-01-09", at([["08:00", "12:00"]]))).toBeNull();
    expect(sessionWarning(ubs, "2027-01-09", at([["08:00", ""]]))).toBeNull();
  });
});
