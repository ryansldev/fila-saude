import type { MyEntry } from "@fila-saude/schemas/queue";
import { describe, expect, it } from "vitest";
import { dayPath, queueFooter, queueHighlight, ticketBand, waitFigure } from "@/lib/queue";
import { entrySituation } from "@/lib/texts";

const base: MyEntry = {
  entryId: "00000000-0000-4000-8000-000000000001",
  person: "Bruno",
  state: "in_queue",
  queue: "Curativos",
  unit: "UBS Centro",
  session: {
    id: "00000000-0000-4000-8000-000000000002",
    start: "2026-11-14T11:00:00.000Z",
    end: "2026-11-14T15:00:00.000Z",
    breaks: [],
    state: "open",
  },
  ticket: "V-002",
  itemState: "remote",
  estimate: { kind: "position", position: 3, minutes: 20 },
  call: null,
  attendedRoom: null,
  pendingChecks: [],
  arrivalDeadline: null,
  callRound: null,
  confirmationDeadline: null,
  queueId: "00000000-0000-4000-8000-0000000000aa",
  unitId: "00000000-0000-4000-8000-0000000000bb",
  forMe: true,
  birthDate: "1992-08-15",
  refusalEnds: false,
  timeZone: "America/Sao_Paulo",
  canCancel: true,
  stage: "care",
  triaged: false,
  referred: false,
  referredOutside: null,
};
const SESSION_PLANNED = {
  id: "00000000-0000-4000-8000-000000000002",
  start: "2026-11-14T13:00:00.000Z",
  end: "2026-11-14T15:00:00.000Z",
  breaks: [],
  state: "planned",
};
const NOW = Date.parse("2026-11-14T12:00:00.000Z");
const path = (en: MyEntry) => dayPath(en, entrySituation(en, NOW));
const band = (en: MyEntry) => ticketBand(en, entrySituation(en, NOW));
const footer = (en: MyEntry) => queueFooter(en, entrySituation(en, NOW));
const highlight = (en: MyEntry) => queueHighlight(en, entrySituation(en, NOW));

describe("tela da fila: o caminho do dia (A + C)", () => {
  const ATTENDANCE = { title: "atendimento", detail: "quando chamarem a senha na TV" };
  it("sem triagem: a inscrição feita e, depois do bilhete, o atendimento", () => {
    expect(path(base)).toEqual({ done: ["inscrição feita"], next: [ATTENDANCE] });
    // Na unidade, o caminho é o mesmo: a faixa do bilhete é que muda.
    expect(path({ ...base, itemState: "present" })).toEqual({ done: ["inscrição feita"], next: [ATTENDANCE] });
  });

  it("com triagem: na triagem, a consulta vem depois; triada, a consulta é quando chamarem", () => {
    const inTriage = { ...base, stage: "triage" as const };
    expect(path(inTriage)).toEqual({
      done: ["inscrição feita"],
      next: [{ title: "consulta", detail: "depois da triagem" }],
    });
    expect(path({ ...base, triaged: true })).toEqual({
      done: ["inscrição feita", "triagem feita"],
      next: [{ title: "consulta", detail: "quando chamarem a senha na TV" }],
    });
  });

  it("na vez do atendimento não há próxima etapa; na vez da triagem, a consulta continua", () => {
    const turn = { ...base, itemState: "called" as const, call: { room: "Sala 1", at: "" } };
    expect(path(turn)).toEqual({ done: ["inscrição feita"], next: [] });
    expect(path({ ...turn, stage: "triage" as const }).next).toEqual([
      { title: "consulta", detail: "depois da triagem" },
    ]);
  });

  it("antes da fila abrir, o atendimento é a próxima; atendido, tudo feito", () => {
    const signedUp = {
      ...base,
      state: "confirmed",
      ticket: null,
      itemState: null,
      estimate: null,
      session: SESSION_PLANNED,
    };
    expect(path(signedUp)).toEqual({ done: ["inscrição feita"], next: [ATTENDANCE] });
    const attended = { ...base, state: "completed", itemState: "done_in_queue" as const };
    expect(path(attended)).toEqual({ done: ["inscrição feita", "atendimento feito"], next: [] });
  });

  it("encerrado sem atendimento (cancelado, encaminhado) não tem caminho", () => {
    expect(path({ ...base, state: "cancelled", itemState: null })).toEqual({ done: [], next: [] });
    expect(path({ ...base, state: "completed", itemState: "done_in_queue", referred: true })).toEqual({
      done: [],
      next: [],
    });
  });
});

