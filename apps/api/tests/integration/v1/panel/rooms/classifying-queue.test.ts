import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation } from "tests/panel";
import { queueScenario, seat, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// RN-PERF-05 (Cofen 661/2021): a fila que classifica é do enfermeiro. Sem o acolhimento (AD-085), o técnico não
// opera a triagem; ele volta a chamar nas filas que o aceitarem (fatia 2 do plano das salas).
let c: Awaited<ReturnType<typeof queueScenario>>;
let t1: string;
let technician: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario({ triage: true });
  t1 = c.t1 as string;
  const reception = (await loggedInUser(c.slug, c.manager, "reception", occupation(c.unitId, "reception"))).cookie;
  technician = (await loggedInUser(c.slug, c.manager, "tecnico", occupation(c.unitId, "nursing_technician"))).cookie;
  const entryId = (await signUpPerson(c.slug, c.sessionId, "Ana")).id;
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, { entryId, result: "matches" });
});
afterAll(() => orchestrator.dropMunicipalities());

const as = async (cookie: string, command: string, body: unknown = {}) => {
  await seat(c.slug, t1, cookie);
  return c.request("POST", `/v1/panel/rooms/${t1}/${command}`, cookie, body);
};

describe("a fila que classifica é do enfermeiro", () => {
  it("o técnico não chama na triagem", async () => {
    expect((await as(technician, "call")).status).toBe(403);
  });

  it("o enfermeiro chama e só finaliza com a cor; a pessoa segue para o atendimento", async () => {
    expect((await as(c.nurse, "call")).body).toMatchObject({ called: { name: "Ana" }, classifies: true });
    await as(c.nurse, "showed-up");
    expect((await as(c.nurse, "finish")).status).toBe(422);
    expect((await as(c.nurse, "finish", { confirmedRisk: "attention" })).status).toBe(200);
  });
});
