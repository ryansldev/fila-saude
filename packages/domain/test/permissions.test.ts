import { describe, expect, it } from "vitest";
import {
  type Action,
  can,
  cellText,
  conditions,
  GRANTABLE,
  MATRIX,
  OPERATE_CAVEAT,
  type Permission,
  TEAM_CAVEAT,
} from "../src/permissions.ts";
import { canGivePriority } from "../src/priority.ts";
import { OCCUPATIONS } from "../src/staff.ts";
import { MATRIX_PERMISSIONS, readMatrix } from "./specs-tables.ts";

describe("permissoes (RN-PERF)", () => {
  it("RN-PERF-01: toda linha da matriz da spec está nos dados", () => {
    const fromSpec = readMatrix();
    expect(fromSpec.length).toBeGreaterThan(0);
    expect(MATRIX.map((l) => l.text)).toEqual(fromSpec.map((l) => l.text));
    fromSpec.forEach((row, i) => {
      const data = MATRIX[i]?.permissions ?? {};
      MATRIX_PERMISSIONS.forEach((permission, col) => {
        expect(cellText(data[permission]), `${row.text} / ${permission}`).toBe(row.cells[col] ?? "");
      });
      expect(Object.keys(data).every((p) => (MATRIX_PERMISSIONS as readonly string[]).includes(p))).toBe(true);
    });
    expect(new Set(MATRIX.map((l) => l.action)).size).toBe(MATRIX.length);
  });

  it("RN-PERF-01: a matriz é imutável", () => {
    expect(Object.isFrozen(MATRIX)).toBe(true);
    expect(MATRIX.every((l) => Object.isFrozen(l) && Object.isFrozen(l.permissions))).toBe(true);
  });

  it("RN-RISCO-04: recepção não dá prioridade a quem já está na fila", () => {
    expect(can(["receive_patients"], "give_priority")).toBe(true);
    expect(can(["call_patients"], "give_priority")).toBe(false);
    expect(canGivePriority("desk_addition")).toBe(true);
    expect(canGivePriority("first_attendance_without_app")).toBe(true);
    expect(canGivePriority("already_in_queue")).toBe(false);
    // conferir ou tirar segue permitido a qualquer momento
    expect(can(["receive_patients"], "verify_or_remove_priority")).toBe(true);
  });

  it("resumo do dia: a gestão da SMS e o gerente da unidade; a equipe da fila, não", () => {
    expect(can(["manage_municipality"], "view_unit_metrics")).toBe(true);
    expect(conditions(["view_metrics"], "view_unit_metrics")).toBe("free");
    for (const p of ["receive_patients", "call_patients", "classify_risk", "schedule_waitlist", "regulate"] as const) {
      expect(can([p], "view_unit_metrics")).toBe(false);
    }
  });

  it("RN-PERF-01: as permissões se somam", () => {
    const actions = (list: Permission[]) => MATRIX.filter((l) => can(list, l.action)).map((l) => l.action);
    const sum = new Set<Action>([...actions(["schedule_waitlist"]), ...actions(["classify_risk"])]);
    expect(new Set(actions(["schedule_waitlist", "classify_risk"]))).toEqual(sum);
    expect(can(["schedule_waitlist"], "operate_calls")).toBe(false);
    expect(can(["schedule_waitlist", "call_patients"], "operate_calls")).toBe(true);
    expect(can([], "allocate_confirm_refuse_for_patient")).toBe(false);
    expect(can(["receive_patients", "manage_sessions"], "print_day_list")).toBe(true);
  });

  it("RN-PERF-01: condicoes distingue concessão livre de condicionada", () => {
    expect(conditions(["manage_sessions"], "open_cancel_close_session")).toBe("free");
    expect(conditions(["receive_patients"], "view_life_risk_answer")).toEqual(["só ao aplicar no balcão"]);
    expect(conditions(["call_patients"], "operate_calls")).toEqual([OPERATE_CAVEAT]);
    // um ✓ simples entre as permissões torna a concessão livre
    expect(conditions(["receive_patients", "schedule_waitlist"], "view_life_risk_answer")).toBe("free");
    expect(conditions(["manage_municipality"], "view_documents")).toBeNull();
    expect(conditions([], "validate_referral")).toBeNull();
    for (const l of MATRIX) {
      for (const p of MATRIX_PERMISSIONS) expect(conditions([p], l.action) !== null).toBe(can([p], l.action));
    }
  });

  it("RN-PERF-05 (Cofen 661/2021): classificar risco é só do enfermeiro; o técnico chama nas filas que o aceitam (AD-085)", () => {
    expect(can(["classify_risk"], "confirm_risk_level")).toBe(true);
    expect(OCCUPATIONS.nurse.permissions).toContain("classify_risk");
    const others = Object.entries(OCCUPATIONS).filter(([o]) => o !== "nurse");
    expect(others.some(([, o]) => o.permissions.includes("classify_risk"))).toBe(false);
    expect(can(["schedule_waitlist"], "confirm_risk_level")).toBe(false);
    expect(conditions(["call_patients"], "operate_calls")).toEqual([OPERATE_CAVEAT]);
  });

  it("RN-CHAM-04 (AD-088, Cofen 44/2023): encaminhar para fora da unidade é só do médico", () => {
    expect(can(["refer_outside"], "refer_outside")).toBe(true);
    const who = Object.entries(OCCUPATIONS).filter(([, o]) => o.permissions.includes("refer_outside"));
    expect(who.map(([o]) => o)).toEqual(["physician"]);
    for (const p of GRANTABLE) expect(can([p], "refer_outside")).toBe(false);
  });

  it("RN-PERF-04: cadastrar a equipe é da gestão SMS e do gerente da UBS; unidades e regras, só da SMS", () => {
    expect(can(["manage_municipality"], "register_staff")).toBe(true);
    expect(conditions(["manage_team"], "register_staff")).toEqual([TEAM_CAVEAT]);
    expect(can(["manage_team"], "create_units_and_rules")).toBe(false);
    expect(can(["regulate"], "register_regulated")).toBe(true);
    // RN-PERF-06: criar, ajustar e excluir papéis é só da gestão municipal; nenhum papel que ela cria dá isso.
    expect(can(["manage_municipality"], "manage_roles")).toBe(true);
    for (const p of GRANTABLE) expect(can([p], "manage_roles")).toBe(false);
  });
});

describe("ressalva de operar a sala (PD-46, AD-085)", () => {
  it("quem chama tem a ressalva da fila da sala: a fila aceita a sua ocupação", () => {
    const row = MATRIX.find((r) => r.action === "operate_calls");
    expect(row?.permissions).toEqual({
      call_patients: { caveat: OPERATE_CAVEAT },
    });
  });
});
