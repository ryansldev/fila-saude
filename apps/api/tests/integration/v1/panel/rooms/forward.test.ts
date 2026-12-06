import { eq } from "drizzle-orm";
import { audit } from "infra/database/municipal/schema/audit";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation } from "tests/panel";
import { queueScenario, seat, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// AD-085, fatia 6: finalizar encaminhando a um destino do mesmo caminho, ou "não encaminhar".

let c: Awaited<ReturnType<typeof queueScenario>>;
let t1: string;
let dressingId: string;
let reception: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario({ triage: true, dressing: true });
  t1 = c.t1 as string;
  dressingId = c.dressingId as string;
  reception = (await loggedInUser(c.slug, c.manager, "reception", occupation(c.unitId, "reception"))).cookie;
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
});
afterAll(() => orchestrator.dropMunicipalities());

/** Uma pessoa presente, chamada na Triagem e na sala ("Compareceu"). */
async function calledInTriage(name: string) {
  const e = await signUpPerson(c.slug, c.sessionId, name);
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, {
    entryId: e.id,
    result: "matches",
  });
  await seat(c.slug, t1, c.nurse);
  const called = await c.request("POST", `/v1/panel/rooms/${t1}/call`, c.nurse, {});
  expect(called.body.called?.name).toContain(name);
  await c.request("POST", `/v1/panel/rooms/${t1}/showed-up`, c.nurse, {});
  return e.id;
}

async function queueOf(entryId: string) {
  const [row] = await orchestrator
    .municipalityDatabase(c.slug)
    .select({ day: sessionDay.day })
    .from(sessionDay)
    .where(eq(sessionDay.sessionId, c.sessionId));
  return row?.day.items.find((i) => i.entryId === entryId);
}

describe("finalizar encaminhando (AD-085)", () => {
  it("a estação da fila que encaminha mostra os destinos, com a mais comum marcada", async () => {
    await seat(c.slug, t1, c.nurse);
    const r = await c.request("GET", `/v1/panel/rooms/${t1}/operation`, c.nurse);
    expect(r.body.destinations).toEqual([
      { queueId: c.careId, name: "Consulta", mostCommon: true },
      { queueId: dressingId, name: "Curativo", mostCommon: false },
    ]);
    await seat(c.slug, c.e1, c.nurse);
    expect((await c.request("GET", `/v1/panel/rooms/${c.e1}/operation`, c.nurse)).body.destinations).toEqual([]);
  });

  it("finalizar com o Curativo leva a pessoa presente para lá, com a cor; a auditoria diz o destino", async () => {
    const id = await calledInTriage("Ana");
    const r = await c.request("POST", `/v1/panel/rooms/${t1}/finish`, c.nurse, {
      confirmedRisk: "urgent",
      destination: dressingId,
    });
    expect(r.status).toBe(200);
    expect(await queueOf(id)).toMatchObject({ queueId: dressingId, state: "present", risk: "urgent" });
    const rows = await orchestrator.municipalityDatabase(c.slug).select({ data: audit.data }).from(audit);
    expect(rows.map((x) => x.data)).toContainEqual(
      expect.objectContaining({ command: "finish", destination: dressingId }),
    );
  });

  it("não encaminhar termina o atendimento na Triagem", async () => {
    const id = await calledInTriage("Bruno");
    const r = await c.request("POST", `/v1/panel/rooms/${t1}/finish`, c.nurse, {
      confirmedRisk: "attention",
      destination: null,
    });
    expect(r.status).toBe(200);
    expect(await queueOf(id)).toMatchObject({ state: "done_in_queue" });
  });

  it("um destino fora da lista da fila é recusado", async () => {
    await calledInTriage("Carla");
    const r = await c.request("POST", `/v1/panel/rooms/${t1}/finish`, c.nurse, {
      confirmedRisk: "attention",
      destination: c.queueId,
    });
    expect(r).toMatchObject({ status: 409, body: { error: "invalid_destination" } });
  });
});
