import { assignmentUnitKey } from "@fila-saude/domain";
import { assignmentsSchema, staffUserInputSchema } from "@fila-saude/schemas/user";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { errorMessage, sendingErrors, validateClient } from "@/lib/forms/errors";
import {
  addDays,
  adjustVisibility,
  allowedVisibilities,
  bandsForScreen,
  bandsForSending,
  bandsProblem,
  bandsText,
  dayTitle,
  editBand,
  readSlots,
  sameBands,
  sessionsOfDayPath,
  slotsForList,
  timeForScreen,
  timeForSending,
  validDay,
} from "@/lib/forms/session";
import { configForSending, inheritedField } from "@/lib/forms/unit";
import {
  accessLines,
  accessOptions,
  assignableUnits,
  canRegister,
  filterStaff,
  grantableRoles,
  initials,
  registrationProblems,
  searchStaff,
  staffPage,
  unitsText,
} from "@/lib/forms/user";
import { panelMenu } from "@/lib/navigation";

describe("erros da API nos formulários", () => {
  it("erro 400 da API aparece no campo certo", () => {
    const e = new ApiError(400, "invalid_input", undefined, { name: ["obrigatório"], "config.windowK": ["K ≥ 1"] });
    expect(sendingErrors(e)).toMatchObject({
      general: null,
      fields: { name: "obrigatório", "config.windowK": "K ≥ 1" },
    });
  });
  it("409 ultimo_gestor e login_em_uso mostram a mensagem", () => {
    expect(errorMessage(new ApiError(409, "last_manager"))).toMatch(/último gestor/i);
    expect(errorMessage(new ApiError(409, "login_in_use"))).toMatch(/login já está em uso/i);
  });
  it("409 servico_com_entradas mostra quantas entradas", () => {
    const e = new ApiError(409, "queue_has_entries", undefined, undefined, { activeEntries: 3 });
    expect(errorMessage(e)).toMatch(/3 entradas ativas/);
  });
  it("409 sessao_aberta, estacao_ocupada, versao_desatualizada e sessao_com_pacientes", () => {
    expect(errorMessage(new ApiError(409, "session_open"))).toMatch(/há sessão aberta/i);
    expect(errorMessage(new ApiError(409, "room_busy"))).toMatch(/estação está aberta/i);
    expect(errorMessage(new ApiError(409, "outdated_version"))).toMatch(/recarregue/i);
    expect(errorMessage(new ApiError(409, "session_has_patients"))).toMatch(/pacientes/i);
  });
  it("a mensagem específica da API vence o texto genérico do painel para o mesmo código", () => {
    const e = new ApiError(409, "forbidden_transition", "Essa pessoa já não está disponível para esta sessão.");
    expect(errorMessage(e)).toBe("Essa pessoa já não está disponível para esta sessão.");
    expect(errorMessage(new ApiError(409, "forbidden_transition"))).toMatch(/estado atual/);
  });
  it("erro desconhecido vira mensagem genérica", () => {
    expect(errorMessage(new Error("x"))).toMatch(/tente de novo/i);
  });
});

describe("unidade", () => {
  const effective = {
    values: { windowK: 3, toleranceMin: 7 },
    origin: { windowK: "default", toleranceMin: "unit" },
  } as const;
  it("campo vazio mostra o valor herdado e a origem", () => {
    expect(inheritedField(effective, "windowK")).toEqual({
      value: 3,
      origin: "default",
      own: false,
      text: "herdado do padrão: 3",
    });
    expect(inheritedField(effective, "toleranceMin").own).toBe(true);
  });
  it("campo sem origem conta como do padrão", () => {
    expect(inheritedField({ values: { windowK: 3 }, origin: {} }, "windowK")).toMatchObject({
      origin: "default",
      text: "herdado do padrão: 3",
    });
  });
  it("limpar um valor próprio envia null e volta a herdar", () => {
    expect(configForSending({ windowK: "", toleranceMin: "" }, ["toleranceMin"])).toEqual({ toleranceMin: null });
    expect(configForSending({ windowK: "4" }, [])).toEqual({ windowK: 4 });
  });
});

