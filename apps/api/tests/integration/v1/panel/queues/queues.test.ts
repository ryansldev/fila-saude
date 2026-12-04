import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { audit } from "infra/database/municipal/schema/audit";
import { room as roomTable } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import orchestrator from "tests/orchestrator";
import { loggedInUser, municipalityWithUnit, occupation, UNIT, unitManagerRoles } from "tests/panel";
import { INTERNAL, queueInput } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let slug: string;
let manager: string;
let unitId: string;
let admin: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  ({ slug, manager, unitId } = await municipalityWithUnit());
  admin = (await loggedInUser(slug, manager, "admin", unitManagerRoles(unitId))).cookie;
});
afterAll(() => orchestrator.dropMunicipalities());

const request = (m: string, c: string, cookie: string, body?: unknown) =>
  orchestrator.panelRequest(slug, m, c, { cookie, ...(body !== undefined ? { body } : {}) });
const queue = (prefix: string | null, extra: object = {}) => queueInput({ name: `Fila ${prefix}`, prefix, ...extra });
const create = (body: unknown, cookie = admin, u = unitId) =>
  request("POST", `/v1/panel/units/${u}/queues`, cookie, body);
const REGULATION = [{ channel: "regulation", releaseBefore: "opening" }];

describe("filas (AD-085)", () => {
  it("admin cria a fila com canais, quem atende e o tempo médio; a interna, sem letra, manda para outra", async () => {
    const clinic = await create(queue(null, { name: "Consulta", ...INTERNAL, occupations: ["physician"] }));
    expect(clinic).toMatchObject({ status: 201, body: { prefix: null, channels: INTERNAL.channels } });
    const triage = await create(
      queue("C", {
        classifiesRisk: true,
        occupations: ["nurse"],
        destinations: [clinic.body.id],
        mostCommon: clinic.body.id,
        averageTimeMin: 5,
      }),
    );
    expect(triage).toMatchObject({
      status: 201,
      body: { prefix: "C", classifiesRisk: true, destinations: [clinic.body.id], averageTimeMin: 5, active: true },
    });
    const list = await request("GET", `/v1/panel/units/${unitId}/queues`, admin);
    expect(list.body).toHaveLength(2);
  });

  it("os erros da fila vêm por campo: sem letra fora da interna, técnico na que classifica, destino de fora", async () => {
    const r = await create(
      queue(null, {
        name: "X",
        classifiesRisk: true,
        occupations: ["nurse", "nursing_technician"],
        destinations: [randomUUID()],
        mostCommon: null,
      }),
    );
    expect(r).toMatchObject({
      status: 400,
      body: {
        error: "invalid_input",
        fields: {
          prefix: ["escolha a letra da senha"],
          occupations: ["com classificação de risco, só o enfermeiro atende"],
          destinations: ["escolha filas desta unidade"],
        },
      },
    });
  });

  it("letra repetida na unidade → 409; em outra unidade, aceita", async () => {
    expect(await create(queue("C"))).toMatchObject({ status: 409, body: { error: "prefix_in_use" } });
    const u2 = await request("POST", "/v1/panel/units", manager, { ...UNIT, name: "UBS 2" });
    const admin2 = (await loggedInUser(slug, manager, "admin2", unitManagerRoles(u2.body.id))).cookie;
    expect((await create(queue("C"), admin2, u2.body.id)).status).toBe(201);
    const s1 = (await request("GET", `/v1/panel/units/${unitId}/queues`, admin)).body[0];
    expect((await request("PATCH", `/v1/panel/queues/${s1.id}`, admin2, { name: "invasão" })).status).toBe(403);
  });

  it("classificar muda com sessão planejada; com sessão aberta → 409 session_open", async () => {
    const s = (await create(queue("T"))).body;
    const db = orchestrator.municipalityDatabase(slug);
    const [x] = await db
      .insert(session)
      .values({ queueId: s.id, start: new Date(Date.now() + 864e5), end: new Date(Date.now() + 9e7) })
      .returning();
    const toNurse = { classifiesRisk: true, occupations: ["nurse"] };
    expect((await request("PATCH", `/v1/panel/queues/${s.id}`, admin, toNurse)).status).toBe(200);
    await db
      .update(session)
      .set({ state: "open" })
      .where(eq(session.id, x?.id as string));
    expect(await request("PATCH", `/v1/panel/queues/${s.id}`, admin, { classifiesRisk: false })).toMatchObject({
      status: 409,
      body: { error: "session_open" },
    });
    // O que não mexe no caminho muda com a sessão aberta.
    expect((await request("PATCH", `/v1/panel/queues/${s.id}`, admin, { averageTimeMin: 7 })).status).toBe(200);
  });

  it("o caminho de uma sessão planejada não muda por baixo dela: destino e fila interna → 409 session_path", async () => {
    const db = orchestrator.municipalityDatabase(slug);
    const clinic = (await create(queue(null, { name: "Consulta P", ...INTERNAL, occupations: ["physician"] }))).body;
    const other = (await create(queue(null, { name: "Outra P", ...INTERNAL, occupations: ["physician"] }))).body;
    const entryQ = (await create(queue("P", { destinations: [clinic.id], mostCommon: clinic.id }))).body;
    const [r1] = await db.insert(roomTable).values({ unitId, name: "Sala P1" }).returning();
    const [r2] = await db.insert(roomTable).values({ unitId, name: "Sala P2" }).returning();
    const [x] = await db
      .insert(session)
      .values({ queueId: entryQ.id, start: new Date(Date.now() + 864e5), end: new Date(Date.now() + 9e7) })
      .returning();
    await db.insert(sessionRoom).values([
      { sessionId: x?.id as string, roomId: r1?.id as string, queueId: entryQ.id },
      { sessionId: x?.id as string, roomId: r2?.id as string, queueId: clinic.id },
    ]);
    const patch = (id: string, body: object) => request("PATCH", `/v1/panel/queues/${id}`, admin, body);
    const blocked = { status: 409, body: { error: "session_path" } };
    // Tirar a Consulta do caminho, ou somar outra interna sem sala, deixaria a sessão sem salas certas.
    expect(await patch(entryQ.id, { destinations: [], mostCommon: null })).toMatchObject(blocked);
    expect(await patch(entryQ.id, { destinations: [clinic.id, other.id] })).toMatchObject(blocked);
    // A Consulta deixar de ser interna também a tira do caminho; a de entrada virar interna, idem.
    expect(await patch(clinic.id, { prefix: "K", channels: queueInput().channels })).toMatchObject(blocked);
    expect(await patch(entryQ.id, INTERNAL)).toMatchObject(blocked);
    // Sessão planejada sem salas: a de entrada virar interna também é recusada (abrir daria erro).
    const bare = (await create(queue("PB"))).body;
    await db
      .insert(session)
      .values({ queueId: bare.id, start: new Date(Date.now() + 864e5), end: new Date(Date.now() + 9e7) });
    expect(await patch(bare.id, INTERNAL)).toMatchObject(blocked);
    // Corpo vazio não muda nada.
    expect((await patch(bare.id, {})).status).toBe(200);
    // Destino que não entra no caminho (uma fila de entrada) não mexe na sessão.
    const ext = (await create(queue("PX"))).body;
    expect((await patch(entryQ.id, { destinations: [clinic.id, ext.id] })).status).toBe(200);
  });

  it("sessão aberta: a interna do caminho também não muda a classificação; destinos em outra ordem não contam", async () => {
    const db = orchestrator.municipalityDatabase(slug);
    const inner = (await create(queue(null, { name: "Consulta Q", ...INTERNAL, occupations: ["physician"] }))).body;
    const ext = (await create(queue("QX"))).body;
    const entryQ = (await create(queue("Q", { destinations: [inner.id, ext.id], mostCommon: inner.id }))).body;
    const [r1] = await db.insert(roomTable).values({ unitId, name: "Sala Q1" }).returning();
    const [r2] = await db.insert(roomTable).values({ unitId, name: "Sala Q2" }).returning();
    const [x] = await db
      .insert(session)
      .values({
        queueId: entryQ.id,
        state: "open",
        start: new Date(Date.now() - 36e5),
        end: new Date(Date.now() + 36e5),
      })
      .returning();
    await db.insert(sessionRoom).values([
      { sessionId: x?.id as string, roomId: r1?.id as string, queueId: entryQ.id },
      { sessionId: x?.id as string, roomId: r2?.id as string, queueId: inner.id },
    ]);
    const patch = (id: string, body: object) => request("PATCH", `/v1/panel/queues/${id}`, admin, body);
    expect(await patch(inner.id, { classifiesRisk: true, occupations: ["nurse"] })).toMatchObject({
      status: 409,
      body: { error: "session_open" },
    });
    expect((await patch(entryQ.id, { destinations: [ext.id, inner.id] })).status).toBe(200);
  });

  it("tirar um caminho de chegada com vagas dele numa sessão planejada → 409 session_channel_slots", async () => {
    const db = orchestrator.municipalityDatabase(slug);
    const q = (await create(queue("CS"))).body;
    await db.insert(session).values({
      queueId: q.id,
      slots: 5,
      channelSlots: { app: 3, desk: 2 },
      start: new Date(Date.now() + 864e5),
      end: new Date(Date.now() + 9e7),
    });
    const appOnly = [{ channel: "app", releaseBefore: "opening" }];
    expect(await request("PATCH", `/v1/panel/queues/${q.id}`, admin, { channels: appOnly })).toMatchObject({
      status: 409,
      body: { error: "session_channel_slots" },
    });
  });

  it("tirar o app da fila: com sessão pública aberta → 409 regulated_queue; com entradas ativas → 409", async () => {
    const db = orchestrator.municipalityDatabase(slug);
    const deskOnly = { channels: [{ channel: "desk", releaseBefore: "opening" }] };
    const open = (await create(queue("AP"))).body;
    await db.insert(session).values({
      queueId: open.id,
      state: "open",
      visibility: "public",
      start: new Date(Date.now() - 36e5),
      end: new Date(Date.now() + 36e5),
    });
    expect(await request("PATCH", `/v1/panel/queues/${open.id}`, admin, deskOnly)).toMatchObject({
      status: 409,
      body: { error: "regulated_queue" },
    });
    const listed = (await create(queue("AL"))).body;
    const { joinWaitlist } = await import("infra/queue/entries");
    await joinWaitlist(db, {
      queueId: listed.id,
      person: { name: "Ana", birthDate: "1990-01-01", cpf: null, patientId: null },
      guardianPatientId: null,
      answers: { alarms: [], reason: "follow_up", severity: null, conditions: [], groups: [] },
      now: Date.now(),
    });
    expect(await request("PATCH", `/v1/panel/queues/${listed.id}`, admin, deskOnly)).toMatchObject({
      status: 409,
      body: { error: "queue_has_entries" },
    });
  });

  it("virar interna com entradas ativas → 409 queue_has_entries", async () => {
    const s = (await create(queue("IN"))).body;
    const { joinWaitlist } = await import("infra/queue/entries");
    await joinWaitlist(orchestrator.municipalityDatabase(slug), {
      queueId: s.id,
      person: { name: "Ana", birthDate: "1990-01-01", cpf: null, patientId: null },
      guardianPatientId: null,
      answers: { alarms: [], reason: "follow_up", severity: null, conditions: [], groups: [] },
      now: Date.now(),
    });
    expect(await request("PATCH", `/v1/panel/queues/${s.id}`, admin, INTERNAL)).toMatchObject({
      status: 409,
      body: { error: "queue_has_entries" },
    });
  });

  it("PD-42: o modo (dos canais) com entradas ativas → 409 com a contagem; sem entradas, muda", async () => {
    const s = (await create(queue("M"))).body;
    expect((await request("PATCH", `/v1/panel/queues/${s.id}`, admin, { channels: REGULATION })).status).toBe(200);
    const { joinWaitlist } = await import("infra/queue/entries");
    await request("PATCH", `/v1/panel/queues/${s.id}`, admin, { channels: queueInput().channels });
    await joinWaitlist(orchestrator.municipalityDatabase(slug), {
      queueId: s.id,
      person: { name: "Ana", birthDate: "1990-01-01", cpf: null, patientId: null },
      guardianPatientId: null,
      answers: { alarms: [], reason: "follow_up", severity: null, conditions: [], groups: [] },
      now: Date.now(),
    });
    expect(await request("PATCH", `/v1/panel/queues/${s.id}`, admin, { channels: REGULATION })).toMatchObject({
      status: 409,
      body: { error: "queue_has_entries", data: { activeEntries: 1 } },
    });
  });

  it("recepção não configura → 403; INV-12: auditoria", async () => {
    const recep = (await loggedInUser(slug, manager, "recep", occupation(unitId, "reception"))).cookie;
    expect((await create(queue("R"), recep)).status).toBe(403);
    const rows = await orchestrator
      .municipalityDatabase(slug)
      .select()
      .from(audit)
      .where(eq(audit.targetKind, "queue"));
    expect(rows.length).toBeGreaterThan(0);
  });
});
