import type { DeskOptions } from "@fila-saude/schemas/desk";
import { describe, expect, it } from "vitest";
import {
  asksAddress,
  type DeskForm,
  deskRequest,
  deskTargets,
  EMPTY_DESK,
  fillKnown,
  forgetKnown,
  isEmergency,
} from "@/lib/forms/desk";

const SESSION = "11111111-1111-4111-8111-111111111111";
const QUEUE = "22222222-2222-4222-8222-222222222222";
const form = (extra: Partial<DeskForm> = {}): DeskForm => ({
  ...EMPTY_DESK,
  cpf: "529.982.247-25",
  name: "José Alves",
  birthDate: "05/05/1950",
  target: SESSION,
  answers: { ...EMPTY_DESK.answers, reason: "follow_up" },
  none: ["alarms", "conditions", "groups"],
  ...extra,
});
const errors = (f: DeskForm, address = false) => {
  const r = deskRequest(f, address);
  return "errors" in r ? r.errors.fields : {};
};

describe("incluir na recepção (AD-112)", () => {
  it("monta o envio com o CPF só em dígitos e a data no formato da API", () => {
    const r = deskRequest(form(), false);
    expect(r).toMatchObject({
      body: {
        person: { cpf: "52998224725", birthDate: "1950-05-05", hasDocument: true, address: null, phone: null },
        to: { kind: "today", sessionId: SESSION },
      },
    });
  });

  it("sem documento: o CPF já digitado não vai", () => {
    expect(deskRequest(form({ withoutDocument: true }), false)).toMatchObject({
      body: { person: { cpf: null, hasDocument: false } },
    });
  });

  it("endereço só onde a unidade pede, e sem endereço fixo dispensa", () => {
    expect(errors(form(), true)["person.address"]).toContain("Sem endereço fixo");
    expect(errors(form({ street: "Rua A" }), true)["person.address.postalCode"]).toBeDefined();
    expect(deskRequest(form({ noFixedAddress: true, street: "Rua A" }), true)).toMatchObject({
      body: { person: { address: null, noFixedAddress: true } },
    });
  });

  it("lista de espera pede telefone", () => {
    expect(errors(form({ when: "waitlist", target: QUEUE }))["person.phone"]).toContain("recado");
    expect(errors(form({ when: "waitlist", target: QUEUE, phone: "(83) 99999-0000" }))).toEqual({});
  });

  it("cada pergunta precisa de resposta, e “nenhum” conta; as mensagens saem em português", () => {
    const e = errors(form({ none: [], birthDate: "31/02/1950", cpf: "111", answers: { ...EMPTY_DESK.answers } }));
    expect(Object.keys(e)).toEqual(
      expect.arrayContaining(["answers.alarms", "answers.reason", "answers.conditions", "answers.groups"]),
    );
    expect(e["person.birthDate"]).toContain("Data inválida");
    expect(e["person.cpf"]).toContain("CPF inválido");
    expect(errors(form({ answers: { ...EMPTY_DESK.answers, reason: "new" } }))["answers.severity"]).toBeDefined();
  });

  it("emergência trava; pensamento de se machucar, não", () => {
    expect(isEmergency(form({ answers: { ...EMPTY_DESK.answers, alarms: ["chest_pain"] } }))).toBe(true);
    expect(isEmergency(form({ answers: { ...EMPTY_DESK.answers, alarms: ["self_harm"] } }))).toBe(false);
  });

  it("só deixa escolher sessão aberta e com vaga; a sessão pode dispensar o endereço", () => {
    const s = { queue: "Curativo", start: "2026-12-22T10:00:00.000Z", asksAddress: false };
    const o: DeskOptions = {
      asksAddress: true,
      queues: [{ id: QUEUE, name: "Odontologia" }],
      sessions: [
        { ...s, id: SESSION, state: "open", remainingSlots: 1 },
        { ...s, id: "b", state: "open", remainingSlots: 0 },
        { ...s, id: "c", state: "planned", remainingSlots: 5 },
      ],
    };
    const t = deskTargets(o, "today", () => "07:00");
    expect(t.map((x) => ("disabled" in x ? x.disabled : null))).toEqual([false, true, true]);
    expect(t[2]).toMatchObject({ description: "Ainda não abriu (07:00)" });
    expect(asksAddress(o, form())).toBe(false);
    expect(asksAddress(o, form({ when: "waitlist", target: QUEUE }))).toBe(true);
  });

  it("o cadastro achado preenche os campos", () => {
    const f = fillKnown(EMPTY_DESK, {
      name: "José Alves",
      birthDate: "1950-05-05",
      phone: "83999990000",
      address: null,
    });
    expect(f).toMatchObject({ name: "José Alves", birthDate: "05/05/1950", phone: "(83) 99999-0000", street: "" });
    // Trocou o CPF: nada da outra pessoa fica, mas o atendimento e as respostas, sim.
    expect(forgetKnown({ ...f, target: SESSION })).toEqual({ ...EMPTY_DESK, target: SESSION });
  });
});
