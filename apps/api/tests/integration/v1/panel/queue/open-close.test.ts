import { session, sessionRoom } from "infra/database/municipal/schema/session";
import orchestrator from "tests/orchestrator";
import { grant, loggedInUser, occupation } from "tests/panel";
import { queueScenario, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
});
afterAll(() => orchestrator.dropMunicipalities());

describe("abrir, ver a fila e encerrar a sessão (T3.4, T3.9)", () => {
  it("F1: a fila depende da atribuição — ACS que só agenda e gestão municipal (sem ação da fila) levam 403; recepção vê", async () => {
    const acs = (
      await loggedInUser(c.slug, c.manager, "community_health_agent", {
        occupation: "community_health_agent",
        roles: [grant("scheduler", c.unitId)],
      })
    ).cookie;
    expect((await c.request("GET", `/v1/panel/sessions/${c.sessionId}/list`, c.manager)).status).toBe(403);
    expect((await c.request("GET", `/v1/panel/units/${c.unitId}/today-list`, c.manager)).status).toBe(403);
    const reception = (await loggedInUser(c.slug, c.manager, "recep", occupation(c.unitId, "reception"))).cookie;
    expect((await c.request("GET", `/v1/panel/units/${c.unitId}/today-list`, acs)).status).toBe(403);
    expect((await c.request("GET", `/v1/panel/sessions/${c.sessionId}/list`, acs)).status).toBe(403);
    expect((await c.request("GET", `/v1/panel/sessions/${c.sessionId}/list`, reception)).status).toBe(200);
  });

  it("F1: quem opera vê as sessões de hoje; de outra unidade, 403", async () => {
    const r = await c.request("GET", `/v1/panel/units/${c.unitId}/today-list`, c.nurse);
    expect(r.status).toBe(200);
    expect(r.body.sessions.map((s: { id: string; queue: string }) => [s.id, s.queue])).toEqual([
      [c.sessionId, "Clínico"],
    ]);
    const other = await orchestrator.createDirectUnit(c.slug, "UBS Norte");
    expect((await c.request("GET", `/v1/panel/units/${other}/today-list`, c.nurse)).status).toBe(403);
  });

  it("RN-FILA-01: abrir põe as confirmadas na fila, remotas e numeradas pela inscrição", async () => {
    await signUpPerson(c.slug, c.sessionId, "Ana Lima");
    await signUpPerson(c.slug, c.sessionId, "Bruno Reis");
    const without = await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.nurse);
    expect(without.status).toBe(403);
    const r = await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
    expect(r.status).toBe(200);
    expect(r.body.session.state).toBe("open");
    expect(
      r.body.items.map((i: { ticket: string; name: string; state: string }) => [i.ticket, i.name, i.state]),
    ).toEqual([
      ["C-001", "Ana Lima", "remote"],
      ["C-002", "Bruno Reis", "remote"],
    ]);
    expect((await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin)).status).toBe(409);
  });

  it("inscrição com a sessão aberta entra direto na fila com o próximo número", async () => {
    await signUpPerson(c.slug, c.sessionId, "Carla Dias");
    const dayList = await c.request("GET", `/v1/panel/sessions/${c.sessionId}/list`, c.nurse);
    expect(dayList.status).toBe(200);
    expect(dayList.body.items.at(-1)).toMatchObject({ ticket: "C-003", name: "Carla Dias", state: "remote" });
  });

  it("RN-SES-02: encerrar remaneja quem não teve a vez passada; sessão fica encerrada", async () => {
    const r = await c.request("POST", `/v1/panel/sessions/${c.sessionId}/close`, c.admin);
    expect(r.status).toBe(200);
    expect(r.body.session.state).toBe("closed");
    expect(new Set(r.body.items.map((i: { state: string }) => i.state))).toEqual(new Set(["reassigned"]));
    expect((await c.request("POST", `/v1/panel/sessions/${c.sessionId}/close`, c.admin)).status).toBe(409);
  });
});

describe("a senha segue no dia (AD-085)", () => {
  it("não abre a segunda sessão da fila com a primeira ainda aberta (as duas dariam a mesma senha)", async () => {
    const t = await queueScenario();
    expect((await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin)).status).toBe(200);
    // A da tarde, gravada direto (o cadastro recusaria pela sobreposição): a da manhã passou da hora e segue aberta.
    const db = orchestrator.municipalityDatabase(t.slug);
    const start = Date.now() + 60_000;
    const [s] = await db
      .insert(session)
      .values({ queueId: t.queueId, start: new Date(start), end: new Date(start + 3600_000), slots: 5 })
      .returning();
    await db.insert(sessionRoom).values({ sessionId: s?.id as string, roomId: t.e1, queueId: t.queueId });
    expect(await t.request("POST", `/v1/panel/sessions/${s?.id}/open`, t.admin)).toMatchObject({
      status: 409,
      body: { error: "session_open" },
    });
  });
});
