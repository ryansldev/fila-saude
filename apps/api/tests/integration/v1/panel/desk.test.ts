import { eq } from "drizzle-orm";
import database from "infra/database";
import { patient } from "infra/database/central/schema/auth";
import { audit } from "infra/database/municipal/schema/audit";
import { entry } from "infra/database/municipal/schema/entry";
import { localPerson } from "infra/database/municipal/schema/local-person";
import orchestrator from "tests/orchestrator";
import { grant, loggedInUser, occupation } from "tests/panel";
import { queueInput, queueScenario, ROUTINE } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const address = { postalCode: "01001000", street: "Rua A", number: "1", complement: null, neighborhood: "Centro" };
let c: Awaited<ReturnType<typeof queueScenario>>;
let reception: string;

const db = () => orchestrator.municipalityDatabase(c.slug);
const path = (rest = "") => `/v1/panel/units/${c.unitId}${rest}`;
const today = () => ({ kind: "today", sessionId: c.sessionId });
const jose = (extra: Record<string, unknown> = {}) => ({
  name: "José Alves",
  birthDate: "1950-05-05",
  cpf: orchestrator.generateCpf(),
  phone: null,
  hasDocument: true,
  address,
  noFixedAddress: false,
  ...extra,
});
const include = (person: unknown, extra: Record<string, unknown> = {}, cookie = reception) =>
  c.request("POST", path("/desk"), cookie, { person, to: today(), answers: ROUTINE, ...extra });
const list = async () => (await c.request("GET", path("/today-list"), reception)).body.items;
const inList = async (entryId: string) => (await list()).find((i: { entryId: string }) => i.entryId === entryId);
const setConfig = (config: Record<string, unknown>) => c.request("PATCH", path(), c.manager, { config });

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  reception = (await loggedInUser(c.slug, c.manager, "reception", occupation(c.unitId, "reception"))).cookie;
  await setConfig({ requiresPreRegistration: true });
});
afterAll(() => orchestrator.dropMunicipalities());

