import { describe, expect, it } from "vitest";
import { can, conditions, GRANTABLE, MATRIX } from "../src/permissions.ts";
import {
  accessOf,
  canRegister,
  isFixedRole,
  manageableUnits,
  mergeAssignments,
  type Occupation,
  READY_ROLE_LIST,
  READY_ROLES,
  type ReadyRole,
  type StaffRole,
  staffProblems,
} from "../src/staff.ts";

const U1 = "u1";
const U2 = "u2";
const CITY: ReadyRole[] = ["sms_management", "sms_regulation"];
const SUPPORT: StaffRole = {
  id: "support",
  name: "Apoio à gerência",
  permissions: ["manage_sessions", "view_metrics"],
};
const ROLES = [...READY_ROLE_LIST, SUPPORT];
const at = (role: ReadyRole, unitId: string | null = U1) => ({
  roleId: READY_ROLES[role].id,
  unitId: CITY.includes(role) ? null : unitId,
});
const person = (occupation: Occupation | null, ...roles: ReturnType<typeof at>[]) => ({ occupation, roles });
const access = (p: ReturnType<typeof person>) => accessOf(p, ROLES);

// O acesso de cada pessoa antes do RBAC (2026-12-22): "*" é a concessão com ressalva.
const BEFORE: [string, Occupation | null, ReadyRole[], string][] = [
  ["physician", "physician", ["care"], "refer_outside operate_calls*"],
  ["nurse", "nurse", ["care"], "confirm_risk_level view_questionnaire_answers view_life_risk_answer operate_calls*"],
  [
    "nursing_technician",
    "nursing_technician",
    ["care"],
    "view_questionnaire_answers view_life_risk_answer operate_calls*",
  ],
  ["dentist", "dentist", ["care"], "operate_calls*"],
  ["oral_health_assistant", "oral_health_assistant", [], ""],
  ["community_health_agent", "community_health_agent", [], ""],
  [
    "reception",
    null,
    ["reception"],
    "print_day_list create_entry add_at_desk_and_mark_attendance verify_and_mark_attendance reset_access verify_or_remove_priority give_priority not_verified block_hijacked_account void_no_show register_contingency view_documents view_questionnaire_answers view_life_risk_answer*",
  ],
  ["pharmacist", "pharmacist", ["care"], "operate_calls*"],
  ["psychologist", "psychologist", ["care"], "operate_calls*"],
  ["physiotherapist", "physiotherapist", ["care"], "operate_calls*"],
  ["nutritionist", "nutritionist", ["care"], "operate_calls*"],
  ["social_worker", "social_worker", ["care"], "operate_calls*"],
  [
    "sms_management",
    null,
    ["sms_management"],
    "create_units_and_rules register_staff view_adjustments_report export_metrics_csv view_unit_metrics",
  ],
  ["sms_regulation", null, ["sms_regulation"], "register_regulated"],
  [
    "unit_manager",
    null,
    ["unit_manager"],
    "register_staff* view_unit_metrics configure_queues_sessions_rooms_tv open_cancel_close_session print_day_list",
  ],
  [
    "scheduler",
    null,
    ["scheduler"],
    "create_entry* validate_referral allocate_confirm_refuse_for_patient register_regulated view_documents view_questionnaire_answers view_life_risk_answer",
  ],
];

describe("acesso da equipe (RN-PERF-04, RN-PERF-06)", () => {
  it.each(BEFORE)("%s: ninguém ganha nem perde acesso com os papéis prontos", (_, occupation, roles, before) => {
    const list = access(person(occupation, ...roles.map((r) => at(r)))).map((p) => p.permission);
    const now = MATRIX.filter((l) => l.action !== "manage_roles" && can(list, l.action)).map((l) =>
      conditions(list, l.action) === "free" ? l.action : `${l.action}*`,
    );
    expect(now).toEqual(before.split(" ").filter(Boolean));
  });

  it("os papéis se somam por unidade, sem repetir a permissão", () => {
    const p = person(null, at("reception"), at("scheduler"), { roleId: "support", unitId: U2 }, at("unit_manager", U2));
    expect(access(p)).toEqual([
      { permission: "receive_patients", unitId: U1 },
      { permission: "schedule_waitlist", unitId: U1 },
      { permission: "manage_sessions", unitId: U2 },
      { permission: "view_metrics", unitId: U2 },
      { permission: "configure_unit", unitId: U2 },
      { permission: "manage_team", unitId: U2 },
    ]);
  });

  it("a profissão sozinha não abre nada; o que é dela vem com Chamar pacientes, só naquela unidade", () => {
    expect(access(person("nurse"))).toEqual([]);
    expect(access(person("nurse", at("reception")))).toEqual([{ permission: "receive_patients", unitId: U1 }]);
    expect(access(person("nurse", at("care"), at("reception", U2)))).toEqual([
      { permission: "call_patients", unitId: U1 },
      { permission: "receive_patients", unitId: U2 },
      { permission: "classify_risk", unitId: U1 },
      { permission: "nursing_answers", unitId: U1 },
    ]);
  });

  it("papel que não existe mais não dá nada", () => {
    expect(access(person(null, { roleId: "apagado", unitId: U1 }))).toEqual([]);
  });

  it("os dois papéis do município são fixos; os outros prontos se ajustam", () => {
    expect(READY_ROLE_LIST.filter((r) => isFixedRole(r.id)).map((r) => r.id)).toEqual(
      CITY.map((r) => READY_ROLES[r].id),
    );
    expect(READY_ROLE_LIST.flatMap((r) => r.permissions).every((p) => GRANTABLE.includes(p))).toBe(true);
  });

  it("forma: ao menos um papel, que exista, no lugar certo", () => {
    expect(staffProblems(person("nurse"), ROLES)).toEqual({ _: "Marque ao menos uma função." });
    expect(staffProblems(person(null, at("unit_manager", null)), ROLES)).toEqual({
      "roles.0.unitId": "Escolha a unidade.",
    });
    expect(staffProblems(person(null, { ...at("sms_management"), unitId: U1 }), ROLES)).toEqual({
      "roles.0.unitId": "Função do município, sem unidade.",
    });
    expect(staffProblems(person(null, { roleId: "x", unitId: U1 }), ROLES)).toEqual({
      "roles.0.roleId": "Esta função não existe mais.",
    });
    expect(staffProblems(person(null, at("reception")), ROLES)).toEqual({});
  });
});

