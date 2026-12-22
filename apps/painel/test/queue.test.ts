import { describe, expect, it } from "vitest";
import {
  documentFacts,
  emptyQueue,
  entryByCode,
  groupQueue,
  guardianText,
  minutesSince,
  preRegistrationToCheck,
  queueActions,
  queueByPlace,
  roomText,
  rowContext,
  searchQueue,
  sessionPill,
  situation,
  stopwatch,
  validFilter,
  waitNumbers,
} from "@/lib/queue";
import { access } from "./access";

describe("atendimentos do dia no painel (T3.4, T3.7)", () => {
  it("botões pela matriz e pela unidade do perfil (PD-38)", () => {
    const manager = access("unit_manager", "u1");
    const reception = access("reception", "u1");
    expect(queueActions(manager, "u1", "planned")).toEqual({ open: true, close: false, attendance: false });
    expect(queueActions(manager, "u1", "open")).toEqual({ open: false, close: true, attendance: false });
    expect(queueActions(manager, "u2", "planned").open).toBe(false);
    expect(queueActions(reception, "u1", "open")).toEqual({ open: false, close: false, attendance: true });
    expect(queueActions(reception, "u1", "planned").attendance).toBe(false);
  });

  it("o cronômetro da chamada (AD-006)", () => {
    const at = "2026-11-12T12:00:00.000Z";
    expect(stopwatch(at, Date.parse(at) + 65_000)).toBe("01:05");
    expect(stopwatch(at, Date.parse(at) - 1000)).toBe("00:00");
  });
});

describe("presença pela recepção (RN-PRES-03, RN-FILA-05), revisão 2026-11-13", () => {
  it("CPF mascarado e nascimento em dd/mm/aaaa para comparar com o documento", () => {
    expect(documentFacts({ birthDate: "1990-05-05", cpf: "•••.982.247-••" })).toEqual([
      ["Nascimento", "05/05/1990"],
      ["CPF", "•••.982.247-••"],
    ]);
    expect(documentFacts({ birthDate: "1990-05-05", cpf: null })[1]).toEqual(["CPF", "Não informado"]);
  });
});

describe("atendimentos do dia em tabela (redesenho 2026-12-21)", () => {
  const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
  const p = (ticket: string, state: string, since: string | null = null, pendingChecks: string[] = []) => ({
    ticket,
    state,
    since,
    pendingChecks,
  });
  const items = [
    p("A-1", "present", ago(5)),
    p("A-2", "present", null),
    p("A-3", "present", ago(40)),
    p("A-4", "called", ago(1)),
    p("A-5", "remote"),
    p("A-6", "remote", null, ["account"]),
    p("A-7", "done_in_queue"),
  ];
  const tickets = (l: { ticket: string }[]) => l.map((i) => i.ticket);

  it("por lugar: na unidade, os chamados e quem espera há mais tempo; 'todos' não conta quem já saiu", () => {
    const g = queueByPlace(items);
    expect(tickets(g.check)).toEqual(["A-6"]);
    expect(tickets(g.unit)).toEqual(["A-4", "A-3", "A-1", "A-2"]);
    expect(tickets(g.home)).toEqual(["A-5"]);
    expect(tickets(g.gone)).toEqual(["A-7"]);
    expect(tickets(g.all)).toEqual([...tickets(g.check), ...tickets(g.unit), ...tickets(g.home)]);
  });

  it("os números: conta quem espera, mas só mede quem tem hora; sem ninguém, sem medida", () => {
    expect(waitNumbers(items, NOW)).toEqual({ waiting: 3, average: 23, longest: 40 });
    expect(waitNumbers([], NOW)).toEqual({ waiting: 0, average: null, longest: null });
  });

  it("a situação sempre tem palavra; o chamado leva a sala", () => {
    const s = (state: string, pendingChecks: string[] = []) => situation({ state, pendingChecks, room: "Sala 1" });
    expect(s("called")).toEqual({ label: "Chamado", detail: "Sala 1", tone: "success" });
    expect(s("remote", ["account"]).label).toBe("Para conferir");
    expect([s("remote").label, s("present").label, s("left_queue").label]).toEqual([
      "Em casa",
      "Esperando",
      "Saiu da fila",
    ]);
  });

  it("a sala: a senha de quem está nela, a volta da pausa no fuso da unidade, livre ou vazia", () => {
    const r = (state: "serving" | "paused" | "ready" | "empty", x = {}) =>
      roomText({ state, ticket: null, until: null, ...x }, "America/Sao_Paulo").text;
    expect(r("serving", { ticket: "A-006" })).toBe("Com A-006");
    expect(r("paused", { until: "2026-12-21T12:30:00.000Z" })).toBe("Pausa até 09:30");
    expect([r("paused"), r("ready"), r("empty")]).toEqual(["Em pausa", "Livre para chamar", "Vazia"]);
  });
});

