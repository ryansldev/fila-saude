import type { Event } from "@fila-saude/domain";
import { hoursChangedText, hourText, noticeTarget, noticeText } from "infra/notices/outbox";
import { describe, expect, it } from "vitest";

describe("o item da fila na chave do aviso", () => {
  it("'sua vez' e rechamada: o item chamado", () => {
    expect(noticeTarget("sua_vez:item-1:1700000000000")).toEqual({ kind: "call", item: "item-1" });
    expect(noticeTarget("rechamada:item-2:1700000000000")).toEqual({ kind: "call", item: "item-2" });
  });

  it("'venha agora' e 'perdeu a vez': o item e a fila em que ele espera", () => {
    expect(noticeTarget("perdeu_a_vez:item-1:care:5")).toEqual({ kind: "waiting", item: "item-1", queueId: "care" });
    expect(noticeTarget("venha_agora:item-1:triage:1700000000000")).toEqual({
      kind: "waiting",
      item: "item-1",
      queueId: "triage",
    });
  });

  it("outras chaves: nenhum", () => {
    expect(noticeTarget("teste:123")).toBeNull();
    expect(noticeTarget("pulado:item-1:1")).toBeNull();
    // O "saia de casa" saiu com o aviso único (AD-080).
    expect(noticeTarget("saia_de_casa:item-1:care")).toBeNull();
    expect(noticeTarget("fila_aberta:item-1")).toBeNull();
    expect(noticeTarget("pausa_antes:item-1:care:e1:7")).toEqual({ kind: "present", item: "item-1", queueId: "care" });
  });
});

describe("textos dos avisos da fila (AD-076)", () => {
  const ctx = { unit: "UBS Centro", ticket: "A12", station: () => "Consultório 1", time: () => "13h32" };
  // O "venha agora" diz a hora de chegar: a hora do aviso mais o prazo (1 + 30 min) vira "10h30".
  const at = (ms: number) => (ms === 1 + 30 * 60_000 ? "10h30" : "?");
  const come = { ...ctx, time: at };
  const ev = (kind: Event["kind"], data: Record<string, unknown>): Event =>
    ({ kind, itemId: "item-1", entryId: "ent-1", data }) as Event;

  it("'venha agora' diz o prazo para chegar e que, sem chegar, perde a vez", () => {
    expect(noticeText(ev("come_now", { queueId: "care", at: 1, deadlineMin: 30 }), come)?.body).toBe(
      "você é o próximo na UBS Centro. chegue até 10h30 e leia o QR da TV, senão perde a vez.",
    );
  });

  it("AD-080: o 'venha agora' antes de ser o próximo diz quanto falta para a vez", () => {
    expect(noticeText(ev("come_now", { queueId: "care", at: 1, deadlineMin: 30, minutes: 20 }), come)?.body).toBe(
      "faltam cerca de 20 min para a sua vez na UBS Centro. chegue até 10h30 e leia o QR da TV, senão perde a vez.",
    );
    expect(
      noticeText(ev("come_now", { queueId: "care", at: 1, deadlineMin: 30, minutes: 20, losesTurn: false }), come)
        ?.body,
    ).toBe("faltam cerca de 20 min para a sua vez na UBS Centro. chegue até 10h30 e leia o QR da TV.");
    expect(noticeText(ev("come_now", { queueId: "care", at: 1, deadlineMin: 30, minutes: 0 }), come)?.body).toBe(
      "você é o próximo na UBS Centro. chegue até 10h30 e leia o QR da TV, senão perde a vez.",
    );
  });

  it("'venha agora' para urgência confirmada não diz que perde a vez", () => {
    expect(noticeText(ev("come_now", { queueId: "care", at: 1, deadlineMin: 30, losesTurn: false }), come)?.body).toBe(
      "você é o próximo na UBS Centro. chegue até 10h30 e leia o QR da TV.",
    );
  });

  it("1º 'não compareceu': a vez fica guardada; 2º: sai da fila", () => {
    expect(noticeText(ev("skipped", { skips: 1, for: "present", at: 1 }), ctx)?.body).toBe(
      "você continua na fila, logo depois dos próximos. fique de olho na TV.",
    );
    expect(noticeText(ev("skipped", { skips: 2, for: "left_queue", at: 1 }), ctx)?.body).toBe(
      "você saiu da fila de hoje. se estiver na unidade, fale com a recepção.",
    );
  });

  it("'perdeu a vez': o prazo acabou e, se vier, vai para o fim da fila", () => {
    const t = noticeText(ev("turn_lost", { queueId: "care", at: 9, comeNowAt: 5 }), ctx);
    expect(t).toEqual({
      kind: "turn_lost",
      key: "perdeu_a_vez:item-1:care:5",
      title: "você perdeu a vez",
      body: "o prazo para chegar na UBS Centro acabou. se ainda vier, leia o QR da TV: você vai para o fim da fila.",
    });
  });
});

