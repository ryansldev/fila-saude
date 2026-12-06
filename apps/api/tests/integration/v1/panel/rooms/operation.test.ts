import { and, desc, eq } from "drizzle-orm";
import { audit } from "infra/database/municipal/schema/audit";
import { entry } from "infra/database/municipal/schema/entry";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import { tv } from "infra/database/municipal/schema/tv";
import { unit } from "infra/database/municipal/schema/unit";
import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation } from "tests/panel";
import { queueInput, queueScenario, seat, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;
let reception: string;
let technician: string;
let physician: string;
// Uma pessoa, uma sala (AD-086): a Sala 2 tem outra enfermeira.
let nurse2: string;
const entries: Record<string, string> = {};

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  reception = (await loggedInUser(c.slug, c.manager, "reception", occupation(c.unitId, "reception"))).cookie;
  technician = (await loggedInUser(c.slug, c.manager, "tecnico", occupation(c.unitId, "nursing_technician"))).cookie;
  physician = (await loggedInUser(c.slug, c.manager, "medica", occupation(c.unitId, "physician"))).cookie;
  nurse2 = (await loggedInUser(c.slug, c.manager, "enfermeira2", occupation(c.unitId, "nurse"))).cookie;
  for (const name of ["Ana", "Bruno", "Carla"]) entries[name] = (await signUpPerson(c.slug, c.sessionId, name)).id;
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
});
afterAll(() => orchestrator.dropMunicipalities());

// A pessoa entra na sala antes do comando (AD-086), como a estação faz ao escolher a sala.
const op = async (roomId: string, cookie: string, command?: string) => {
  if (!command) return c.request("GET", `/v1/panel/rooms/${roomId}/operation`, cookie);
  await seat(c.slug, roomId, cookie);
  return c.request("POST", `/v1/panel/rooms/${roomId}/${command}`, cookie, {});
};
const attendance = (name: string, cookie = reception) =>
  c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, cookie, {
    entryId: entries[name],
    result: "matches",
  });