describe("atendimentos do dia por situação (redesenho 2026-11-13)", () => {
  const it_ = (ticket: string, state: string, pendingChecks: string[] = []) => ({ ticket, state, pendingChecks });
  const items = [
    it_("C-005", "remote"),
    it_("C-002", "present"),
    it_("C-004", "remote", ["account"]),
    it_("C-001", "called"),
    it_("C-003", "done_in_queue"),
    it_("C-006", "left_queue"),
    it_("C-007", "present"),
  ];

  it("separa quem precisa da recepção, os chamados, quem está na unidade, a caminho e quem já saiu", () => {
    const g = groupQueue(items);
    expect(g.reception.map((i) => i.ticket)).toEqual(["C-004"]);
    expect(g.called.map((i) => i.ticket)).toEqual(["C-001"]);
    expect(g.inUnit.map((i) => i.ticket)).toEqual(["C-002", "C-007"]);
    expect(g.onTheWay.map((i) => i.ticket)).toEqual(["C-005"]);
    expect(g.closed.map((i) => i.ticket)).toEqual(["C-003", "C-006"]);
  });
});

// ---------------------------------------------------------------------------------------------
// Atendimentos do dia, caminho C: a unidade inteira, com busca.

const NOW = Date.parse("2026-11-16T12:00:00.000Z");
const person = (name: string, ticket: string, cpf: string | null, queue = "Clínico geral") => ({
  name,
  ticket,
  queue,
  document: { birthDate: "1990-01-01", cpf },
});

describe("busca de Atendimentos do dia", () => {
  const items = [
    person("Ana Souza", "C-001", "•••.982.247-••"),
    person("Carla Dias", "C-002", null),
    person("Ana Souza", "V-002", "•••.982.247-••", "Curativos"),
    person("Bruno Lima", "C-003", "•••.444.777-••"),
  ];

  it("vazia devolve todos", () => {
    expect(searchQueue(items, "  ")).toHaveLength(4);
  });

  it("nome sem acento e sem maiúscula; o mesmo nome em dois serviços aparece duas vezes", () => {
    expect(searchQueue(items, "âna sou").map((i) => i.queue)).toEqual(["Clínico geral", "Curativos"]);
  });

  it("senha com ou sem hífen, maiúscula ou minúscula", () => {
    expect(searchQueue(items, "c002").map((i) => i.name)).toEqual(["Carla Dias"]);
    expect(searchQueue(items, "C-002").map((i) => i.name)).toEqual(["Carla Dias"]);
  });

  it("CPF inteiro do documento casa pelos 6 dígitos do meio do CPF mascarado", () => {
    expect(searchQueue(items, "111.444.777-35").map((i) => i.name)).toEqual(["Bruno Lima"]);
    expect(searchQueue(items, "52998224725")).toHaveLength(2);
  });
});

describe("linha de Atendimentos do dia", () => {
  const base = {
    state: "remote",
    stage: "triage",
    pendingChecks: [] as string[],
    since: null as string | null,
    room: null as string | null,
  };
  const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();

  it("minutos desde, para baixo e nunca negativo", () => {
    expect(minutesSince(ago(12.7), NOW)).toBe(12);
    expect(minutesSince(new Date(NOW + 60_000).toISOString(), NOW)).toBe(0);
  });

  it("chamado: a sala e há quanto tempo; na unidade: a etapa e há quanto tempo", () => {
    expect(rowContext({ ...base, state: "called", room: "Triagem 1", since: ago(2) }, NOW)).toEqual({
      text: "chamado para Triagem 1",
      time: "há 2 min",
      tone: "called",
    });
    expect(rowContext({ ...base, state: "present", since: ago(12) }, NOW)).toEqual({
      text: "esperando a triagem",
      time: "há 12 min",
      tone: "neutral",
    });
    expect(rowContext({ ...base, state: "present", stage: "care", since: ago(1) }, NOW).text).toBe(
      "esperando o atendimento",
    );
  });

  it("em casa; com pendência, o que a recepção confere; dia antigo sem hora não mostra tempo", () => {
    expect(rowContext(base, NOW)).toEqual({ text: "em casa", time: null, tone: "neutral" });
    expect(rowContext({ ...base, pendingChecks: ["account"] }, NOW)).toEqual({
      text: "conferir a conta",
      time: null,
      tone: "alert",
    });
    expect(rowContext({ ...base, pendingChecks: ["account", "priority"] }, NOW).text).toBe(
      "conferir a conta e a prioridade",
    );
    expect(rowContext({ ...base, state: "present", since: null }, NOW).time).toBeNull();
  });
});

