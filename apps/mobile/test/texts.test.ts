import type { MyEntry } from "@fila-saude/schemas/queue";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import {
  canCheckIn,
  cancellationNotice,
  cancellationText,
  entrySituation,
  entrySummary,
  errorMessage,
  errorNotice,
  nextStep,
  refusalNotice,
  type Situation,
  WORSENED_GUIDANCE,
} from "@/lib/texts";

const sit = (e: MyEntry) => entrySituation(e, 0);

const base: MyEntry = {
  entryId: "00000000-0000-4000-8000-000000000001",
  person: "Ana",
  state: "in_queue",
  queue: "Clínico",
  unit: "UBS Centro",
  session: null,
  ticket: "C-001",
  itemState: "remote",
  estimate: null,
  call: null,
  attendedRoom: null,
  pendingChecks: [],
  arrivalDeadline: null,
  callRound: null,
  confirmationDeadline: null,
  queueId: "00000000-0000-4000-8000-0000000000aa",
  unitId: "00000000-0000-4000-8000-0000000000bb",
  forMe: true,
  birthDate: "1990-05-05",
  refusalEnds: false,
  timeZone: "America/Sao_Paulo",
  canCancel: true,
  stage: "care",
  triaged: false,
  referred: false,
  referredOutside: null,
};

