import type { MyEntry, UnitQueue } from "@fila-saude/schemas/queue";
import { describe, expect, it } from "vitest";
import { canRedo, queuesWithList, signUpMode, signUpRequest } from "@/lib/sign-ups";
import { entrySituation, nextStep } from "@/lib/texts";

const SRV = "00000000-0000-4000-8000-0000000000aa";
const my = (x: Partial<MyEntry>): MyEntry => ({
  entryId: "00000000-0000-4000-8000-000000000001",
  person: "Ana",
  state: "waiting",
  queue: "Clínico",
  unit: "UBS Centro",
  session: null,
  ticket: null,
  itemState: null,
  estimate: null,
  call: null,
  attendedRoom: null,
  pendingChecks: [],
  arrivalDeadline: null,
  callRound: null,
  confirmationDeadline: null,
  queueId: SRV,
  unitId: "00000000-0000-4000-8000-0000000000bb",
  forMe: true,
  birthDate: "1990-01-01",
  refusalEnds: false,
  timeZone: "America/Sao_Paulo",
  canCancel: true,
  stage: null,
  triaged: false,
  referred: false,
  referredOutside: null,
  ...x,
});

describe("lista de espera no app (fatia 4)", () => {
  it("a tela de inscrição tem três modos pelo caminho: sessão, lista e refazer", () => {
    expect(signUpMode("lista")).toBe("list");
    expect(signUpMode("refazer")).toBe("redo");
    expect(signUpMode("00000000-0000-4000-8000-000000000009")).toBe("session");
  });

  it("cada modo envia para a sua rota; a sessão e a lista conferem antes", () => {
    const ids = { sessionId: "s1", queueId: "v1", entryId: "e1" };
    expect(signUpRequest("session", "exemplo", ids)).toEqual({
      send: "/v1/municipalities/exemplo/sessions/s1/sign-ups",
      check: "/v1/municipalities/exemplo/sessions/s1/sign-ups/check",
    });
    expect(signUpRequest("list", "exemplo", ids)).toEqual({
      send: "/v1/municipalities/exemplo/queues/v1/entries",
      check: "/v1/municipalities/exemplo/queues/v1/entries/check",
    });
    expect(signUpRequest("redo", "exemplo", ids)).toEqual({
      send: "/v1/municipalities/exemplo/entries/e1/questionnaire",
      check: null,
    });
  });

  it("I1/I2: serviços da unidade; regulado e requisição explicam, quem já está na lista vê isso", () => {
    const queues: UnitQueue[] = [
      { id: SRV, name: "Clínico", mode: "direct" },
      { id: "00000000-0000-4000-8000-0000000000bb", name: "Dentista", mode: "direct" },
      { id: "00000000-0000-4000-8000-0000000000cc", name: "Raio-X", mode: "referral" },
      { id: "00000000-0000-4000-8000-0000000000dd", name: "Cardiologia", mode: "regulated" },
    ];
    expect(queuesWithList(queues, [my({})]).map((s) => [s.name, s.kind])).toEqual([
      ["Clínico", "in_list"],
      ["Dentista", "sign_in"],
      ["Raio-X", "referral"],
      ["Cardiologia", "regulated"],
    ]);
    // Quem foi para outra pessoa não impede "para mim".
    expect(queuesWithList(queues, [my({ forMe: false })])[0]?.kind).toBe("sign_in");
  });

  it("RN-CONF-01: alocada diz até quando confirmar", () => {
    const e = my({
      state: "allocated",
      session: {
        id: "s",
        start: "2026-11-20T11:00:00.000Z",
        end: "2026-11-20T15:00:00.000Z",
        breaks: [],
        state: "planned",
      },
      confirmationDeadline: "2026-11-18T11:00:00.000Z",
    });
    expect(nextStep(e, entrySituation(e, 0), 0)).toBe("confirme até quarta, 18/11, às 8h.");
  });

  it("AD-060: refazer o questionário na lista e em casa na fila do dia", () => {
    expect(canRedo(my({ state: "waiting" }))).toBe(true);
    expect(canRedo(my({ state: "allocated" }))).toBe(true);
    expect(canRedo(my({ state: "confirmed" }))).toBe(true);
    // RN-PIORA-01: na fila do dia, só em casa; na unidade vale "meus sintomas pioraram".
    expect(canRedo(my({ state: "in_queue", itemState: "remote" }))).toBe(true);
    expect(canRedo(my({ state: "in_queue", itemState: "present" }))).toBe(false);
    expect(canRedo(my({ state: "in_queue", itemState: "called" }))).toBe(false);
    expect(canRedo(my({ state: "in_reserve" }))).toBe(false);
  });
});