describe("equipe", () => {
  const sms = { unitLinks: [], roles: [{ role: "sms_management" as const, unitId: null }] };
  const manager = { unitLinks: [], roles: [{ role: "unit_manager" as const, unitId: "u1" }] };
  const units = [
    { id: "u1", name: "UBS 1" },
    { id: "u2", name: "UBS 2" },
  ];

  it("RN-PERF-04: o formulário só oferece o que quem está logado pode conceder", () => {
    expect(grantableRoles(sms)).toEqual(["sms_management", "sms_regulation", "unit_manager", "scheduler"]);
    expect(grantableRoles(manager)).toEqual(["scheduler"]);
    expect(assignableUnits(sms, units).map((u) => u.id)).toEqual(["u1", "u2"]);
    expect(assignableUnits(manager, units).map((u) => u.id)).toEqual(["u1"]);
  });

  it("ocupação exige a unidade; função de gerente exige a unidade; nada marcado pede ao menos uma", () => {
    expect(registrationProblems(sms, { unitLinks: [], roles: [] })).toEqual({
      _: "Informe ao menos uma ocupação ou função.",
    });
    expect(registrationProblems(sms, { unitLinks: [], roles: [{ role: "unit_manager", unitId: null }] })).toEqual({
      "roles.0.unitId": "Escolha a unidade.",
    });
    expect(registrationProblems(sms, { unitLinks: [{ unitId: "u1", occupation: "nurse" }], roles: [] })).toEqual({});
  });

  it("gerente que tenta cadastrar em outra UBS recebe o aviso antes de enviar", () => {
    expect(
      registrationProblems(manager, { unitLinks: [{ unitId: "u2", occupation: "physician" }], roles: [] }),
    ).toEqual({
      _: "Você só cadastra a equipe da sua unidade, sem função de gestão.",
    });
  });
});