describe("AD-080: o 'venha agora' é o único aviso", () => {
  const coming = { ...base, arrivalDeadline: "2026-11-12T13:30:00.000Z" };

  it("diz até quando chegar; sem a hora (antes da varredura), que é o próximo", () => {
    const s = sit({ ...coming, estimate: { kind: "come_now" } });
    expect(nextStep(coming, s, 0)).toBe("venha agora: chegue até 10h30 e leia o QR da TV.");
    expect(nextStep(base, sit({ ...base, estimate: { kind: "come_now" } }), 0)).toBe(
      "venha agora. ao chegar, leia o QR da TV.",
    );
    expect(canCheckIn(s, "remote")).toBe(true);
  });

  it("UN3: passou do prazo, mas a vez ainda não chegou: venha o quanto antes, sem a hora que já passou", () => {
    const late = Date.parse("2026-11-12T13:31:00.000Z");
    const e = { ...coming, estimate: { kind: "position" as const, position: 2, minutes: 10 } };
    const s = entrySituation(e, late);
    expect(s).toEqual({ kind: "come", until: "10h30", overdue: true });
    expect(nextStep(e, s, late)).toBe("venha o quanto antes: o prazo passou, mas a sua vez ainda não chegou.");
    expect(entrySummary(e, s, late)).toMatchObject({ badge: "venha o quanto antes" });
  });

  it("com conferência pendente, segue 'passe na recepção', com a hora para chegar", () => {
    const e = {
      ...coming,
      pendingChecks: ["account"],
      estimate: { kind: "position" as const, position: 3, minutes: 20 },
    };
    const s = sit(e);
    expect(s).toEqual({ kind: "reception", until: "10h30" });
    expect(nextStep(e, s, 0)).toBe("venha agora: chegue até 10h30 e passe na recepção com um documento com foto.");
    // Com o prazo já passado (a vez ainda não chegou): venha o quanto antes, sem a hora velha.
    const lateAt = Date.parse("2026-11-12T13:31:00.000Z");
    const overdue = entrySituation(e, lateAt);
    expect(overdue).toEqual({ kind: "reception", overdue: true });
    expect(nextStep(e, overdue, lateAt)).toBe("venha o quanto antes e passe na recepção com um documento com foto.");
    // Em modo manual o prazo para: sem hora (RN-SES-05).
    expect(sit({ ...e, estimate: { kind: "manual_mode" } })).toEqual({ kind: "reception" });
    expect(nextStep(base, { kind: "reception" }, 0)).toBe(
      "passe na recepção com um documento com foto. só na primeira vez.",
    );
  });

  it("na unidade, o aviso de antes não vale mais", () => {
    expect(
      sit({ ...coming, itemState: "present", estimate: { kind: "position", position: 2, minutes: 5 } }),
    ).toMatchObject({ kind: "position", present: true });
  });

  it("AD-100: perdeu o 1º prazo: foi para o fim da fila e espera a última chamada, como diz o push", () => {
    const e = {
      ...base,
      callRound: "moved_to_end" as const,
      estimate: { kind: "position" as const, position: 6, minutes: 75 },
    };
    const s = sit(e);
    expect(s).toEqual({ kind: "lost" });
    expect(nextStep(e, s, 0)).toBe(
      "quando a vez chegar de novo, mandamos a última chamada. já está vindo? ao ler o QR, você entra no fim da fila.",
    );
    expect(entrySummary(e, s, 0)).toMatchObject({ badge: "fim da fila", tone: "red", inQueue: true });
    // Se já vier, faz o check-in (e fica no fim da fila).
    expect(canCheckIn(s, "remote")).toBe(true);
  });

  it("AD-100: no fim da fila sendo a próxima, antes da última chamada: não diz 'venha agora'", () => {
    const e = { ...base, callRound: "moved_to_end" as const, estimate: { kind: "come_now" as const } };
    expect(sit(e)).toEqual({ kind: "lost" });
  });

  it("AD-100: a última chamada diz a hora e que, sem vir, a pessoa sai da fila de hoje", () => {
    const e = { ...base, callRound: "last" as const, arrivalDeadline: "2026-11-12T13:30:00.000Z" };
    const s = sit(e);
    expect(s).toEqual({ kind: "come", until: "10h30", last: true });
    expect(nextStep(e, s, 0)).toBe("chegue até 10h30 e leia o QR da TV. se não vier, você sai da fila de hoje.");
    expect(entrySummary(e, s, 0)).toMatchObject({ badge: "última chamada", tone: "yellow", inQueue: true });
    // Com o relógio além da hora (antes de a API dizer "missed"), continua a última chamada.
    const late = entrySituation(e, Date.parse("2026-11-12T13:31:00.000Z"));
    expect(late).toEqual({ kind: "come", until: "10h30", overdue: true, last: true });
    expect(nextStep(e, late, 0)).toBe("chegue até 10h30 e leia o QR da TV. se não vier, você sai da fila de hoje.");
  });

  it("AD-100: não veio na última chamada: saiu da fila, já no prazo vencido e depois da varredura", () => {
    for (const e of [
      { ...base, callRound: "missed" as const },
      {
        ...base,
        callRound: "missed" as const,
        state: "closed_without_care" as const,
        itemState: "left_queue" as const,
      },
    ]) {
      const s = sit(e);
      expect(s).toEqual({ kind: "left", lastCall: true });
      expect(nextStep(e, s, 0)).toBe("o prazo da última chamada acabou. se estiver na unidade, fale com a recepção.");
      expect(canCheckIn(s, e.itemState)).toBe(false);
    }
    // Uma queda registrada depois anula a falta: remanejada, não "saiu da fila".
    const voided = {
      ...base,
      callRound: "missed" as const,
      state: "reassigned" as const,
      itemState: "left_queue" as const,
    };
    expect(sit(voided)).toEqual({ kind: "reassigned" });
  });

  it("em casa, antes do aviso: espera em casa", () => {
    const e = { ...base, estimate: { kind: "position" as const, position: 4, minutes: 40 } };
    expect(nextStep(e, sit(e), 0)).toBe("pode esperar em casa. avisamos a hora de sair.");
  });
});

