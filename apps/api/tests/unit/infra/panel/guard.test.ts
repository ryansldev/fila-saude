import { OPERATE_CAVEAT } from "@fila-saude/domain";
import { allowed, conditionsInUnit } from "infra/panel/guard";
import { describe, expect, it } from "vitest";

const U1 = "u1";
const U2 = "u2";

describe("guard pela matriz", () => {
  it("RN-PERF-01: admin passa na ação de configurar na própria unidade; não na outra", async () => {
    const admin = [{ permission: "configure_unit" as const, unitId: U1 }];
    expect(await allowed(admin, "configure_queues_sessions_rooms_tv", U1)).toBe(true);
    expect(await allowed(admin, "configure_queues_sessions_rooms_tv", U2)).toBe(false);
  });

  it("profissional em configurar → negado; gestor passa na gestão em qualquer unidade", async () => {
    expect(await allowed([{ permission: "call_patients", unitId: U1 }], "configure_queues_sessions_rooms_tv", U1)).toBe(
      false,
    );
    expect(await allowed([{ permission: "manage_municipality", unitId: null }], "create_units_and_rules", U2)).toBe(
      true,
    );
  });

  it("ação sem unidade só conta permissão do município", () => {
    expect(
      conditionsInUnit([{ permission: "configure_unit", unitId: U1 }], "configure_queues_sessions_rooms_tv", null),
    ).toBeNull();
    expect(
      conditionsInUnit([{ permission: "manage_municipality", unitId: null }], "create_units_and_rules", null),
    ).toBe("free");
  });

  it("as permissões se somam", async () => {
    const permissions = [
      { permission: "call_patients" as const, unitId: U1 },
      { permission: "configure_unit" as const, unitId: U1 },
    ];
    expect(await allowed(permissions, "configure_queues_sessions_rooms_tv", U1)).toBe(true);
  });

  it("P1: profissional em operate_calls sem a ressalva conferida → negado; conferida → passa", async () => {
    const prof = [{ permission: "call_patients" as const, unitId: U1 }];
    expect(await allowed(prof, "operate_calls", U1)).toBe(false);
    expect(await allowed(prof, "operate_calls", U1, { [OPERATE_CAVEAT]: () => false })).toBe(false);
    expect(await allowed(prof, "operate_calls", U1, { [OPERATE_CAVEAT]: async () => true })).toBe(true);
  });

  it("P1: recepção em view_life_risk_answer sem conferência → negado", async () => {
    expect(await allowed([{ permission: "receive_patients", unitId: U1 }], "view_life_risk_answer", U1)).toBe(false);
  });
});