describe("tela da fila: a faixa do bilhete e o botão do rodapé", () => {
  it("em casa, azul; na triagem, diz a triagem; na unidade, verde", () => {
    expect(band(base)).toEqual({ text: "você está na fila", tone: "blue", icon: "home" });
    expect(band({ ...base, stage: "triage" })).toEqual({ text: "na fila da triagem", tone: "blue", icon: "home" });
    expect(band({ ...base, itemState: "present" })).toEqual({
      text: "você está na unidade",
      tone: "green",
      icon: "unit",
    });
  });

  it("a vez, o fim e o venha agora", () => {
    const turn = { ...base, itemState: "called" as const, call: { room: "Sala 1", at: "" } };
    expect(band(turn)).toEqual({ text: "é a sua vez: sala 1", tone: "green", icon: "unit" });
    expect(band({ ...base, state: "completed", itemState: "done_in_queue" })).toMatchObject({
      text: "atendimento concluído",
      tone: "green",
    });
    expect(band({ ...base, estimate: { kind: "come_now" } })).toMatchObject({ text: "venha agora!", tone: "blue" });
    expect(band({ ...base, state: "cancelled", itemState: null })).toMatchObject({
      text: "inscrição cancelada",
      tone: "gray",
    });
  });

  it("o rodapé: em casa ler o QR; na recepção ler de novo; na unidade, nada", () => {
    expect(footer(base)).toBe("qr");
    expect(footer({ ...base, pendingChecks: ["account"] })).toBe("qr_again");
    expect(footer({ ...base, itemState: "present" })).toBeNull();
    // Data marcada esperando a resposta: confirmar, como no bilhete da aba "hoje".
    expect(
      footer({
        ...base,
        state: "allocated",
        ticket: null,
        itemState: null,
        estimate: null,
        session: SESSION_PLANNED,
        confirmationDeadline: "2026-11-14T12:30:00.000Z",
      }),
    ).toBe("confirm");
    expect(
      footer({ ...base, state: "confirmed", ticket: null, itemState: null, estimate: null, session: SESSION_PLANNED }),
    ).toBeNull();
  });
});

describe("tela da fila: o destaque (senha grande)", () => {
  it("na fila: senha, posição e tempo", () => {
    expect(highlight(base)).toEqual({ tone: "blue", label: "sua senha", ticket: "V-002", position: 3, minutes: 20 });
  });

  it("é a sua vez: verde, com a sala", () => {
    const turn = { ...base, itemState: "called" as const, call: { room: "Sala 1", at: "" } };
    expect(queueHighlight(base, { kind: "come", overdue: true })).toMatchObject({ label: "venha o quanto antes" });
    // AD-100: a última chamada vence o "venha o quanto antes".
    expect(queueHighlight(base, { kind: "come", until: "11h30", last: true })).toMatchObject({
      label: "última chamada!",
    });
    // Perdeu a vez: a senha continua (vale para o check-in, no fim da fila).
    expect(queueHighlight(base, { kind: "lost" })).toEqual({
      tone: "red",
      label: "você foi para o fim da fila",
      ticket: base.ticket,
    });
    expect(highlight(turn)).toEqual({ tone: "green", label: "é a sua vez!", ticket: "V-002", room: "sala 1" });
  });

  it("venha agora e recepção: amarelo", () => {
    expect(highlight({ ...base, estimate: { kind: "come_now" } })).toMatchObject({
      tone: "yellow",
      label: "venha agora",
    });
    expect(highlight({ ...base, pendingChecks: ["account"] })).toMatchObject({
      tone: "yellow",
      label: "mostre na recepção",
    });
  });

  it("sem senha ainda: diz quando ela sai", () => {
    const signedUp = {
      ...base,
      state: "confirmed",
      ticket: null,
      itemState: null,
      estimate: null,
      session: SESSION_PLANNED,
    };
    expect(highlight(signedUp)).toEqual({ tone: "gray", label: "a senha sai quando a fila abrir", ticket: null });
  });
});