describe("sessão em faixas (RN-SES-06)", () => {
  const TZ = "America/Sao_Paulo";
  it("HF1: as faixas vão como a API recebe, em ordem e no fuso da unidade", () => {
    expect(
      bandsForSending(
        "2026-11-12",
        [
          { start: "13:00", end: "17:00" },
          { start: "08:00", end: "12:00" },
        ],
        TZ,
      ),
    ).toEqual({
      ok: true,
      bands: [
        { start: "2026-11-12T11:00:00.000Z", end: "2026-11-12T15:00:00.000Z" },
        { start: "2026-11-12T16:00:00.000Z", end: "2026-11-12T20:00:00.000Z" },
      ],
    });
  });
  it("faixa incompleta, invertida ou sobreposta aponta o erro nas faixas", () => {
    expect(bandsForSending("2026-11-12", [{ start: "08:00", end: "" }], TZ)).toEqual({
      ok: false,
      error: "preencha o início e o fim de cada horário",
    });
    expect(bandsForSending("2026-11-12", [{ start: "12:00", end: "08:00" }], TZ)).toEqual({
      ok: false,
      error: "fim deve ser depois do início",
    });
    expect(
      bandsForSending(
        "2026-11-12",
        [
          { start: "08:00", end: "12:00" },
          { start: "11:00", end: "17:00" },
        ],
        TZ,
      ),
    ).toEqual({ ok: false, error: "as faixas não podem se sobrepor" });
    expect(bandsForSending("2026-11-12", [{ start: "08:00:00", end: "12:00" }], TZ)).toEqual({
      ok: false,
      error: "horário inválido",
    });
  });
  it("HF3: a sessão gravada volta ao formulário como as faixas digitadas", () => {
    const two = {
      start: "2026-11-12T11:00:00.000Z",
      end: "2026-11-12T20:00:00.000Z",
      breaks: [{ start: "2026-11-12T15:00:00.000Z", end: "2026-11-12T16:00:00.000Z" }],
    };
    expect(bandsForScreen(two, TZ)).toEqual([
      { start: "08:00", end: "12:00" },
      { start: "13:00", end: "17:00" },
    ]);
    // Sem mexer, é o mesmo horário (não conta como mudar).
    expect(sameBands(bandsForScreen(two, TZ), two, TZ)).toBe(true);
    const moved = [
      { start: "08:00", end: "12:30" },
      { start: "13:30", end: "17:00" },
    ];
    expect(sameBands(moved, two, TZ)).toBe(false);
  });
  it("HF3: horário gravado com segundos, sem mexer no formulário, não conta como mudança", () => {
    const odd = { start: "2026-11-12T11:00:30.000Z", end: "2026-11-12T15:00:00.000Z", breaks: [] };
    const form = bandsForScreen(odd, TZ);
    expect(sameBands(form, odd, TZ)).toBe(true);
    expect(sameBands([{ start: "08:00", end: "12:30" }], odd, TZ)).toBe(false);
  });

  describe("editar uma faixa leva as seguintes junto (como o Google Agenda, em cadeia)", () => {
    const day = [
      { start: "08:00", end: "12:00" },
      { start: "13:00", end: "17:00" },
    ];
    it("o fim da manhã leva a tarde inteira (o almoço e as 4 h se mantêm)", () => {
      expect(editBand(day, 0, "end", "12:30")).toEqual([
        { start: "08:00", end: "12:30" },
        { start: "13:30", end: "17:30" },
      ]);
    });
    it("o início de uma faixa leva o fim dela e as seguintes", () => {
      expect(editBand(day, 0, "start", "07:30")).toEqual([
        { start: "07:30", end: "11:30" },
        { start: "12:30", end: "16:30" },
      ]);
      expect(editBand(day, 1, "start", "13:30")).toEqual([
        { start: "08:00", end: "12:00" },
        { start: "13:30", end: "17:30" },
      ]);
    });
    it("o fim da última faixa muda só ela; as anteriores não andam", () => {
      expect(editBand(day, 1, "end", "18:00")).toEqual([
        { start: "08:00", end: "12:00" },
        { start: "13:00", end: "18:00" },
      ]);
    });
    it("se a cadeia passaria de 23:59, só o campo editado muda (o digitado nunca é reescrito)", () => {
      const r = editBand(day, 0, "end", "19:30");
      expect(r).toEqual([
        { start: "08:00", end: "19:30" },
        { start: "13:00", end: "17:00" },
      ]);
      // E o formulário avisa na hora.
      expect(bandsProblem(r)).toBe("as faixas não podem se sobrepor");
    });
    it("digitando tecla a tecla, a conta parte do horário de antes da edição (o '01:00' do meio não arrasta nada)", () => {
      // O campo de hora avisa '01:00' e depois '14:00'; o formulário calcula cada passo a partir de `day`.
      expect(editBand(day, 1, "start", "01:00")).toEqual([
        { start: "08:00", end: "12:00" },
        { start: "01:00", end: "05:00" },
      ]);
      expect(editBand(day, 1, "start", "14:00")).toEqual([
        { start: "08:00", end: "12:00" },
        { start: "14:00", end: "18:00" },
      ]);
    });
    it("o início tarde no dia: o fim da faixa para em 23:59, e as seguintes que não cabem ficam", () => {
      expect(editBand([{ start: "20:00", end: "23:00" }], 0, "start", "23:30")).toEqual([
        { start: "23:30", end: "23:59" },
      ]);
      expect(
        editBand(
          [
            { start: "08:00", end: "12:00" },
            { start: "13:00", end: "21:00" },
          ],
          0,
          "start",
          "11:00",
        ),
      ).toEqual([
        { start: "11:00", end: "15:00" },
        { start: "13:00", end: "21:00" },
      ]);
    });
    it("o aviso na hora: faixas sobrepostas ou invertidas; incompleta ainda não", () => {
      expect(bandsProblem(day)).toBeNull();
      expect(bandsProblem([{ start: "08:00", end: "" }])).toBeNull();
      expect(bandsProblem([{ start: "12:00", end: "08:00" }])).toBe("fim deve ser depois do início");
      expect(
        bandsProblem([
          { start: "13:00", end: "17:00" },
          { start: "08:00", end: "13:00" },
        ]),
      ).toBe("as faixas não podem se sobrepor");
    });
    it("faixa incompleta ou invertida: muda só o campo editado", () => {
      expect(editBand([{ start: "08:00", end: "" }], 0, "start", "09:00")).toEqual([{ start: "09:00", end: "" }]);
      expect(editBand([{ start: "10:00", end: "02:00" }], 0, "start", "01:00")).toEqual([
        { start: "01:00", end: "02:00" },
      ]);
      expect(editBand(day, 0, "end", "")).toEqual([
        { start: "08:00", end: "" },
        { start: "13:00", end: "17:00" },
      ]);
    });
  });

  it("a lista mostra cada faixa", () => {
    const one = { start: "2026-11-12T11:00:00.000Z", end: "2026-11-12T15:00:00.000Z", breaks: [] };
    expect(bandsText(one, TZ)).toEqual(["08:00–12:00"]);
    const two = {
      start: "2026-11-12T11:00:00.000Z",
      end: "2026-11-12T20:00:00.000Z",
      breaks: [{ start: "2026-11-12T15:00:00.000Z", end: "2026-11-12T16:00:00.000Z" }],
    };
    expect(bandsText(two, TZ)).toEqual(["08:00–12:00", "13:00–17:00"]);
  });
});

