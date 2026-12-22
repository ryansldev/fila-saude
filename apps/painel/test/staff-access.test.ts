import { type GrantablePermission, READY_ROLE_LIST, READY_ROLES } from "@fila-saude/domain";
import { describe, expect, it } from "vitest";
import {
  type Assignments,
  abilities,
  accessPlaces,
  callWarning,
  draftProblem,
  filterStaff,
  reach,
  removalText,
  toAssignments,
} from "@/lib/forms/user";
import { access } from "./access";

const { sms_management, sms_regulation, unit_manager, reception, scheduler, care } = READY_ROLES;
const support = { id: "apoio", name: "Apoio", permissions: ["manage_sessions"] as GrantablePermission[] };
const roles = [...READY_ROLE_LIST, support];
const at = (unitId: string | null, ...ids: string[]) => ids.map((roleId) => ({ roleId, unitId }));
const nurse = (...g: Assignments["roles"]): Assignments => ({ occupation: "nurse", roles: g });
const manager = access("unit_manager", "u1");
const sms = access("sms_management", null);

describe("RN-PERF-04: o que cada um muda na pessoa", () => {
  it("a gestão municipal muda tudo; o gerente, só a unidade dele e sem papel que cuida da equipe", () => {
    const all = reach(sms, null, roles);
    expect(all.options("u9").map((r) => r.id)).toEqual(
      [unit_manager, reception, scheduler, care, support].map((r) => r.id),
    );
    expect(all.options(null).map((r) => r.id)).toEqual([sms_management.id, sms_regulation.id]);
    expect(all.free(["u1", "u2"], [{ unitId: "u1", roleIds: [] }])).toEqual(["u2", null]);
    const unit = reach(manager, null, roles);
    expect(unit.options("u1").map((r) => r.id)).toEqual([reception, scheduler, care, support].map((r) => r.id));
    expect(unit.free(["u1", "u2"], [])).toEqual(["u1"]);
  });

  it("quem também trabalha em outra unidade: o gerente muda a dele, sem profissão nem exclusão", () => {
    const own = reach(manager, nurse(...at("u1", care.id)), roles);
    expect([own.any, own.occupation, own.remove]).toEqual([true, true, true]);
    const both = reach(manager, nurse(...at("u1", care.id), ...at("u2", care.id)), roles);
    expect([both.any, both.occupation, both.remove, both.place("u1"), both.place("u2")]).toEqual([
      true,
      false,
      false,
      true,
      false,
    ]);
    expect(reach(manager, nurse(...at("u1", unit_manager.id)), roles).any).toBe(false);
  });
});

describe("o acesso no formulário", () => {
  it("uma parte por lugar, ida e volta, e nenhum lugar sem função", () => {
    const a = nurse(...at("u1", care.id, support.id), ...at("u2", care.id));
    const places = accessPlaces(a.roles);
    expect(places).toEqual([
      { unitId: "u1", roleIds: [care.id, support.id] },
      { unitId: "u2", roleIds: [care.id] },
    ]);
    expect(toAssignments({ occupation: "nurse", places })).toEqual(a);
    expect(draftProblem({ occupation: null, places })).toBeNull();
    expect(draftProblem({ occupation: null, places: [] })).toMatch(/ao menos uma função/);
    expect(draftProblem({ occupation: null, places: [{ unitId: "u1", roleIds: [] }] })).toMatch(/em cada lugar/);
  });

  it('"Com isso, pode": as permissões somadas e o que vem da profissão', () => {
    expect(abilities([support.id, care.id], "physician", roles)).toEqual([
      "Chamar pacientes",
      "Abrir e encerrar sessões",
      "Encaminhar para UPA ou hospital (pela profissão)",
    ]);
    // A profissão sozinha não abre nada.
    expect(abilities([reception.id], "physician", roles)).toEqual(["Receber pacientes"]);
    expect(abilities([], "nurse", roles)).toEqual([]);
  });

  it("chamar pede uma profissão que alguma fila aceite", () => {
    expect(callWarning([care.id], "nurse", roles)).toBeNull();
    expect(callWarning([reception.id], null, roles)).toBeNull();
    expect(callWarning([care.id], null, roles)).toMatch(/sem profissão/i);
    expect(callWarning([care.id], "community_health_agent", roles)).toMatch(/nenhuma fila/i);
  });
});

const person = (name: string, ...g: Assignments["roles"]) => ({
  id: name,
  name,
  login: name.toLowerCase(),
  ...nurse(...g),
});

describe("a lista e o aviso de excluir", () => {
  it("em ordem alfabética; unidade e função valem juntas, na mesma unidade", () => {
    const team = [
      person("Zeca", ...at("u1", care.id), ...at("u2", reception.id)),
      person("Ágata", ...at("u2", care.id)),
      person("Bia"),
    ];
    const names = (f: object) => filterStaff(team, { term: "", unit: "", role: "", ...f }).map((u) => u.name);
    expect(names({})).toEqual(["Ágata", "Bia", "Zeca"]);
    expect(names({ unit: "u2" })).toEqual(["Ágata", "Zeca"]);
    expect(names({ unit: "u2", role: care.id })).toEqual(["Ágata"]);
  });

  it("RN-PERF-06: diz quem fica sem acesso, quem perde só uma parte e que quem está numa sala sai dela", () => {
    const only = (n: string) => person(n, ...at("u1", care.id), ...at("u2", care.id));
    const more = person("Mia", ...at("u1", care.id, reception.id));
    expect(removalText(care, [])).toBe("Ninguém tem esta função hoje.");
    expect(removalText(reception, [more])).toBe("Mia perde as permissões desta função e continua com as outras.");
    expect(removalText(care, [only("Ana"), only("Bia"), only("Caio"), only("Davi"), more])).toBe(
      "Ana, Bia e mais 2 pessoas ficam sem usar o painel, porque não têm outra função. Mia perde as permissões desta função e continua com as outras. Quem estiver numa sala e não puder mais chamar sai dela.",
    );
  });
});