describe("minha fila: estado de cada entrada, como no design do app", () => {
  it("posição em casa e na unidade; venha agora; sua vez com a sala", () => {
    expect(sit({ ...base, estimate: { kind: "position", position: 4, minutes: 12 } })).toEqual({
      kind: "position",
      position: 4,
      minutes: 12,
      present: false,
    });
    // AD-080: já recebeu o "venha agora" (o aviso único): a tela diz o mesmo, com a hora para chegar, mesmo
    // sem ser o próximo.
    const coming = { ...base, arrivalDeadline: "2026-11-12T13:30:00.000Z" };
    expect(sit({ ...coming, estimate: { kind: "position", position: 4, minutes: 12 } })).toEqual({
      kind: "come",
      until: "10h30",
    });
    expect(
      sit({ ...base, itemState: "present", estimate: { kind: "position", position: 2, minutes: 5 } }),
    ).toMatchObject({ kind: "position", present: true });
    expect(sit({ ...base, estimate: { kind: "come_now" } })).toEqual({ kind: "come" });
    expect(
      sit({
        ...base,
        itemState: "called",
        estimate: { kind: "called" },
        call: { room: "Sala 1", at: "2026-11-12T12:00:00.000Z" },
      }),
    ).toEqual({ kind: "turn", ticket: "C-001", room: "Sala 1" });
  });

  it("RN-FILA-05: QR recusado → passe na recepção, antes da posição", () => {
    expect(
      sit({ ...base, pendingChecks: ["account"], estimate: { kind: "position", position: 3, minutes: 9 } }),
    ).toEqual({
      kind: "reception",
    });
  });

  it("antes de abrir, reserva e lista; depois, atendido, remanejado e saiu", () => {
    const without = { ...base, ticket: null, itemState: null };
    expect(sit({ ...without, state: "confirmed" }).kind).toBe("confirmed");
    expect(sit({ ...without, state: "in_reserve" }).kind).toBe("reserve");
    expect(sit({ ...without, state: "waiting" }).kind).toBe("list");
    const planned = {
      id: base.entryId,
      start: "2026-11-13T10:00:00.000Z",
      end: "2026-11-13T20:00:00.000Z",
      breaks: [],
      state: "planned",
    };
    expect(sit({ ...base, session: planned, estimate: { kind: "awaiting_start" } }).kind).toBe("waiting");
    expect(sit({ ...base, state: "completed", itemState: "done_in_queue" }).kind).toBe("completed");
    expect(sit({ ...base, state: "reassigned", itemState: "reassigned" }).kind).toBe("reassigned");
    expect(sit({ ...base, state: "closed_without_care", itemState: "left_queue" }).kind).toBe("left");
  });

  it("mensagens de erro em minúsculas, como o resto do app", () => {
    expect(errorMessage(new ApiError(409, "duplicate"))).toBe("essa pessoa já está inscrita neste atendimento.");
    expect(errorMessage(new ApiError(0, "no_connection"))).toMatch(/^sem internet/);
    expect(errorMessage(new Error("x"))).toBe("não deu certo. tente de novo.");
    // RN-ID-04: o bloqueio do login dura 15 min; o limite de CPFs diz o que fazer (vem do servidor).
    expect(errorMessage(new ApiError(429, "login_locked", "Muitas tentativas. Espere 30 minutos."))).toBe(
      "muitas tentativas. espere 30 minutos.",
    );
    expect(errorMessage(new ApiError(429, "cpf_lookup_limit", "Muitas pessoas informadas em pouco tempo."))).toBe(
      "muitas pessoas informadas em pouco tempo.",
    );
  });
});

describe("aviso de erro na minha fila", () => {
  it("'sem internet' só quando a rede falha; outro erro diz o que houve", () => {
    expect(errorNotice(new ApiError(0, "no_connection"))).toEqual({
      title: "sem internet",
      text: "a sua posição volta a aparecer quando a conexão voltar.",
    });
    expect(errorNotice(new ApiError(401, "not_authenticated"))).toEqual({
      title: "não deu para atualizar",
      text: "sua sessão expirou. entre de novo.",
    });
    // Agenda e municípios não têm posição: o texto do "sem internet" é da tela.
    expect(errorNotice(new ApiError(0, "no_connection"), "confira a conexão e tente de novo.").text).toBe(
      "confira a conexão e tente de novo.",
    );
  });
});