describe("sessão", () => {
  it("08:00 de 12/11/2026 em America/Sao_Paulo vai como 2026-11-12T11:00:00Z e volta como 08:00", () => {
    const iso = timeForSending("2026-11-12", "08:00", "America/Sao_Paulo");
    expect(iso).toBe("2026-11-12T11:00:00.000Z");
    expect(timeForScreen(iso, "America/Sao_Paulo")).toEqual({ data: "2026-11-12", hour: "08:00" });
  });
  it("privada esconde e desliga a dispensa", () => {
    expect(adjustVisibility({ visibility: "public", waivesPreRegistration: true }, "private")).toEqual({
      visibility: "private",
      waivesPreRegistration: false,
    });
  });
  it("serviço regulado não oferece pública", () => {
    expect(allowedVisibilities("regulated")).toEqual(["private"]);
    expect(allowedVisibilities("direct")).toEqual(["public", "private"]);
  });
});

describe("menu", () => {
  it("menu sem Regras do município; TVs entram na fatia 2", () => {
    const labels = panelMenu([
      { profile: "sms_management", unitId: null },
      { profile: "unit_manager", unitId: "u1" },
    ]).map((i) => i.label);
    expect(labels).not.toContain("Regras do município");
    expect(labels).toEqual([
      "Indicadores",
      "Unidades",
      "Equipe",
      "Filas",
      "Salas",
      "Sessões",
      "TVs",
      "Atendimentos do dia",
      "QR de entrada",
    ]);
  });
});

describe("erros que sumiam (revisão 2026-11-13)", () => {
  it("chave mais funda chega ao campo que a tela mostra; erro na raiz vira mensagem geral", () => {
    const e = new ApiError(400, "invalid_input", undefined, {
      "horario.1.0.abre": ["hora inválida"],
      _: ["intervalos sobrepostos"],
    });
    const r = sendingErrors(e);
    expect(r.fields["horario.1.0"]).toBe("hora inválida");
    expect(r.general).toBe("intervalos sobrepostos");
  });

  it("códigos de conflito com mensagem própria", () => {
    expect(errorMessage(new ApiError(409, "room_has_call"))).toMatch(/paciente chamado/);
    // Vale para encerrar a sessão, fechar e pausar a estação: não fala de uma ação só.
    expect(errorMessage(new ApiError(409, "room_has_call"))).not.toMatch(/encerrar/);
    // AD-085: o destino mudou na configuração da fila depois que a tela abriu.
    expect(errorMessage(new ApiError(409, "invalid_destination"))).toMatch(/destino/);
    expect(errorMessage(new ApiError(409, "outside_place_required"))).toBe("Escreva para onde a pessoa vai.");
    expect(errorMessage(new ApiError(400, "reason_required"))).toMatch(/motivo/);
    expect(errorMessage(new ApiError(409, "room_in_use"))).toMatch(/sessão/);
    expect(errorMessage(new ApiError(409, "session_closed"))).toMatch(/sessão/);
    expect(errorMessage(new ApiError(409, "room_paused"))).toMatch(/em pausa/);
    expect(errorMessage(new ApiError(409, "pause_back_before_start"))).toMatch(/volta/);
    expect(errorMessage(new ApiError(409, "room_already_paused"))).toMatch(/já tem uma pausa/);
    expect(errorMessage(new ApiError(409, "pause_has_waiting"))).toMatch(/chegou no prazo/);
    expect(errorMessage(new ApiError(409, "session_break"))).toMatch(/intervalo/);
    expect(errorMessage(new ApiError(409, "pause_during_outage"))).toMatch(/sem sinal/);
  });
});