describe("justificativa da pausa antes da vez (opção C)", () => {
  const ctx = { unit: "UBS Centro", ticket: "A12", station: () => "Consultório 2", time: () => "13h32" };
  const ev = (data: Record<string, unknown>): Event =>
    ({ kind: "turn_after_pause", itemId: "item-1", entryId: "ent-1", stationId: "e1", data }) as Event;

  it("com volta: a sua vez vem logo na volta, com a hora e as prioridades da lei (OC8)", () => {
    const t = noticeText(ev({ until: 1, at: 7, queueId: "care", first: true }), ctx);
    expect(t).toEqual({
      kind: "turn_after_pause",
      key: "pausa_antes:item-1:care:e1:7",
      title: "consultório 2 entrou em pausa",
      body: "a equipe precisou pausar antes de chamar você. a sua vez vem logo na volta, às 13h32, respeitando as prioridades da lei. se precisar sair, esteja de volta até esse horário. obrigado pela paciência.",
    });
  });

  it("com mais gente na mesma situação, não promete que é a primeira", () => {
    expect(noticeText(ev({ until: 1, at: 7, queueId: "care", first: false }), ctx)?.body).toBe(
      "a equipe precisou pausar antes de chamar você. você não perdeu o lugar: quem chegou no prazo é atendido primeiro na volta, às 13h32. se precisar sair, esteja de volta até esse horário. obrigado pela paciência.",
    );
  });

  it("sem volta: avisamos quando for a hora", () => {
    expect(noticeText(ev({ until: null, at: 7, queueId: "care", first: true }), ctx)?.body).toBe(
      "a equipe precisou pausar antes de chamar você. a sua vez vem logo quando o atendimento voltar, respeitando as prioridades da lei. avisamos por aqui quando for a hora. obrigado pela paciência.",
    );
  });

  it("a hora no fuso da unidade", () => {
    expect(hourText(Date.UTC(2026, 10, 12, 16, 32), "America/Sao_Paulo")).toBe("13h32");
    expect(hourText(Date.UTC(2026, 10, 12, 10, 5), "America/Sao_Paulo")).toBe("7h05");
    // Na hora cheia, como o app: "10h", não "10h00".
    expect(hourText(Date.UTC(2026, 10, 12, 13, 0), "America/Sao_Paulo")).toBe("10h");
  });
});

describe("HF3: o horário da sessão mudou", () => {
  const TZ = "America/Sao_Paulo";
  // Quinta, 03/12/2026: 08:00 às 12:30 e 13:30 às 17:00 em Brasília.
  const at = (h: number, m = 0) => Date.UTC(2026, 11, 3, h + 3, m);
  it("diz a unidade, o dia e as faixas novas, sem o serviço (RN-NOT-01); uma chave por versão da sessão", () => {
    const bands = [
      { start: at(8), end: at(12, 30) },
      { start: at(13, 30), end: at(17) },
    ];
    expect(
      hoursChangedText({ entryId: "en-1", sessionId: "s-1", version: 3 }, { unit: "UBS Centro", timeZone: TZ }, bands),
    ).toEqual({
      kind: "hours_changed",
      key: "horario:en-1:s-1:3",
      title: "o horário mudou",
      body: "UBS Centro, quinta-feira, 03/12: das 8h às 12h30 e 13h30 às 17h. abra o app para ver.",
    });
  });
});