describe("estados que não podem mentir para o paciente (revisão 2026-11-13)", () => {
  const NOW = Date.parse("2026-11-13T12:00:00.000Z"); // 9h em Brasília
  const session = (start: string, state = "planned") => ({
    id: "00000000-0000-4000-8000-000000000009",
    start,
    end: "2026-11-13T20:00:00.000Z",
    breaks: [],
    state,
  });
  const confirmed = { ...base, state: "confirmed", ticket: null, itemState: null };

  it("confirmada antes do início: a fila começa às 7h; depois do início, sem abrir: a unidade ainda não abriu", () => {
    expect(entrySituation({ ...confirmed, session: session("2026-11-13T13:00:00.000Z") }, NOW).kind).toBe("confirmed");
    expect(entrySituation({ ...confirmed, session: session("2026-11-13T10:00:00.000Z") }, NOW).kind).toBe("late");
  });

  it("RN-SES-05: em modo manual, o próximo passo é procurar a recepção (os avisos estão parados)", () => {
    const open = { ...base, session: session("2026-11-13T10:00:00.000Z", "open") };
    for (const present of [false, true]) {
      const sit = { kind: "no_estimate" as const, present, manual: true as const };
      expect(nextStep({ ...open, itemState: present ? "present" : "remote" }, sit, NOW)).toBe(
        "atendimento em modo manual. procure a recepção.",
      );
    }
  });

  it("o botão 'cheguei na unidade' em casa e na fila, também em modo manual (a unidade sem TV ainda tem QR)", () => {
    expect(canCheckIn({ kind: "come" }, "remote")).toBe(true);
    expect(canCheckIn({ kind: "no_estimate", present: false }, "remote")).toBe(true);
    expect(canCheckIn({ kind: "no_estimate", present: false, manual: true }, "remote")).toBe(true);
    expect(canCheckIn({ kind: "come" }, "present")).toBe(false);
    expect(canCheckIn({ kind: "reception" }, "remote")).toBe(false);
  });

  it("cancelada (pelo paciente, agendador ou recepção) nunca vira 'você foi chamado e não apareceu'", () => {
    expect(entrySituation({ ...base, state: "cancelled", itemState: "left_queue" }, NOW).kind).toBe("cancelled");
    expect(entrySituation({ ...base, state: "archived", itemState: null }, NOW).kind).toBe("cancelled");
  });

  it("fila aberta sem previsão não diz 'aguardando início'; modo manual tem tela própria", () => {
    const open = { ...base, session: session("2026-11-13T10:00:00.000Z", "open") };
    expect(entrySituation({ ...open, itemState: "present", estimate: { kind: "awaiting_start" } }, NOW)).toEqual({
      kind: "no_estimate",
      present: true,
    });
    // RN-SES-05: a unidade sem sinal (modo manual) manda procurar a recepção.
    expect(entrySituation({ ...open, estimate: { kind: "manual_mode" } }, NOW)).toEqual({
      kind: "no_estimate",
      present: false,
      manual: true,
    });
    expect(
      entrySituation(
        { ...base, session: session("2026-11-13T13:00:00.000Z"), estimate: { kind: "awaiting_start" } },
        NOW,
      ).kind,
    ).toBe("waiting");
  });

  it("alocada mostra a data marcada; chamado sem sala ainda é a vez", () => {
    expect(
      entrySituation(
        { ...base, state: "allocated", ticket: null, itemState: null, session: session("2026-11-20T13:00:00.000Z") },
        NOW,
      ).kind,
    ).toBe("allocated");
    expect(entrySituation({ ...base, itemState: "called", call: null }, NOW)).toEqual({
      kind: "turn",
      ticket: "C-001",
      room: null,
    });
  });
});