describe("sessões: vagas e dia (revisão 2026-11-13)", () => {
  it("vagas: vazio = sem limite; número inteiro ≥ 1; qualquer outra coisa é erro (antes virava 'sem limite')", () => {
    expect(readSlots("")).toEqual({ ok: true, slots: null });
    expect(readSlots(" 12 ")).toEqual({ ok: true, slots: 12 });
    expect(readSlots("1,5").ok).toBe(false);
    expect(readSlots("dez").ok).toBe(false);
    expect(readSlots("0").ok).toBe(false);
  });

  it("dia com ano de 5 dígitos não derruba a página", () => {
    expect(validDay("2026-11-13")).toBe(true);
    expect(validDay("20261-11-13")).toBe(false);
    expect(validDay("")).toBe(false);
  });
});

describe("validação no painel antes de enviar (revisão 2026-11-13)", () => {
  it("usa o mesmo schema da API e devolve o erro por campo, em português", () => {
    const r = validateClient(staffUserInputSchema, {
      login: "maria silva",
      name: "",
      password: "curta",
      unitLinks: [],
      roles: [],
    });
    expect(r?.fields.login).toMatch(/letras sem acento/);
    expect(r?.fields.password).toBeDefined();
    expect(r?.fields.name).toBeDefined();
    expect(
      validateClient(staffUserInputSchema, {
        login: "maria",
        name: "Maria",
        password: "segredo12",
        unitLinks: [],
        roles: [],
      }),
    ).toBeNull();
  });
});

describe("sessões do dia", () => {
  it("pede à API o intervalo do dia no fuso da unidade, com from e until", () => {
    expect(sessionsOfDayPath("u1", "2026-11-17", "America/Sao_Paulo")).toBe(
      "/v1/panel/units/u1/sessions?from=2026-11-17T03%3A00%3A00.000Z&until=2026-11-18T03%3A00%3A00.000Z",
    );
  });
});

describe("unidade de um vínculo ou função", () => {
  it("o erro chega na linha certa do editor", () => {
    const e = validateClient(assignmentsSchema, {
      unitLinks: [{ unitId: "", occupation: "nurse" }],
      roles: [{ role: "scheduler", unitId: "x" }],
    });
    expect(Object.keys(e?.fields ?? {})).toEqual(
      expect.arrayContaining([assignmentUnitKey("unitLinks", 0), assignmentUnitKey("roles", 0)]),
    );
  });
});

describe("sessão provisória com caminho (AD-085)", async () => {
  const { pathChoices } = await import("@/lib/forms/session");
  const q = (id: string, extra: object = {}) => ({
    id,
    name: id,
    prefix: id.toUpperCase(),
    channels: [{ channel: "desk" as const, releaseBefore: "opening" as const }],
    classifiesRisk: false,
    occupations: ["nurse" as const],
    destinations: [] as string[],
    mostCommon: null,
    averageTimeMin: 10,
    ...extra,
  });
  const internal = { prefix: null, channels: [{ channel: "forward" as const, releaseBefore: "opening" as const }] };
  const queues = [
    q("triagem", { destinations: ["consulta", "curativo"], mostCommon: "consulta" }),
    q("consulta", internal),
    q("curativo"),
  ];

  it("cada sala escolhe uma fila do caminho: a de entrada e as internas para onde ela manda", () => {
    expect(pathChoices("triagem", queues)).toEqual([
      { id: "triagem", label: "triagem" },
      { id: "consulta", label: "consulta" },
    ]);
    expect(pathChoices("curativo", queues)).toEqual([{ id: "curativo", label: "curativo" }]);
    expect(pathChoices("", queues)).toEqual([]);
    // Como na API: a interna desativada não entra no caminho.
    const off = queues.map((x) => (x.id === "consulta" ? { ...x, active: false } : { ...x, active: true }));
    expect(pathChoices("triagem", off)).toEqual([{ id: "triagem", label: "triagem" }]);
  });
});