describe("estação de chamada (T3.7)", () => {
  it("RN-FILA-05: só a recepção marca presença; remoto não é chamado", async () => {
    expect((await op(c.e1, c.nurse, "call")).body.notice).toBe("nobody_waiting");
    expect((await attendance("Ana", c.nurse)).status).toBe(403);
    for (const n of ["Ana", "Bruno", "Carla"]) expect((await attendance(n)).status).toBe(200);
    const r = await op(c.e1, c.nurse);
    expect(r.body).toMatchObject({ room: { name: "Sala 1" }, called: null, waiting: 3 });
  });

  it("PD-46: gerente não opera; o técnico, sem o acolhimento (AD-085), também não", async () => {
    expect((await op(c.e1, c.admin, "call")).status).toBe(403);
    expect((await op(c.e1, technician, "call")).status).toBe(403);
  });

  it("PD-46: profissional de atendimento (médica) opera a estação de atendimento", async () => {
    expect((await op(c.e1, physician)).status).toBe(200);
  });

  it("INV-04 / L-003: duas estações chamando ao mesmo tempo recebem pacientes diferentes", async () => {
    const [a, b] = await Promise.all([op(c.e1, c.nurse, "call"), op(c.e2, nurse2, "call")]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    const names = [a.body.called.name, b.body.called.name].sort();
    expect(names).toEqual(["Ana", "Bruno"]);
  });

  it("RN-CHAM-02/03: rechamar mantém; não compareceu pula; finalizar conclui a entrada", async () => {
    const r = await op(c.e1, c.nurse, "recall");
    expect(r.status).toBe(200);
    const calledE1 = r.body.called.name as string;
    const ticketE1 = r.body.called.ticket as string;
    const skip = await op(c.e1, c.nurse, "no-show");
    expect(skip.body.called).toBeNull();
    // A auditoria guarda sobre quem foi o "não compareceu" (antes) e quem ficou chamado (depois).
    const [logged] = await orchestrator
      .municipalityDatabase(c.slug)
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, c.e1)))
      .orderBy(desc(audit.at))
      .limit(1);
    expect(logged?.data).toMatchObject({ command: "no-show", before: ticketE1, after: null });
    const end = await op(c.e2, nurse2, "finish");
    expect(end.body.called).toBeNull();
    const nameE2 = calledE1 === "Ana" ? "Bruno" : "Ana";
    const [row] = await orchestrator
      .municipalityDatabase(c.slug)
      .select({ state: entry.state })
      .from(entry)
      .where(eq(entry.id, entries[nameE2] as string));
    expect(row?.state).toBe("completed");
  });

  it("RN-CHAM-01: chamar sem ninguém finaliza o chamado e avisa", async () => {
    // Restam Carla e quem foi pulado (presente de novo); chama até esvaziar.
    let r = await op(c.e1, c.nurse, "call");
    for (let i = 0; i < 4 && r.body.notice === null; i++) r = await op(c.e1, c.nurse, "call");
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ called: null, notice: "nobody_waiting", waiting: 0 });
  });

  it("RN-TV-07 (AD-083): com TV, toda sala espera a última senha chamada na unidade sair do destaque; sem TV, nada", async () => {
    expect((await op(c.e1, c.nurse)).body.callAgainAt).toBeNull();
    const db = orchestrator.municipalityDatabase(c.slug);
    await db.insert(tv).values({ code: "654321", tokenHash: "hash-destaque", unitId: c.unitId, pairedAt: new Date() });
    const lastCall = async () => {
      const [row] = await db
        .select({ day: sessionDay.day })
        .from(sessionDay)
        .where(eq(sessionDay.sessionId, c.sessionId));
      const calls = (row?.day as { calls: { at: number; recalls?: number[] }[] }).calls;
      return Math.max(...calls.flatMap((x) => [x.at, ...(x.recalls ?? [])]));
    };
    const expected = new Date((await lastCall()) + 10_000).toISOString();
    // A chamada de qualquer sala segura todas: as duas estações esperam a mesma hora.
    expect((await op(c.e1, c.nurse)).body.callAgainAt).toBe(expected);
    expect((await op(c.e2, c.nurse)).body.callAgainAt).toBe(expected);
    // O destaque mudado com a sessão aberta vale na hora, como na TV.
    await db
      .update(unit)
      .set({ config: { tvHighlightSeconds: 20 } })
      .where(eq(unit.id, c.unitId));
    expect((await op(c.e1, c.nurse)).body.callAgainAt).toBe(new Date((await lastCall()) + 20_000).toISOString());
  });

  it("RN-TV-07 (AD-083): a TV é da unidade; a chamada de outra sessão aberta (outro serviço) também segura", async () => {
    const queueId = (
      await c.request(
        "POST",
        `/v1/panel/units/${c.unitId}/queues`,
        c.admin,
        queueInput({ name: "Curativos", prefix: "V" }),
      )
    ).body.id as string;
    const e3 = (await c.request("POST", `/v1/panel/units/${c.unitId}/rooms`, c.admin, { name: "Sala 3" })).body
      .id as string;
    const now = Date.now();
    const other = (
      await c.request("POST", `/v1/panel/units/${c.unitId}/sessions`, c.admin, {
        queueId,
        bands: [{ start: new Date(now - 60_000).toISOString(), end: new Date(now + 3 * 3600_000).toISOString() }],
        slots: 5,
        visibility: "public",
        waivesPreRegistration: false,
        professional: null,
        rooms: [{ roomId: e3, queueId }],
      })
    ).body.id as string;
    const dora = (await signUpPerson(c.slug, other, "Dora")).id;
    await c.request("POST", `/v1/panel/sessions/${other}/open`, c.admin);
    await c.request("POST", `/v1/panel/sessions/${other}/attendance`, reception, { entryId: dora, result: "matches" });
    const called = await op(e3, c.nurse, "call");
    expect(called.body.called?.name).toBe("Dora");
    // A Sala 1 (outra sessão) espera a senha da Dora sair do destaque, como a Sala 3.
    expect((await op(c.e1, c.nurse)).body.callAgainAt).toBe(called.body.callAgainAt);
    expect(Date.parse(called.body.callAgainAt) - Date.parse(called.body.called.calledAt)).toBe(20_000);
  });
});