describe("minha fila clara: etapa, se já está na fila e o grupo (redesenho 2026-11-14)", () => {
  const NOW = Date.parse("2026-11-14T12:00:00.000Z");
  const today = {
    id: base.entryId,
    start: "2026-11-14T11:00:00.000Z",
    end: "2026-11-14T20:00:00.000Z",
    breaks: [],
    state: "open",
  };
  const tomorrow = {
    ...today,
    start: "2026-11-15T11:00:00.000Z",
    end: "2026-11-15T15:00:00.000Z",
    breaks: [],
    state: "planned",
  };
  const r = (en: MyEntry) => entrySummary(en, entrySituation(en, NOW), NOW);

  it("lista de espera e reserva: ainda NÃO está em fila nenhuma, grupo sem data", () => {
    const list = r({ ...base, state: "waiting", ticket: null, itemState: null });
    expect(list).toMatchObject({ inQueue: false, stage: 0, group: "no_date", badge: "lista de espera" });
    const reserve = r({ ...base, state: "in_reserve", ticket: null, itemState: null, session: tomorrow });
    expect(reserve).toMatchObject({ inQueue: false, stage: 0, group: "upcoming", badge: "na reserva" });
  });

  it("inscrito para amanhã: tem vaga mas ainda não está na fila; a fila de hoje é 'hoje'", () => {
    expect(r({ ...base, state: "confirmed", ticket: null, itemState: null, session: tomorrow })).toMatchObject({
      inQueue: false,
      stage: 1,
      group: "upcoming",
      badge: "inscrito",
    });
  });

  it("na fila em casa, na unidade e chamado: etapas 1, 2 e 3, grupo hoje", () => {
    const atHome = r({ ...base, session: today, estimate: { kind: "position", position: 3, minutes: 20 } });
    expect(atHome).toMatchObject({ inQueue: true, stage: 1, group: "today", badge: "na fila" });
    const inUnit = r({
      ...base,
      session: today,
      itemState: "present",
      estimate: { kind: "position", position: 1, minutes: 0 },
    });
    expect(inUnit).toMatchObject({ inQueue: true, stage: 2, badge: "na unidade" });
    const turn = r({ ...base, session: today, itemState: "called", call: { room: "Sala 1", at: today.start } });
    expect(turn).toMatchObject({ inQueue: true, stage: 3, badge: "sua vez" });
  });

  it("encerrados: atendido completa a trilha; cancelado e saiu não têm trilha", () => {
    expect(r({ ...base, session: today, state: "completed", itemState: "done_in_queue" })).toMatchObject({
      stage: 4,
      group: "closed",
    });
    expect(r({ ...base, state: "cancelled", itemState: null })).toMatchObject({ stage: null, group: "closed" });
  });

  it("remanejada: continua no serviço esperando nova data (não é encerrada)", () => {
    const rem = r({ ...base, session: today, state: "reassigned", itemState: "reassigned", ticket: null });
    expect(rem).toMatchObject({ inQueue: false, stage: 0, group: "no_date", badge: "nova data" });
  });
});

describe("faixa depois do 'não vou poder ir', pelo tipo da inscrição", () => {
  it("reserva, lista de espera e vaga", () => {
    expect(cancellationNotice({ kind: "reserve" })).toBe("você saiu da reserva.");
    expect(cancellationNotice({ kind: "list" })).toBe("você saiu da lista de espera.");
    expect(cancellationNotice({ kind: "confirmed" })).toBe("a vaga fica para outra pessoa.");
  });
});

describe("próximo passo, em uma frase (cartão, revisão 2026-11-14)", () => {
  const NOW = Date.parse("2026-11-14T12:00:00.000Z");
  const session = {
    id: base.entryId,
    start: "2026-11-14T17:00:00.000Z",
    end: "2026-11-14T21:00:00.000Z",
    breaks: [],
    state: "planned",
  };
  it("diz o que fazer agora, com o horário quando importa", () => {
    const signedUp = { ...base, state: "confirmed", ticket: null, itemState: null, session };
    expect(nextStep(signedUp, entrySituation(signedUp, NOW), NOW)).toBe(
      "a fila abre às 14h. até lá, pode esperar em casa.",
    );
    // No fuso da unidade: em Manaus (UTC−4) a mesma sessão abre às 13h, não às 14h de Brasília.
    const manaus = { ...signedUp, timeZone: "America/Manaus" };
    expect(nextStep(manaus, entrySituation(manaus, NOW), NOW)).toBe(
      "a fila abre às 13h. até lá, pode esperar em casa.",
    );
    const list = { ...base, state: "waiting", ticket: null, itemState: null };
    expect(nextStep(list, entrySituation(list, NOW), NOW)).toBe("a unidade vai marcar a data e te avisar.");
    const atHome = {
      ...base,
      session: { ...session, state: "open" },
      estimate: { kind: "position" as const, position: 3, minutes: 25 },
    };
    expect(nextStep(atHome, entrySituation(atHome, NOW), NOW)).toBe("pode esperar em casa. avisamos a hora de sair.");
  });
});