describe("lista da equipe", () => {
  it("o acesso, uma linha por função: a gestão primeiro e a mesma função em duas unidades numa linha só", () => {
    const both = {
      unitLinks: [
        { unitId: "u1", occupation: "nurse" as const },
        { unitId: "u2", occupation: "nurse" as const },
      ],
      roles: [
        { role: "scheduler" as const, unitId: "u1" },
        { role: "sms_regulation" as const, unitId: null },
      ],
    };
    const lines = accessLines(both, (id) => (id === "u1" ? "UBS Centro" : "Unidade Mista"));
    expect(lines.map((l) => [l.key, l.management, unitsText(l.units)])).toEqual([
      ["sms_regulation", true, "Todo o município"],
      ["nurse", false, "UBS Centro e Unidade Mista"],
      ["scheduler", false, "UBS Centro"],
    ]);
    expect(unitsText(["A", "B", "C"])).toBe("A e mais 2");
  });

  it("a lista em ordem alfabética, com filtro de unidade e de função", () => {
    const person = (name: string, unitId: string, occupation: "nurse" | "reception") => ({
      name,
      login: name.toLowerCase(),
      unitLinks: [{ unitId, occupation }],
      roles: [],
    });
    const team = [person("Zeca", "u1", "nurse"), person("Ágata", "u2", "nurse"), person("Bia", "u1", "reception")];
    const names = (f: object) => filterStaff(team, { term: "", unit: "", access: "", ...f }).map((u) => u.name);
    expect(names({})).toEqual(["Ágata", "Bia", "Zeca"]);
    expect(names({ unit: "u1" })).toEqual(["Bia", "Zeca"]);
    expect(names({ unit: "u1", access: "nurse" })).toEqual(["Zeca"]);
    expect(accessOptions(team).map((o) => o.value)).toEqual(["nurse", "reception"]);
  });

  it("a página da lista volta para a última que existe quando a lista encolhe", () => {
    const list = Array.from({ length: 41 }, (_, i) => i);
    expect(staffPage(list, 1)).toMatchObject({ current: 1, last: 2, text: "Mostrando 21 a 40 de 41" });
    expect(staffPage(list, 9)).toMatchObject({ rows: [40], current: 2, text: "Mostrando 41 a 41 de 41" });
    expect(staffPage([], 3)).toMatchObject({ rows: [], current: 0, last: 0 });
  });

  it("RN-PERF-04: o gerente não muda a si mesmo nem quem também trabalha fora das unidades dele", () => {
    const manager = { unitLinks: [], roles: [{ role: "unit_manager" as const, unitId: "u1" }] };
    const at = (...ids: string[]) => ({
      unitLinks: ids.map((unitId) => ({ unitId, occupation: "nurse" as const })),
      roles: [],
    });
    expect([
      canRegister(manager, at("u1")),
      canRegister(manager, at("u1", "u2")),
      canRegister(manager, manager),
    ]).toEqual([true, false, false]);
  });

  it("a busca acha pelo nome sem acento e pelo login", () => {
    const people = [
      { name: "Técnica de Enfermagem", login: "tecnica" },
      { name: "Médico Exemplo", login: "medico" },
    ];
    expect(searchStaff(people, "tecnica").map((p) => p.login)).toEqual(["tecnica"]);
    expect(searchStaff(people, "MEDICO").map((p) => p.login)).toEqual(["medico"]);
    expect(searchStaff(people, "  ")).toHaveLength(2);
  });

  it("as iniciais do avatar", () => {
    expect(initials("Gerente Exemplo")).toBe("GE");
    expect(initials("Ana")).toBe("A");
  });
});

describe("lista de sessões do dia", () => {
  it("o título do dia e a troca de dia, virando o mês e o ano", () => {
    expect(dayTitle("2026-12-21")).toBe("Segunda-feira, 21 de dezembro de 2026");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("as vagas: lotada quando todas foram tomadas; sem limite conta os inscritos", () => {
    expect(slotsForList({ taken: 12, slots: 12 })).toEqual({ text: "12 de 12", full: true });
    expect(slotsForList({ taken: 2, slots: 10 })).toEqual({ text: "2 de 10", full: false });
    expect(slotsForList({ taken: 1, slots: null })).toEqual({ text: "1 inscrito", full: false });
  });
});
