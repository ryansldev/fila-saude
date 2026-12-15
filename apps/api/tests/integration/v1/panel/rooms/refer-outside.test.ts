import type { MyEntry } from "@fila-saude/schemas/queue";
import { and, desc, eq } from "drizzle-orm";
import { audit } from "infra/database/municipal/schema/audit";
import { entry } from "infra/database/municipal/schema/entry";
import webserver from "infra/webserver";
import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation } from "tests/panel";
import { CAPTCHA_OK, queueScenario, ROUTINE, seat, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;
let physician: string;
let ana: Awaited<ReturnType<typeof orchestrator.loginPatient>>;
let anaEntry: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  physician = (await loggedInUser(c.slug, c.manager, "medica", occupation(c.unitId, "physician"))).cookie;
  ana = await orchestrator.loginPatient(orchestrator.registrationData({ name: "Ana" }));
  const r = await fetch(`${webserver.origin}/v1/municipalities/${c.slug}/sessions/${c.sessionId}/sign-ups`, {
    method: "POST",
    headers: { cookie: ana.cookie, "content-type": "application/json", ...CAPTCHA_OK },
    body: JSON.stringify({ forWhom: { kind: "me" }, answers: ROUTINE }),
  });
  anaEntry = ((await r.json()) as { entryId: string }).entryId;
  const bruno = (await signUpPerson(c.slug, c.sessionId, "Bruno")).id;
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
  const reception = (await loggedInUser(c.slug, c.manager, "recepcao", occupation(c.unitId, "reception"))).cookie;
  for (const entryId of [anaEntry, bruno])
    await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, { entryId, result: "matches" });
});
afterAll(() => orchestrator.dropMunicipalities());

const cmd = async (cookie: string, command: string, body: unknown = {}) => {
  await seat(c.slug, c.e1, cookie);
  return c.request("POST", `/v1/panel/rooms/${c.e1}/${command}`, cookie, body);
};
const mine = async () => {
  const r = await fetch(`${webserver.origin}/v1/municipalities/${c.slug}/mine`, { headers: { cookie: ana.cookie } });
  return ((await r.json()) as MyEntry[])[0];
};

describe("RN-CHAM-04 (AD-088): encaminhar para fora da unidade", () => {
  it("a estação diz se quem opera encaminha para fora: o médico sim, o enfermeiro não", async () => {
    await seat(c.slug, c.e1, physician);
    expect((await c.request("GET", `/v1/panel/rooms/${c.e1}/operation`, physician)).body.refersOutside).toBe(true);
    await seat(c.slug, c.e1, c.nurse);
    expect((await c.request("GET", `/v1/panel/rooms/${c.e1}/operation`, c.nurse)).body.refersOutside).toBe(false);
  });

  it("só o médico encaminha para fora; o nome tem limite e é obrigatório em outro serviço", async () => {
    expect((await cmd(c.nurse, "call")).body.called.name).toBe("Ana");
    const nurse = await cmd(c.nurse, "finish", { outside: { kind: "upa", place: null } });
    expect(nurse.status).toBe(403);
    expect(nurse.body.message).toBe("Só o médico encaminha para fora da unidade.");
    const long = await cmd(physician, "finish", { outside: { kind: "hospital", place: "x".repeat(81) } });
    expect(long.status).toBe(400);
    const other = await cmd(physician, "finish", { outside: { kind: "other", place: " " } });
    expect(other.status).toBe(409);
    expect(other.body.error).toBe("outside_place_required");
  });

  it("o médico encaminha: a entrada termina, o app mostra para onde e a auditoria não guarda o tipo", async () => {
    const r = await cmd(physician, "call", { outside: { kind: "hospital", place: "Trauma" } });
    expect(r.status).toBe(200);
    expect(r.body.called.name).toBe("Bruno");
    expect(await mine()).toMatchObject({ referredOutside: { kind: "hospital", place: "Trauma" } });
    const [saved] = await orchestrator
      .municipalityDatabase(c.slug)
      .select({ state: entry.state })
      .from(entry)
      .where(eq(entry.id, anaEntry));
    expect(saved?.state).toBe("completed");
    const [logged] = await orchestrator
      .municipalityDatabase(c.slug)
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, c.e1)))
      .orderBy(desc(audit.at))
      .limit(1);
    expect(logged?.data).toMatchObject({ command: "call", referredOutside: true });
    expect(JSON.stringify(logged?.data)).not.toMatch(/hospital|Trauma/);
  });
});