describe("triagem no app (fatia 3)", () => {
  const present = {
    ...base,
    itemState: "present" as const,
    estimate: { kind: "position" as const, position: 2, minutes: 5 },
  };

  it("RN-TRI-01/04: antes da triagem, 'primeiro a triagem'; depois, 'triagem feita'", () => {
    const before = { ...present, stage: "triage" as const };
    expect(nextStep(before, sit(before), 0)).toBe("você está na unidade. primeiro, a triagem: fique de olho na TV.");
    const after = { ...present, triaged: true };
    expect(nextStep(after, sit(after), 0)).toBe("triagem feita. agora, o atendimento: fique de olho na TV.");
    const atHome = {
      ...base,
      stage: "triage" as const,
      estimate: { kind: "position" as const, position: 3, minutes: 40 },
    };
    expect(nextStep(atHome, sit(atHome), 0)).toBe("pode esperar em casa. avisamos a hora de sair.");
  });

  it("H2: encaminhado à emergência não é 'atendimento concluído'", () => {
    const ref = {
      ...base,
      state: "completed",
      itemState: "done_in_queue" as const,
      stage: "triage" as const,
      referred: true,
    };
    expect(sit(ref)).toEqual({ kind: "referred" });
    expect(nextStep(ref, sit(ref), 0)).toBe(
      "a enfermagem encaminhou você para a emergência. siga a orientação da equipe.",
    );
    expect(entrySummary(ref, sit(ref), 0)).toMatchObject({ badge: "emergência", tone: "red", inQueue: false });
  });

  it("RN-CHAM-04: encaminhado para fora: o selo, para onde e que saiu da fila; vermelho só no SAMU", () => {
    const out = (kind: "hospital" | "caps" | "other" | "samu", place: string | null) => ({
      ...base,
      unit: "UBS Centro",
      state: "completed",
      itemState: "done_in_queue" as const,
      referredOutside: { kind, place },
    });
    const hosp = out("hospital", "Trauma");
    expect(sit(hosp)).toEqual({ kind: "referred_outside", outside: { kind: "hospital", place: "Trauma" } });
    expect(nextStep(hosp, sit(hosp), 0)).toBe(
      "o médico encaminhou você para o hospital (pronto-socorro): Trauma. você saiu da fila da UBS Centro.",
    );
    expect(entrySummary(hosp, sit(hosp), 0)).toMatchObject({ badge: "encaminhado", tone: "yellow", group: "closed" });
    const caps = out("caps", null);
    expect(nextStep(caps, sit(caps), 0)).toBe(
      "o médico encaminhou você para o CAPS (saúde mental). você saiu da fila da UBS Centro.",
    );
    const other = out("other", "Policlínica Regional");
    expect(nextStep(other, sit(other), 0)).toBe(
      "o médico encaminhou você para Policlínica Regional. você saiu da fila da UBS Centro.",
    );
    const samu = out("samu", null);
    expect(nextStep(samu, sit(samu), 0)).toBe(
      "o médico pediu sua remoção pelo samu. fique na unidade: a equipe acompanha você até a ambulância. você saiu da fila da UBS Centro.",
    );
    expect(entrySummary(samu, sit(samu), 0)).toMatchObject({ badge: "remoção pelo samu", tone: "red" });
  });

  it("RN-PIORA-01 (H6): presente não refaz o questionário; a orientação é avisar no local e o 192", () => {
    expect(WORSENED_GUIDANCE).toMatch(/recepção ou a enfermagem/);
    expect(WORSENED_GUIDANCE).toMatch(/192/);
  });
});

describe("depois de recusar a data", () => {
  it("na lista de novo ou pedido encerrado, conforme a resposta da API", () => {
    expect(refusalNotice("waiting")).toBe("a vaga fica para outra pessoa. você continua na lista de espera.");
    expect(refusalNotice("reassigned")).toBe("a vaga fica para outra pessoa. você continua na lista de espera.");
    expect(refusalNotice("cancelled")).toBe(
      "a vaga fica para outra pessoa. como já era a segunda data recusada, o pedido foi encerrado. se ainda precisar, fale com a unidade.",
    );
  });
});

describe("cancelar: o que o botão diz e o que acontece", () => {
  it("alocada: sair da lista encerra o pedido; recusar só a data é o outro botão", () => {
    expect(cancellationText({ kind: "allocated" } as Situation)).toEqual({
      button: "sair da lista de espera",
      effect: "você sai da lista de espera.",
      hint: 'se só esta data não dá, toque em "não posso nesta data": você continua na lista.',
    });
  });
  it("na lista e na reserva, e quem tem a vaga do dia", () => {
    expect(cancellationText({ kind: "list" } as Situation)).toMatchObject({
      button: "sair da lista de espera",
      effect: "você sai da lista de espera.",
    });
    expect(cancellationText({ kind: "reserve" } as Situation)).toMatchObject({
      button: "não vou poder ir",
      effect: "você sai da reserva.",
    });
    expect(cancellationText({ kind: "waiting" } as Situation)).toEqual({
      button: "não vou poder ir",
      effect: "você perde esta vaga.",
      hint: "para outro dia, faça uma nova inscrição.",
    });
  });
});