describe("incluir na fila de hoje (RN-FILA-03, AD-112)", () => {
  it("com a sessão fechada, recusa; as opções dizem quando abre", async () => {
    const o = (await c.request("GET", path("/desk"), reception)).body;
    expect(o).toMatchObject({
      asksAddress: true,
      sessions: [{ id: c.sessionId, state: "planned", remainingSlots: 20 }],
    });
    expect(o.queues).toEqual([{ id: c.queueId, name: "Clínico" }]);
    expect(await include(jose())).toMatchObject({ status: 409, body: { error: "session_closed" } });
    expect((await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin, {})).status).toBe(200);
  });

  it("com documento: entra presente, com senha e o cadastro já conferido, sem foto", async () => {
    const person = jose();
    const r = await include(person);
    expect(r).toMatchObject({ status: 201, body: { person: "José Alves", queue: "Clínico", hasDocument: true } });
    expect(r.body.ticket).toMatch(/^C-\d{3}$/);
    expect(await inList(r.body.entryId)).toMatchObject({
      state: "present",
      ticket: r.body.ticket,
      preRegistration: { code: r.body.code, state: "validated" },
    });
    const [a] = await db().select().from(audit).where(eq(audit.targetId, r.body.entryId));
    expect(a).toMatchObject({ action: "add_at_desk_and_mark_attendance", data: { to: "today", hasDocument: true } });
    expect(await include(person)).toMatchObject({ status: 409, body: { error: "duplicate" } });
    // Na próxima ida, o CPF traz o que já foi digitado.
    const known = await c.request("POST", path("/desk/person"), reception, { cpf: person.cpf });
    expect(known.body.person).toEqual({ name: "José Alves", birthDate: "1950-05-05", phone: null, address });
    const nobody = await c.request("POST", path("/desk/person"), reception, { cpf: orchestrator.generateCpf() });
    expect(nobody.body.person).toBeNull();
  });

  it("sem documento: entra igual e a recepção confere depois pelo ID, com o CPF do documento", async () => {
    const semDocumento = jose({ name: "Rita Sá", birthDate: "1960-01-01", cpf: null, hasDocument: false });
    const r = await include(semDocumento);
    expect(r).toMatchObject({ status: 201, body: { hasDocument: false } });
    expect(await inList(r.body.entryId)).toMatchObject({ state: "present", preRegistration: { state: "sent" } });
    const check = path(`/pre-registrations/${r.body.code}`);
    expect((await c.request("GET", check, reception)).body).toMatchObject({ atDesk: true, photo: null, state: "sent" });

    const taken = orchestrator.generateCpf();
    await include(jose({ name: "Outra Pessoa", cpf: taken }));
    expect(await c.request("POST", `${check}/check`, reception, { result: "matches", cpf: taken })).toMatchObject({
      status: 409,
      body: { error: "cpf_in_use" },
    });
    const cpf = orchestrator.generateCpf();
    const ok = await c.request("POST", `${check}/check`, reception, { result: "matches", cpf });
    expect(ok).toMatchObject({ status: 200, body: { state: "validated", cpf } });
    const [p] = await db().select().from(localPerson).where(eq(localPerson.cpf, cpf));
    expect(p).toMatchObject({ name: "Rita Sá" });
    expect(p?.documentVerifiedAt).not.toBeNull();
    expect(await inList(r.body.entryId)).toMatchObject({ state: "present", preRegistration: { state: "validated" } });
  });

  it("sem documento não aceita CPF", async () => {
    const r = await include(jose({ hasDocument: false }));
    expect(r.status).toBe(400);
    expect(r.body.fields["person.cpf"]).toBeDefined();
  });

  it("endereço: obrigatório onde a unidade pede, salvo sem endereço fixo", async () => {
    const r = await include(jose({ name: "Ivo Reis", address: null }));
    expect(r).toMatchObject({ status: 400, body: { fields: { "person.address": expect.anything() } } });
    expect((await include(jose({ name: "Ivo Reis", address: null, noFixedAddress: true }))).status).toBe(201);
    await setConfig({ requiresPreRegistration: false });
    expect((await include(jose({ name: "Lia Reis", address: null }))).status).toBe(201);
    await setConfig({ requiresPreRegistration: true });
  });

  it("emergência não entra; pensamentos de se machucar entram com apoio", async () => {
    const emergency = await include(jose({ name: "Ana Dor" }), { answers: { ...ROUTINE, alarms: ["chest_pain"] } });
    expect(emergency).toMatchObject({ status: 409, body: { error: "emergency" } });
    const support = await include(jose({ name: "Ana Paz" }), { answers: { ...ROUTINE, alarms: ["self_harm"] } });
    expect(support).toMatchObject({ status: 201, body: { support: true } });
  });

  it("quem tem conta, sem o celular: acompanha pelo app e a conta fica verificada", async () => {
    const data = orchestrator.registrationData({ name: "Caio Melo" });
    await orchestrator.loginPatient(data);
    const r0 = await include(jose({ name: "Caio Melo", birthDate: data.birthDate, cpf: data.cpf }));
    expect(r0.status).toBe(201);
    const [row] = await db().select().from(entry).where(eq(entry.id, r0.body.entryId));
    const [p] = await database.select().from(patient).where(eq(patient.cpf, data.cpf));
    expect(row?.guardianPatientId).toBe(p?.id);
    // Entrou pelo balcão: mesmo com conta, não conta como "pelo app" nos indicadores.
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const numbers = await c.request("GET", path(`/indicators?from=${day}&to=${day}`), c.admin);
    expect(numbers.status).toBe(200);
    expect(JSON.stringify(numbers.body)).toContain('"viaApp":0');
    expect(JSON.stringify(numbers.body)).not.toMatch(/"viaApp":[1-9]/);
    expect(p?.verifiedAt).not.toBeNull();

    // Conta criada por outra pessoa com esse CPF: não recebe a senha nem fica verificada.
    const stolen = orchestrator.registrationData({ name: "Impostor Silva" });
    await orchestrator.loginPatient(stolen);
    const r1 = await include(jose({ name: "Dona Real", cpf: stolen.cpf }));
    const [own] = await db().select().from(entry).where(eq(entry.id, r1.body.entryId));
    expect(own?.guardianPatientId).toBeNull();
    const [q] = await database.select().from(patient).where(eq(patient.cpf, stolen.cpf));
    expect(q?.verifiedAt).toBeNull();
  });

  it("CPF com outros dados: o documento corrige o que nunca foi conferido e não muda o que já foi", async () => {
    const cpf = orchestrator.generateCpf();
    await db().insert(localPerson).values({ name: "Nome Errado", birthDate: "1990-01-01", cpf });
    expect((await include(jose({ name: "Davi Luz", cpf }))).status).toBe(201);
    const again = await include(jose({ name: "Outro Nome", cpf }));
    expect(again).toMatchObject({ status: 409, body: { error: "person_mismatch" } });
    const [p] = await db().select().from(localPerson).where(eq(localPerson.cpf, cpf));
    expect(p?.name).toBe("Davi Luz");
  });

  it("dois toques ao mesmo tempo incluem uma vez só", async () => {
    const person = jose({ name: "Duplo Toque", cpf: null });
    const r = await Promise.all([include(person), include(person)]);
    expect(r.map((x) => x.status).sort()).toEqual([201, 409]);
  });

  it("só a recepção inclui, e só na própria unidade", async () => {
    expect((await include(jose(), {}, c.nurse)).status).toBe(403);
    const other = await queueScenario();
    const r = await c.request("POST", path("/desk"), reception, {
      person: jose(),
      to: { kind: "today", sessionId: other.sessionId },
      answers: ROUTINE,
    });
    expect(r.status).toBe(404);
  });
});

