import type { DeskOptions } from "@fila-saude/schemas/desk";
import { describe, expect, it } from "vitest";
import {
  answerYesNo,
  asksAddress,
  type DeskForm,
  deskRequest,
  deskSteps,
  deskTargets,
  EMPTY_DESK,
  fillKnown,
  forgetKnown,
  stepDone,
} from "@/lib/forms/desk";

const SESSION = "11111111-1111-4111-8111-111111111111";
const QUEUE = "22222222-2222-4222-8222-222222222222";
const form = (extra: Partial<DeskForm> = {}): DeskForm => ({
  ...EMPTY_DESK,
  cpf: "529.982.247-25",
  name: "José Alves",
  birthDate: "05/05/1950",
  target: SESSION,
  alarm: "no",
  harm: "no",
  problem: "no",
  confirmed: ["person", "groups"],
  ...extra,
});
const NOW = Date.parse("2026-12-22T15:00:00Z");
const steps = (f: DeskForm) => deskSteps(f, NOW, "America/Fortaleza");
const request = (f: DeskForm, address = false) => deskRequest(f, address, steps(f));
const errors = (f: DeskForm, address = false) => request(f, address).fields;

describe("incluir na recepção (AD-112)", () => {
  it("monta o envio com o CPF só em dígitos e a data no formato da API", () => {
    const r = request(form());
    expect(r).toMatchObject({
      body: {
        person: { cpf: "52998224725", birthDate: "1950-05-05", hasDocument: true, address: null, phone: null },
        to: { kind: "today", sessionId: SESSION },
      },
    });
  });

  it("sem documento: o CPF já digitado não vai", () => {
    expect(request(form({ withoutDocument: true }))).toMatchObject({
      body: { person: { cpf: null, hasDocument: false } },
    });
  });

  it("endereço só onde a unidade pede, e sem endereço fixo dispensa", () => {
    expect(errors(form(), true)["person.address"]).toContain("Sem endereço fixo");
    expect(errors(form({ street: "Rua A" }), true)["person.address.postalCode"]).toBeDefined();
    expect(request(form({ noFixedAddress: true, street: "Rua A" }), true)).toMatchObject({
      body: { person: { address: null, noFixedAddress: true } },
    });
  });

  it("lista de espera pede telefone", () => {
    expect(errors(form({ when: "waitlist", target: QUEUE }))["person.phone"]).toContain("recado");
    expect(errors(form({ when: "waitlist", target: QUEUE, phone: "(83) 99999-0000" }))).toEqual({});
  });

  it("os erros dos dados saem em português", () => {
    const e = errors(form({ birthDate: "31/02/1950", cpf: "111" }));
    expect(e["person.birthDate"]).toContain("Data inválida");
    expect(e["person.cpf"]).toContain("CPF inválido");
  });

  it("cada “sim” abre a pergunta seguinte, e as respostas viram a gravidade do app", () => {
    const adult = { birthDate: "05/05/1980" };
    expect(steps(form(adult))).toEqual(["alarm", "harm", "target", "person", "problem", "groups"]);
    expect(request(form(adult)).body.answers).toMatchObject({ reason: "exam", severity: null });
    const mild = form({ ...adult, problem: "yes", bother: "no" });
    expect(steps(mild)).toEqual(["alarm", "harm", "target", "person", "problem", "bother", "groups", "conditions"]);
    expect(request(mild).body.answers).toMatchObject({ reason: "new", severity: "mild" });
    const moderate = form({ ...adult, problem: "yes", bother: "yes", stuck: "no" });
    expect(steps(moderate)).toContain("stuck");
    expect(request(moderate).body.answers.severity).toBe("moderate");
    expect(request(form({ ...moderate, stuck: "yes" })).body.answers.severity).toBe("severe");
    // Voltou e disse que não é problema novo: a gravidade respondida antes não vai.
    expect(request(form({ ...moderate, stuck: "yes", problem: "no" })).body.answers.severity).toBeNull();
  });

  it("trocar uma resposta refaz as que dependiam dela", () => {
    const severe = form({ problem: "yes", bother: "yes", stuck: "yes" });
    expect({ ...severe, ...answerYesNo("problem", "yes") }).toMatchObject({ problem: "yes", bother: "", stuck: "" });
    expect({ ...severe, ...answerYesNo("bother", "yes") }).toMatchObject({ problem: "yes", bother: "yes", stuck: "" });
  });

  it("as condições de saúde: quando mudam a ordem e sempre na lista de espera", () => {
    const mild = form({ problem: "yes", bother: "no", conditions: ["diabetes"] });
    // 76 anos: a idade já sobe o nível.
    expect(steps(mild)).not.toContain("conditions");
    expect(request(mild).body.answers.conditions).toEqual([]);
    const list = form({ when: "waitlist", target: QUEUE, phone: "(83) 99999-0000", conditions: ["diabetes"] });
    expect(steps(list)).toContain("conditions");
    expect(request(list).body.answers.conditions).toEqual(["diabetes"]);
  });

  it("emergência trava; pensamento de se machucar, não", () => {
    expect(stepDone(form({ alarm: "yes" }), "alarm", {})).toBe(false);
    const harm = form({ harm: "yes" });
    expect(stepDone(harm, "harm", {})).toBe(true);
    expect(request(harm).body.answers.alarms).toEqual(["self_harm"]);
  });

  it("dados já confirmados voltam a ser pedidos se a nova fila exige mais", () => {
    expect(stepDone(form(), "person", errors(form()))).toBe(true);
    expect(stepDone(form(), "person", errors(form(), true))).toBe(false);
    const list = form({ when: "waitlist", target: QUEUE });
    expect(stepDone(list, "person", errors(list))).toBe(false);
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
