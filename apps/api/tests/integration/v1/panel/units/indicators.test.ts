import { localDate } from "@fila-saude/domain";
import { eq } from "drizzle-orm";
import { entry } from "infra/database/municipal/schema/entry";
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
});
afterAll(() => orchestrator.dropMunicipalities());

const network = (cookie: string, query = `?from=${today}&to=${today}`) =>
  c.request("GET", `/v1/panel/indicators${query}`, cookie);
const unitIndicators = (cookie: string, query = `?from=${today}&to=${today}`, unitId = c.unitId) =>
  c.request("GET", `/v1/panel/units/${unitId}/indicators${query}`, cookie);

describe("indicadores por período (AD-096)", () => {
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
    const r = await e.request("GET", `/v1/panel/units/${e.unitId}/indicators?from=${today}&to=${today}`, e.admin);
    expect(r.body.current.people).toMatchObject({ entered: 2, reassigned: 2, viaApp: 1 });
    expect(r.body.series.reduce((n: number, b: { people: { entered: number } }) => n + b.people.entered, 0)).toBe(2);
  });
});

describe("IND-04: a rede", () => {
  it("só a gestão da SMS vê a rede", async () => {
    expect((await network(management)).status).toBe(200);
    expect((await network(c.admin)).status).toBe(403);
  });

  it("a rede soma as unidades e traz cada uma, mesmo sem ninguém", async () => {
    const r = await network(management);
    expect(r.body.current.people.entered).toBe(2);
    const byId = new Map(r.body.units.map((u: { id: string }) => [u.id, u]));
    expect(byId.get(c.unitId)).toMatchObject({ name: "UBS Centro", current: { people: { entered: 2 } } });
    expect(byId.get(otherUnit)).toMatchObject({ name: "UBS Norte", current: { people: { entered: 0 } } });
  });
});

describe("IND-07 a IND-10: as seções do período", () => {
  it("serviço com o nome da fila, antecedência e quem atendemos vêm junto", async () => {
    const r = await unitIndicators(management);
    expect(r.body.sections.services).toEqual([
      expect.objectContaining({ name: expect.any(String), entered: 2, attended: 0 }),
    ]);
    expect(r.body.sections.advance).toEqual({ sameDay: 2, oneDay: 0, twoToThree: 0, fourOrMore: 0 });
    expect(r.body.sections.who).toMatchObject({ withPerson: 2, returning: 0 });
    expect(r.body.sections.demand).toEqual({ hours: [], cells: [], peak: null });
  });
});

describe("IND-06: agora", () => {
  it("com hoje no período, o que acontece agora na unidade; sem hoje, nada", async () => {
    const r = await unitIndicators(management);
    expect(r.body.now).toMatchObject({ waiting: 0, oldestMin: null, calledToday: 0 });
    expect(r.body.now.roomsOpen).toBeGreaterThanOrEqual(r.body.now.roomsCalling);
    const past = await unitIndicators(management, "?from=2026-01-05&to=2026-01-11");
    expect(past.body.now).toBeNull();
    expect((await network(management)).body.now).toBeNull();
  });

  it("na rede, cada unidade traz o seu agora, sem nomes; sem hoje no período, nada", async () => {
    const r = await network(management);
    const byId = new Map(r.body.units.map((u: { id: string }) => [u.id, u]));
    expect(byId.get(c.unitId)).toMatchObject({ now: { waiting: 0, calledToday: 0 } });
    expect(byId.get(otherUnit)).toMatchObject({ now: { waiting: 0, roomsCalling: 0, roomsOpen: 0 } });
    expect(JSON.stringify(r.body.units)).not.toContain("Ana");
    const past = await network(management, "?from=2026-01-05&to=2026-01-11");
    expect(past.body.units.every((u: { now: unknown }) => u.now === null)).toBe(true);
  });
});

describe("IND-11 a IND-13: a operação", () => {
  it("equipe, sistema e vagas do período; a agenda sem ninguém alocado fica vazia", async () => {
    const r = await unitIndicators(management);
    expect(r.body.operations.slots.offered).toBeGreaterThan(0);
    expect(r.body.operations.slots.taken).toBeGreaterThanOrEqual(2);
    expect(r.body.operations.system).toMatchObject({ recalls: 0, skips: 0 });
    expect(r.body.operations.team.breakMin).toBeGreaterThanOrEqual(0);
    expect(r.body.operations.agenda).toEqual({ queues: [], refusals: 0, askedStillNeed: 0 });
  });
});