describe("incluir na lista de espera (RN-LE-04)", () => {
  it("pede telefone, que aparece na lista de ligação", async () => {
    const waitlist = { to: { kind: "waitlist", queueId: c.queueId } };
    const person = jose({ name: "Nina Sol" });
    const without = await include(person, waitlist);
    expect(without.status).toBe(400);
    expect(without.body.fields["person.phone"]).toBeDefined();
    const r = await include({ ...person, phone: "(83) 99999-0000" }, waitlist);
    expect(r).toMatchObject({ status: 201, body: { ticket: null, person: "Nina Sol" } });
    await db()
      .update(entry)
      .set({ state: "allocated", sessionId: c.sessionId, allocatedAt: new Date() })
      .where(eq(entry.id, r.body.entryId));
    const access = { occupation: null, roles: [grant("scheduler", c.unitId)] };
    const scheduler = (await loggedInUser(c.slug, c.manager, "agenda", access)).cookie;
    const calls = await c.request("GET", path("/call-list"), scheduler);
    expect(calls.body).toMatchObject([{ name: "Nina Sol", phone: "83999990000" }]);
  });

  it("fila sem o balcão entre os caminhos não aparece nem aceita", async () => {
    const q = await c.request(
      "POST",
      path("/queues"),
      c.admin,
      queueInput({ name: "Só app", prefix: "S", channels: [{ channel: "app", releaseBefore: "opening" }] }),
    );
    const o = (await c.request("GET", path("/desk"), reception)).body;
    expect(o.queues.map((x: { name: string }) => x.name)).toEqual(["Clínico"]);
    const r = await include(jose({ name: "Leo Mar", phone: "83999990000" }), {
      to: { kind: "waitlist", queueId: q.body.id },
    });
    expect(r).toMatchObject({ status: 409, body: { error: "desk_not_allowed" } });
  });
});