describe("tela da fila em pausa (RN-EST-06)", () => {
  it("o destaque diz a pausa; sem hora de volta, sem tempo", () => {
    const at = (until: number | null): MyEntry => ({
      ...base,
      estimate: { kind: "position", position: 3, minutes: 50, pause: { from: NOW - 60_000, until } },
    });
    expect(highlight(at(NOW + 3_600_000))).toEqual({
      tone: "yellow",
      label: "pausa, volta às 10h",
      ticket: "V-002",
      position: 3,
      minutes: 50,
      paused: true,
    });
    expect(highlight(at(null))).toEqual({
      tone: "yellow",
      label: "pausa por tempo indeterminado",
      ticket: "V-002",
      position: 3,
      paused: true,
    });
  });

  it("PM2: a pausa à frente não aparece no destaque; o tempo já a soma, e sem hora de volta não há previsão", () => {
    const ahead = (until: number | null): MyEntry => ({
      ...base,
      estimate: { kind: "position", position: 1, minutes: 60, pause: { from: NOW + 600_000, until } },
    });
    expect(highlight(ahead(NOW + 3_600_000))).toEqual({
      tone: "blue",
      label: "sua senha",
      ticket: "V-002",
      position: 1,
      minutes: 60,
      ahead: true,
    });
    expect(waitFigure(highlight(ahead(NOW + 3_600_000)))).toEqual({ value: "~60 min", legend: "para a sua vez" });
    // Sem hora de volta (RV-PM2): o tempo até a pausa começar (10 min).
    const noBack = highlight(ahead(null));
    expect(noBack).toEqual({
      tone: "blue",
      label: "sua senha",
      ticket: "V-002",
      position: 1,
      minutes: 10,
      ahead: true,
    });
    expect(waitFigure(noBack)).toEqual({ value: "~10 min", legend: "para a sua vez" });
  });

  it("o número do tempo: sem hora de volta, sem previsão; em pausa, o tempo mesmo no 1º lugar", () => {
    expect(waitFigure({ tone: "yellow", label: "", ticket: "V", position: 5, paused: true })).toEqual({
      value: "sem previsão",
      legend: "a pausa não tem hora de volta",
    });
    expect(waitFigure({ tone: "yellow", label: "", ticket: "V", position: 1, minutes: 60, paused: true })).toEqual({
      value: "~60 min",
      legend: "para a sua vez",
    });
    // Sem pausa, como antes.
    expect(waitFigure({ tone: "blue", label: "", ticket: "V", position: 1, minutes: 0 })).toEqual({
      value: "já já",
      legend: "você é o próximo",
    });
    expect(waitFigure({ tone: "blue", label: "", ticket: "V", position: 3, minutes: 20 })).toEqual({
      value: "~20 min",
      legend: "para a sua vez",
    });
  });
});

describe("RN-CHAM-04: encaminhado para fora na tela da fila", () => {
  it("sem caminho, a senha riscada e a faixa com o selo", () => {
    const en = {
      ...base,
      state: "completed",
      itemState: "done_in_queue" as const,
      referredOutside: { kind: "upa" as const, place: null },
    };
    const s = { kind: "referred_outside" as const, outside: en.referredOutside };
    expect(path(en)).toEqual({ done: [], next: [] });
    expect(queueHighlight(en, s)).toMatchObject({ label: "encaminhado", tone: "yellow", struck: true });
    expect(ticketBand(en, s)).toEqual({ text: "encaminhado", tone: "yellow", icon: "home" });
  });
});