describe("mensagens de erro no estilo do app (minúsculas)", () => {
  it("o texto do app vem primeiro; sem ele, o da API com a primeira letra minúscula", () => {
    expect(errorMessage(new ApiError(400, "invalid_qr", "QR vencido. Leia de novo o QR da unidade."))).toBe(
      "QR vencido. leia de novo o QR da unidade.",
    );
    expect(errorMessage(new ApiError(409, "session_closed", "Este atendimento já terminou."))).toBe(
      "este atendimento já foi encerrado.",
    );
    expect(errorMessage(new ApiError(409, "entry_closed"))).toBe(
      "a triagem deste atendimento fechou e ninguém novo entra por enquanto. tente de novo mais tarde ou escolha outro atendimento.",
    );
    expect(errorMessage(new ApiError(409, "limit_per_account", "Uma conta põe até 5 pessoas."))).toBe(
      "uma conta põe até 5 pessoas.",
    );
  });
});

describe("pausa da estação no app (RN-EST-06, fatia 4 da pausa)", () => {
  const MIN = 60_000;
  // 12:32 em Brasília.
  const T = Date.UTC(2026, 10, 25, 15, 32);
  const paused = (from: number, until: number | null, extra: Partial<MyEntry> = {}): MyEntry => ({
    ...base,
    ...extra,
    estimate: { kind: "position", position: 5, minutes: 70, pause: { from, until } },
  });

  it("em pausa: o título diz a volta (ou que não tem hora); sem hora de volta, não há tempo", () => {
    expect(entrySituation(paused(T - 10 * MIN, T + 60 * MIN), T)).toMatchObject({
      kind: "position",
      position: 5,
      minutes: 70,
      pause: { title: "pausa, volta às 13h32", noReturn: false },
    });
    expect(entrySituation(paused(T - 10 * MIN, null), T)).toMatchObject({
      pause: { title: "pausa por tempo indeterminado", noReturn: true },
    });
  });

  it("PM2: a pausa à frente não aparece; sem hora de volta, o tempo vai até ela começar (RV-PM2)", () => {
    const withBack = paused(T + 30 * MIN, T + 90 * MIN);
    const s1 = entrySituation(withBack, T);
    expect(s1).toMatchObject({ kind: "position", minutes: 70 });
    expect(s1).not.toHaveProperty("pause");
    expect(entrySummary(withBack, s1, T)).toMatchObject({ badge: "na fila" });
    expect(nextStep(withBack, s1, T)).toBe("pode esperar em casa. avisamos a hora de sair.");
    const noBack = paused(T + 30 * MIN, null);
    const s2 = entrySituation(noBack, T);
    expect(s2).not.toHaveProperty("pause");
    expect(s2).toMatchObject({ kind: "position", minutes: 30, pauseAhead: true });
    expect(nextStep(noBack, s2, T)).toBe("pode esperar em casa. avisamos a hora de sair.");
  });

  it("RV-PM2: sem hora de volta, o tempo é o até a pausa começar (nunca menos de 1 min)", () => {
    const at = (from: number, minutes: number): MyEntry => ({
      ...base,
      estimate: { kind: "position", position: 2, minutes, pause: { from, until: null } },
    });
    // A fila daria 10 min, mas a pausa sem fim começa em 30: o app diz 30, o tempo até ela.
    expect(entrySituation(at(T + 30 * MIN, 10), T)).toMatchObject({ minutes: 30 });
    expect(entrySituation(at(T + 20_000, 40), T)).toMatchObject({ minutes: 1 });
  });

  it("RV-PM2: pausa pendente sem hora de volta não vira '0 min' (ela começa quando o atendimento acabar)", () => {
    const pending: MyEntry = {
      ...base,
      estimate: {
        kind: "position",
        position: 3,
        minutes: 40,
        pause: { from: T - 5 * MIN, until: null, pending: true },
      },
    };
    expect(entrySituation(pending, T)).toMatchObject({ minutes: 40, pauseAhead: true });
  });

  it("PM2: a pausa pendente (a sala ainda atende antes de pausar) não aparece; o tempo já a soma", () => {
    const pending: MyEntry = {
      ...base,
      estimate: { kind: "position", position: 1, minutes: 30, pause: { from: T, until: T + 30 * MIN, pending: true } },
    };
    const s = entrySituation(pending, T);
    expect(s).not.toHaveProperty("pause");
    expect(s).toMatchObject({ pauseAhead: true });
  });

  it("a pausa antes da vez (com a justificativa) aparece mesmo pendente (outra sala ainda atende)", () => {
    const held: MyEntry = {
      ...base,
      itemState: "present",
      estimate: {
        kind: "position",
        position: 1,
        minutes: 30,
        pause: { from: T - MIN, until: T + 30 * MIN, beforeTurn: true, pending: true },
      },
    };
    expect(entrySituation(held, T)).toMatchObject({ pause: { beforeTurn: true } });
  });

  it("em pausa, o selo é 'em pausa' (amarelo); o próximo passo diz quando avisamos", () => {
    const withBack = paused(T - 10 * MIN, T + 60 * MIN);
    const s1 = entrySituation(withBack, T);
    expect(entrySummary(withBack, s1, T)).toMatchObject({ badge: "em pausa", tone: "yellow", stage: 1 });
    expect(nextStep(withBack, s1, T)).toBe("pode esperar em casa. avisamos a hora de sair.");
    const noBack = paused(T - 10 * MIN, null);
    expect(nextStep(noBack, entrySituation(noBack, T), T)).toBe("sem hora de volta: avisamos quando a fila andar.");
    // AD-080: o "venha agora" não tem volta: a pausa não muda o que a pessoa a caminho faz (chegar no prazo).
    const left = paused(T - 10 * MIN, null, { arrivalDeadline: new Date(T + 20 * MIN).toISOString() });
    const s2 = entrySituation(left, T);
    expect(s2).toMatchObject({ kind: "come" });
    expect(entrySummary(left, s2, T)).toMatchObject({ badge: "venha agora" });
    // Na unidade, segue "na unidade": a pessoa já está lá.
    const present = paused(T - 10 * MIN, null, { itemState: "present" });
    expect(entrySummary(present, entrySituation(present, T), T)).toMatchObject({ badge: "na unidade" });
  });

  it("opção C: na unidade, com a justificativa, a pausa antes da vez e quando é a vez", () => {
    const held = (until: number | null): MyEntry => ({
      ...base,
      itemState: "present",
      estimate: {
        kind: "position",
        position: 1,
        minutes: 60,
        pause: { from: T - MIN, until, beforeTurn: true, alone: true },
      },
    });
    const withBack = held(T + 60 * MIN);
    const s1 = entrySituation(withBack, T);
    expect(s1).toMatchObject({ pause: { beforeTurn: true, back: "13h32" } });
    expect(entrySummary(withBack, s1, T)).toMatchObject({ badge: "na unidade" });
    expect(nextStep(withBack, s1, T)).toBe(
      "a equipe precisou fazer uma pausa antes de chamar você. você não perdeu o lugar: a sua vez vem logo na volta, às 13h32, respeitando as prioridades da lei. se precisar sair, esteja de volta até esse horário. obrigado pela paciência.",
    );
    // Com outra pessoa segurada pela pausa na etapa, não promete que vem logo, mesmo em 1º (o mesmo que o push).
    const second: MyEntry = {
      ...withBack,
      estimate: {
        kind: "position",
        position: 1,
        minutes: 70,
        pause: { from: T - MIN, until: T + 60 * MIN, beforeTurn: true },
      },
    };
    expect(nextStep(second, entrySituation(second, T), T)).toBe(
      "a equipe precisou fazer uma pausa antes de chamar você. você não perdeu o lugar: quem chegou no prazo é atendido primeiro na volta, às 13h32. se precisar sair, esteja de volta até esse horário. obrigado pela paciência.",
    );
    const noBack = held(null);
    expect(nextStep(noBack, entrySituation(noBack, T), T)).toBe(
      "a equipe precisou fazer uma pausa antes de chamar você. você não perdeu o lugar: a sua vez vem logo quando o atendimento voltar, respeitando as prioridades da lei. avisamos por aqui quando for a hora. obrigado pela paciência.",
    );
  });
});