it("falta conferir o pré-cadastro só de quem enviou e ainda não chegou (AD-111)", () => {
  const sent = { code: "GC3PFX", state: "sent" };
  expect(preRegistrationToCheck({ state: "remote", preRegistration: sent })).toBe("GC3PFX");
  expect(preRegistrationToCheck({ state: "present", preRegistration: sent })).toBeNull();
  expect(preRegistrationToCheck({ state: "remote", preRegistration: { ...sent, state: "validated" } })).toBeNull();
  expect(preRegistrationToCheck({ state: "remote", preRegistration: null })).toBeNull();
});

it("pelo ID, acha quem está na fila de uma sessão aberta e falta conferir", () => {
  const p = { state: "remote", sessionId: "s1", preRegistration: { code: "GC3PFX", state: "sent" } };
  const open = [{ id: "s1", state: "open" }];
  expect(entryByCode([p], open, " gc3-pfx ")).toBe(p);
  expect(entryByCode([p], [{ id: "s1", state: "planned" }], "GC3PFX")).toBeNull();
  expect(entryByCode([{ ...p, state: "present" }], open, "GC3PFX")).toBeNull();
  expect(entryByCode([p], open, "ZZZZZZ")).toBeNull();
  expect(entryByCode([p], open, "")).toBeNull();
});

describe("pílulas de serviço de Atendimentos do dia", () => {
  const session = (state: string, inQueue: number) => ({
    id: "s1",
    queue: "Clínico geral",
    state,
    start: "2026-11-16T16:00:00.000Z",
    counts: { inQueue },
  });

  it("aberta mostra quantos estão na fila; planejada, quando abre; encerrada e cancelada", () => {
    expect(sessionPill(session("open", 4), "America/Sao_Paulo")).toEqual({
      label: "Clínico geral",
      detail: "4",
      disabled: false,
    });
    expect(sessionPill(session("planned", 0), "America/Sao_Paulo").detail).toBe("abre às 13:00");
    expect(sessionPill(session("closed", 0), "America/Sao_Paulo").detail).toBe("encerrada");
    expect(sessionPill(session("cancelled", 0), "America/Sao_Paulo").disabled).toBe(true);
  });

  it("filtro guardado que não existe mais volta para 'todas'", () => {
    expect(validFilter("x", [{ id: "a" }])).toBe("todas");
    expect(validFilter(null, [{ id: "a" }])).toBe("todas");
    expect(validFilter("a", [{ id: "a" }])).toBe("a");
  });
});

describe("Atendimentos do dia: tempo curto e fila vazia", () => {
  it("menos de 1 minuto é 'agora', não 'há 0 min'", () => {
    const i = { state: "present", stage: "triage", pendingChecks: [], room: null };
    expect(rowContext({ ...i, since: new Date(NOW - 20_000).toISOString() }, NOW).time).toBe("agora");
  });

  it("antes de abrir, diz quando abre e quantos já se inscreveram; para o gerente, como abrir", () => {
    const s = (state: string, taken: number, start = "2026-11-16T12:00:00.000Z") => ({ state, taken, start });
    expect(emptyQueue([s("planned", 2), s("planned", 3, "2026-11-16T13:00:00.000Z")], "America/Sao_Paulo", false)).toBe(
      "A fila abre às 09:00. Inscritos até agora: 5.",
    );
    expect(emptyQueue([s("planned", 2)], "America/Sao_Paulo", true)).toBe(
      "A fila abre às 09:00. Inscritos até agora: 2. Escolha o serviço acima para abrir a sessão.",
    );
    expect(emptyQueue([s("open", 0)], "America/Sao_Paulo", true)).toBe(
      "Ninguém na fila ainda. Quem se inscrever pelo app aparece aqui.",
    );
    // Sessão que não recebe mais ninguém não convida a se inscrever.
    expect(emptyQueue([s("closed", 0)], "America/Sao_Paulo", true)).toBe("Sessão encerrada. Ninguém ficou na fila.");
    expect(emptyQueue([s("cancelled", 0)], "America/Sao_Paulo", true)).toBe("Sessão cancelada.");
  });
});

describe("quem inscreveu outra pessoa (2026-11-16)", () => {
  it("o primeiro nome e a relação, sem gênero", () => {
    expect(guardianText({ name: "Bruno", relationship: "legal_guardian" })).toEqual({
      text: "por Bruno (responsável legal)",
      label: "inscrição feita por Bruno, responsável legal",
    });
    expect(guardianText({ name: "Bruno", relationship: "caregiver" })?.text).toBe("por Bruno (cuida no dia a dia)");
    expect(guardianText({ name: "Bruno", relationship: "family_or_friend" })?.text).toBe(
      "por Bruno (família ou amigo)",
    );
  });

  it("inscrita por outra conta antes de existir a relação: só quem inscreveu", () => {
    expect(guardianText({ name: "Bruno", relationship: null })).toEqual({
      text: "por Bruno",
      label: "inscrição feita por Bruno",
    });
  });

  it("inscrita pela própria pessoa: nada", () => {
    expect(guardianText(null)).toBeNull();
  });
});