describe("quem dá acesso a quem (RN-PERF-04)", () => {
  const sms = access(person(null, at("sms_management")));
  const manager = access(person(null, at("unit_manager")));
  const nurse = person("nurse", at("care"));

  it("a gestão municipal cadastra qualquer pessoa", () => {
    expect(canRegister(sms, person(null, at("unit_manager", U2)), ROLES)).toBe(true);
    expect(canRegister(sms, person(null), ROLES)).toBe(true);
  });

  it("quem cuida da equipe dá qualquer papel de unidade, menos os que cuidam da equipe, só na unidade dele", () => {
    expect(canRegister(manager, nurse, ROLES)).toBe(true);
    expect(canRegister(manager, person("nurse", at("care"), { roleId: "support", unitId: U1 }), ROLES)).toBe(true);
    expect(canRegister(manager, person("nurse", at("care", U2)), ROLES)).toBe(false);
    expect(canRegister(manager, person(null, at("unit_manager")), ROLES)).toBe(false);
    expect(canRegister(manager, person(null, at("sms_regulation")), ROLES)).toBe(false);
    expect(canRegister(manager, person(null), ROLES)).toBe(false);
  });

  it("os outros não cadastram ninguém", () => {
    expect(canRegister(access(nurse), person(null, at("reception")), ROLES)).toBe(false);
  });

  it("numa pessoa de duas unidades, cada gerente mexe só na sua; em quem cuida da equipe, em nenhuma", () => {
    expect(manageableUnits(manager, person("nurse", at("care"), at("care", U2)), ROLES)).toEqual([U1]);
    expect(manageableUnits(manager, person(null, at("unit_manager")), ROLES)).toEqual([]);
    expect(manageableUnits(sms, nurse, ROLES)).toBe("all");
  });

  it("ao salvar, a unidade que o gerente não gerencia fica como está no banco", () => {
    const current = person("nurse", at("care"), at("care", U2));
    // A tela mandou só a unidade dele: a outra continua.
    expect(mergeAssignments(manager, current, person("nurse", at("reception")), ROLES)).toEqual(
      person("nurse", at("care", U2), at("reception")),
    );
    // Tirar da unidade é não mandar nenhum papel dela.
    expect(mergeAssignments(manager, current, person("nurse", at("care", U2)), ROLES)).toEqual(
      person("nurse", at("care", U2)),
    );
  });

  it("o gerente não acrescenta papel em outra unidade, nem papel que cuida da equipe, nem muda a profissão de quem é de duas", () => {
    const current = person("nurse", at("care"), at("care", U2));
    expect(mergeAssignments(manager, current, person("nurse", at("care"), at("reception", U2)), ROLES)).toBeNull();
    expect(mergeAssignments(manager, current, person("nurse", at("unit_manager")), ROLES)).toBeNull();
    expect(mergeAssignments(manager, current, person("physician", at("care"), at("care", U2)), ROLES)).toBeNull();
    expect(mergeAssignments(manager, nurse, person("physician", at("care")), ROLES)).toEqual(
      person("physician", at("care")),
    );
    expect(mergeAssignments(manager, person(null, at("unit_manager")), person(null), ROLES)).toBeNull();
    expect(mergeAssignments(sms, current, person("dentist", at("care", U2)), ROLES)).toEqual(
      person("dentist", at("care", U2)),
    );
  });
});
