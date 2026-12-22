import { userRole } from "infra/database/municipal/schema/staff";
import orchestrator from "tests/orchestrator";
import { grant, occupation, sms, unitManagerRoles } from "tests/panel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let a: string;
let b: string;
let unitId: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  ({ slug: a } = await orchestrator.createMunicipality());
  ({ slug: b } = await orchestrator.createMunicipality());
  unitId = await orchestrator.createDirectUnit(a);
});
afterAll(() => orchestrator.dropMunicipalities());

describe("GET /v1/panel/me", () => {
  it("T1.9: eu devolve os papéis e as permissões, cada uma com o seu alcance", async () => {
    const cookie = await orchestrator.loginManager(a);
    const r = await orchestrator.panelRequest(a, "GET", "/v1/panel/me", { cookie });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      login: "gestor",
      ...sms(),
      permissions: [{ permission: "manage_municipality", unitId: null }],
    });
  });

  it("RN-PERF-01: enfermeira que também agenda soma os dois papéis e o que é da profissão", async () => {
    const u = await orchestrator.createUserWithProfiles(a, "dupla", occupation(unitId, "nurse", "scheduler"));
    const cookie = await orchestrator.loginStaff(a, u.login, u.password);
    const r = await orchestrator.panelRequest(a, "GET", "/v1/panel/me", { cookie });
    expect(r.body.permissions.map((p: { permission: string }) => p.permission).sort()).toEqual([
      "call_patients",
      "classify_risk",
      "nursing_answers",
      "schedule_waitlist",
    ]);
  });

  it("sem sessão → 401; cookie do paciente da central → 401", async () => {
    expect((await orchestrator.panelRequest(a, "GET", "/v1/panel/me")).status).toBe(401);
    const { cookie } = await orchestrator.loginPatient();
    expect((await orchestrator.panelRequest(a, "GET", "/v1/panel/me", { cookie })).status).toBe(401);
  });

  it("modelo: SMS com unidade e gerente sem unidade recusados pelo banco", async () => {
    const db = orchestrator.municipalityDatabase(a);
    const u = await orchestrator.createUserWithProfiles(a, "escopo", unitManagerRoles(unitId));
    await expect(db.insert(userRole).values({ userId: u.id, ...grant("sms_management", unitId) })).rejects.toThrow();
    await expect(db.insert(userRole).values({ userId: u.id, ...grant("unit_manager", null) })).rejects.toThrow();
  });

  it("acesso de A não aparece no eu de B", async () => {
    const cookieB = await orchestrator.loginManager(b);
    const r = await orchestrator.panelRequest(b, "GET", "/v1/panel/me", { cookie: cookieB });
    expect(r.body.permissions).toEqual([{ permission: "manage_municipality", unitId: null }]);
  });
});
