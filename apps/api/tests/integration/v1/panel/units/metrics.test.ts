import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation, sms, UNIT, unitManagerRoles } from "tests/panel";
import { queueScenario, seat, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;
let management: string;
let reception: string;
const entries: Record<string, string> = {};

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  management = (await loggedInUser(c.slug, c.manager, "gestao", sms())).cookie;
  reception = (await loggedInUser(c.slug, c.manager, "recep", occupation(c.unitId, "reception"))).cookie;
  entries.ana = (await signUpPerson(c.slug, c.sessionId, "Ana Clínico")).id;
  entries.bia = (await signUpPerson(c.slug, c.sessionId, "Bia Clínico")).id;
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
});
afterAll(() => orchestrator.dropMunicipalities());

const metrics = (cookie: string, query = "") => c.request("GET", `/v1/panel/units/${c.unitId}/metrics${query}`, cookie);

describe("resumo do dia da unidade (RNF-MET-02, AD-095)", () => {
  it("a gestão da SMS e o gerente da unidade veem; a equipe da fila e o gerente de outra unidade, não", async () => {
    expect((await metrics(management)).status).toBe(200);
    expect((await metrics(c.admin)).status).toBe(200);
    expect((await metrics(c.nurse)).status).toBe(403);
    const other = (await c.request("POST", "/v1/panel/units", c.manager, { ...UNIT, name: "UBS Norte" })).body
      .id as string;
    const otherManager = (await loggedInUser(c.slug, c.manager, "outro", unitManagerRoles(other))).cookie;
    expect((await metrics(otherManager)).status).toBe(403);
  });

  it("sem data, abre em hoje com a sessão aberta, até agora", async () => {
    const r = await metrics(management);
    expect(r.body).toMatchObject({ fallback: false, hasHistory: true, empty: false, open: true });
    expect(r.body.date).toBe(r.body.today);
    // As inscrições do teste não têm conta responsável: nenhuma conta como "pelo app".
    expect(r.body.people).toMatchObject({ entered: 2, inQueue: 2, viaApp: 0 });
  });

  it("dia sem sessão: vazio, sem cair para outro dia", async () => {
    const r = await metrics(management, "?date=2020-01-01");
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ date: "2020-01-01", fallback: false, hasHistory: true, empty: true });
  });

  it("data inválida: 400", async () => {
    expect((await metrics(management, "?date=2026-02-30")).status).toBe(400);
    expect((await metrics(management, "?date=ontem")).status).toBe(400);
  });

  it("a espera conta da chegada à chamada, e os atendidos batem com o Atendimentos do dia", async () => {
    await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, {
      entryId: entries.ana,
      result: "matches",
    });
    await seat(c.slug, c.e1, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e1}/call`, c.nurse, {});
    await c.request("POST", `/v1/panel/rooms/${c.e1}/finish`, c.nurse, {});
    const r = await metrics(management);
    expect(r.body.people).toMatchObject({ entered: 2, attended: 1, inQueue: 1 });
    expect(r.body.wait).toEqual({ averageMin: 0, longest: { queue: "Clínico", min: 0 }, calledFromHome: 0 });
    expect(r.body.byQueue).toEqual([{ queue: "Clínico", averageMin: 0, longestMin: 0 }]);
    const list = await c.request("GET", `/v1/panel/units/${c.unitId}/today-list`, c.admin);
    expect(list.body.sessions[0].counts.attended).toBe(r.body.people.attended);
  });
});

describe("resumo do dia: o último dia com dados é o último em que alguém entrou (AD-095)", () => {
  it("unidade com a sessão de hoje aberta e ninguém inscrito ainda: sem dia com dados, sem botão para outro dia", async () => {
    const e = await queueScenario();
    await e.request("POST", `/v1/panel/sessions/${e.sessionId}/open`, e.admin);
    const r = await e.request("GET", `/v1/panel/units/${e.unitId}/metrics`, e.admin);
    expect(r.body).toMatchObject({ fallback: false, hasHistory: false, empty: true, open: true });
  });
});
