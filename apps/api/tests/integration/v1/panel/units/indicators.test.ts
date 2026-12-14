import { localDate } from "@fila-saude/domain";
import { eq } from "drizzle-orm";
import database from "infra/database";
import { entry } from "infra/database/municipal/schema/entry";
import { setFeature } from "infra/tenant/features";
import orchestrator from "tests/orchestrator";
import { loggedInUser, sms, UNIT, unitManagerRoles } from "tests/panel";
import { queueScenario, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;
let management: string;
let otherUnit: string;
let today: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  management = (await loggedInUser(c.slug, c.manager, "gestao", sms())).cookie;
  otherUnit = (await c.request("POST", "/v1/panel/units", c.manager, { ...UNIT, name: "UBS Norte" })).body.id;
  await signUpPerson(c.slug, c.sessionId, "Ana Clínico");
  await signUpPerson(c.slug, c.sessionId, "Bia Clínico");
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
  today = localDate(Date.now(), UNIT.timeZone);
  await setFeature(database, c.slug, "indicators", true);
});
afterAll(() => orchestrator.dropMunicipalities());

const unitIndicators = (cookie: string, query = `?from=${today}&to=${today}`, unitId = c.unitId) =>
  c.request("GET", `/v1/panel/units/${unitId}/indicators${query}`, cookie);

describe("indicadores por período (AD-096)", () => {
  it("com a flag desligada no município, as rotas não existem (404)", async () => {
    await setFeature(database, c.slug, "indicators", false);
    try {
      expect((await unitIndicators(management)).status).toBe(404);
    } finally {
      await setFeature(database, c.slug, "indicators", true);
    }
  });

  it("da unidade: a gestão da SMS e o gerente dela veem; a equipe e o gerente de outra unidade, não", async () => {
    expect((await unitIndicators(management)).status).toBe(200);
    expect((await unitIndicators(c.admin)).status).toBe(200);
    expect((await unitIndicators(c.nurse)).status).toBe(403);
    const otherManager = (await loggedInUser(c.slug, c.manager, "outro", unitManagerRoles(otherUnit))).cookie;
    expect((await unitIndicators(otherManager)).status).toBe(403);
  });

  it("período inválido: 400 (sem data, data inexistente, início depois do fim, mais de 366 dias)", async () => {
    expect((await unitIndicators(management, "")).status).toBe(400);
    expect((await unitIndicators(management, "?from=2026-02-30&to=2026-03-01")).status).toBe(400);
    expect((await unitIndicators(management, "?from=2026-03-02&to=2026-03-01")).status).toBe(400);
    expect((await unitIndicators(management, "?from=2024-01-01&to=2025-01-01")).status).toBe(400);
    expect((await unitIndicators(management, "?from=2024-01-01&to=2024-12-31")).status).toBe(200);
  });

  it("hoje: os inscritos no total e na hora em que se inscreveram; o anterior é o mesmo dia da semana passada", async () => {
    const r = await unitIndicators(management);
    expect(r.body).toMatchObject({ from: today, to: today, bucket: "hour" });
    expect(r.body.previousFrom < today).toBe(true);
    expect(r.body.current.people).toMatchObject({ entered: 2, inQueue: 2, viaApp: 0 });
    expect(r.body.previous.people.entered).toBe(0);
    expect(r.body.series).toHaveLength(24);
    expect(r.body.series.reduce((n: number, b: { people: { entered: number } }) => n + b.people.entered, 0)).toBe(2);
  });

  it("unidade inexistente: 404", async () => {
    expect((await unitIndicators(management, undefined, "00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });
});

describe("quem foi remanejado continua contando no dia em que entrou", () => {
  it("encerrar a sessão remaneja; o total, a série por hora e o 'pelo app' seguem com as duas pessoas", async () => {
    const e = await queueScenario();
    const ana = await signUpPerson(e.slug, e.sessionId, "Ana Remanejada");
    await signUpPerson(e.slug, e.sessionId, "Bia Remanejada");
    // A Ana entrou pelo app (com conta responsável).
    await orchestrator
      .municipalityDatabase(e.slug)
      .update(entry)
      .set({ guardianPatientId: "paciente-ana" })
      .where(eq(entry.id, ana.id));
    await e.request("POST", `/v1/panel/sessions/${e.sessionId}/open`, e.admin);
    await e.request("POST", `/v1/panel/sessions/${e.sessionId}/close`, e.admin);
    await setFeature(database, e.slug, "indicators", true);
    const r = await e.request("GET", `/v1/panel/units/${e.unitId}/indicators?from=${today}&to=${today}`, e.admin);
    expect(r.body.current.people).toMatchObject({ entered: 2, reassigned: 2, viaApp: 1 });
    expect(r.body.series.reduce((n: number, b: { people: { entered: number } }) => n + b.people.entered, 0)).toBe(2);
  });
});
