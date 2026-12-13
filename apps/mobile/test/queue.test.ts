import type { MyEntry } from "@fila-saude/schemas/queue";
import { describe, expect, it } from "vitest";
import { queueHighlight, queueSteps, waitFigure } from "@/lib/queue";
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
  pendingChecks: [],
  arrivalDeadline: null,
  turnLost: false,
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
};
const SESSION_PLANNED = {
  id: "00000000-0000-4000-8000-000000000002",
  start: "2026-11-14T13:00:00.000Z",
  end: "2026-11-14T15:00:00.000Z",
  breaks: [],
  state: "planned",
};
const NOW = Date.parse("2026-11-14T12:00:00.000Z");
const steps = (en: MyEntry) => queueSteps(en, entrySituation(en, NOW)).map((p) => `${p.id}:${p.state}`);
const highlight = (en: MyEntry) => queueHighlight(en, entrySituation(en, NOW));

describe("tela da fila: linha do tempo", () => {
  it("sem triagem: inscrição, em casa, na unidade, atendimento; em casa é a etapa de agora", () => {
    expect(steps(base)).toEqual(["sign_up:done", "home:current", "unit:future", "care:future"]);
  });

  it("na unidade e chamado na sala", () => {
    const present = {
      ...base,
      itemState: "present" as const,
      estimate: { kind: "position" as const, position: 1, minutes: 0 },
    };
    expect(steps(present)).toEqual(["sign_up:done", "home:done", "unit:current", "care:future"]);
    const turn = {
      ...base,
      itemState: "called" as const,
      call: { room: "Sala 1", at: base.session?.start ?? "" },
    };
    expect(steps(turn)).toEqual(["sign_up:done", "home:done", "unit:done", "care:current"]);
  });

  it("com triagem: a triagem aparece; depois dela, o atendimento é a etapa de agora (mesmo em casa)", () => {
    const inTriage = { ...base, stage: "triage" as const, itemState: "present" as const };
    expect(steps(inTriage)).toEqual(["sign_up:done", "home:done", "unit:current", "triage:future", "care:future"]);
    const calledInTriage = {
      ...inTriage,
      itemState: "called" as const,
      call: { room: "Triagem 1", at: "" },
    };
    expect(steps(calledInTriage)[3]).toBe("triage:current");
    const homeTriaged = { ...base, triaged: true };
    expect(steps(homeTriaged)).toEqual(["sign_up:done", "home:done", "unit:done", "triage:done", "care:current"]);
  });

  it("antes da fila abrir, 'em casa' é a de agora mas ainda não começou; atendido completa tudo", () => {
    const signedUp = {
      ...base,
      state: "confirmed",
      ticket: null,
      itemState: null,
      estimate: null,
      session: SESSION_PLANNED,
    };
    expect(steps(signedUp)).toEqual(["sign_up:done", "home:pending", "unit:future", "care:future"]);
    const attended = { ...base, state: "completed", itemState: "done_in_queue" as const };
    expect(steps(attended).every((p) => p.endsWith(":done"))).toBe(true);
  });

  it("encerrado sem atendimento (cancelado, saiu, encaminhado) não tem linha do tempo", () => {
    expect(steps({ ...base, state: "cancelled", itemState: null })).toEqual([]);
    expect(steps({ ...base, state: "completed", itemState: "done_in_queue", referred: true })).toEqual([]);
  });
});

describe("tela da fila: o destaque (senha grande)", () => {
  it("na fila: senha, posição e tempo", () => {
    expect(highlight(base)).toEqual({ tone: "blue", label: "sua senha", ticket: "V-002", position: 3, minutes: 20 });
  });

  it("é a sua vez: verde, com a sala", () => {
    const turn = { ...base, itemState: "called" as const, call: { room: "Sala 1", at: "" } };
    expect(queueHighlight(base, { kind: "come", overdue: true })).toMatchObject({ label: "venha o quanto antes" });
    // Perdeu a vez: a senha continua (vale para o check-in, no fim da fila).
    expect(queueHighlight(base, { kind: "lost" })).toEqual({
      tone: "red",
      label: "você perdeu a vez",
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
