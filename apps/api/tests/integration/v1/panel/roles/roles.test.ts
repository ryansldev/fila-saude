import { type GrantablePermission, READY_ROLE_LIST, READY_ROLES } from "@fila-saude/domain";
import { eq } from "drizzle-orm";
import { audit } from "infra/database/municipal/schema/audit";
import { room, roomOccupant } from "infra/database/municipal/schema/room";
import orchestrator from "tests/orchestrator";
import { grant, loggedInUser, municipalityWithUnit, occupation, unitManagerRoles } from "tests/panel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let slug: string;
let manager: string;
let unitId: string;
let unitManager: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  ({ slug, manager, unitId } = await municipalityWithUnit());
  unitManager = (await loggedInUser(slug, manager, "gerente", unitManagerRoles(unitId))).cookie;
});
afterAll(() => orchestrator.dropMunicipalities());

const request = (m: string, c: string, cookie: string, body?: unknown) =>
  orchestrator.panelRequest(slug, m, `/v1/panel/${c}`, { cookie, ...(body !== undefined ? { body } : {}) });
const create = async (name: string, ...permissions: GrantablePermission[]) => {
  const r = await request("POST", "roles", manager, { name, permissions });
  expect(r.status).toBe(201);
  return r.body as { id: string; name: string; permissions: string[] };
};
const permissionsOf = async (cookie: string) =>
  (await request("GET", "me", cookie)).body.permissions.map((p: { permission: string }) => p.permission);

/** Alguém dentro de uma sala da unidade. */
async function enterRoom(userId: string, name: string) {
  const db = orchestrator.municipalityDatabase(slug);
  const [r] = await db.insert(room).values({ unitId, name }).returning();
  const at = new Date();
  await db.insert(roomOccupant).values({ roomId: r?.id as string, userId, since: at, lastActionAt: at });
  return async () => (await db.select().from(roomOccupant).where(eq(roomOccupant.userId, userId))).length > 0;
}

describe("papéis do município (RN-PERF-06)", () => {
  it("todo município começa com os seis papéis do domínio", async () => {
    const r = await request("GET", "roles", manager);
    expect(r.status).toBe(200);
    expect(r.body).toEqual(READY_ROLE_LIST);
  });

  it("a gestão cria, o gerente vê e dá; a pessoa ganha as permissões na unidade", async () => {
    const support = await create("  Apoio à gerência ", "manage_sessions", "view_metrics");
    expect(support.name).toBe("Apoio à gerência");
    const seen = (await request("GET", "roles", unitManager)).body.map((x: { id: string }) => x.id);
    expect(seen).toContain(support.id);
    const nurse = await loggedInUser(slug, unitManager, "enfapoio", {
      occupation: "nurse",
      roles: [grant("care", unitId), { roleId: support.id, unitId }],
    });
    expect(await permissionsOf(nurse.cookie)).toEqual(
      expect.arrayContaining(["call_patients", "manage_sessions", "view_metrics", "classify_risk"]),
    );
  });

  it("só a gestão municipal cria, ajusta e exclui; quem não cuida da equipe nem vê a lista", async () => {
    const body = { name: "Outra", permissions: ["view_metrics"] };
    const reception = READY_ROLES.reception.id;
    expect((await request("POST", "roles", unitManager, body)).status).toBe(403);
    expect((await request("PUT", `roles/${reception}`, unitManager, body)).status).toBe(403);
    expect((await request("DELETE", `roles/${reception}`, unitManager)).status).toBe(403);
    const desk = await loggedInUser(slug, manager, "recepve", occupation(unitId, "reception"));
    expect((await request("GET", "roles", desk.cookie)).status).toBe(403);
  });

  it("nome único (sem olhar maiúscula) e ao menos uma permissão, que exista", async () => {
    const post = (body: object) => request("POST", "roles", manager, body);
    expect(await post({ name: "RECEPÇÃO", permissions: ["view_metrics"] })).toMatchObject({
      status: 409,
      body: { error: "role_name_in_use" },
    });
    expect((await post({ name: "Sem nada", permissions: [] })).status).toBe(400);
    expect((await post({ name: " ", permissions: ["view_metrics"] })).status).toBe(400);
    // As do município e as da profissão não entram em papel nenhum.
    for (const p of ["manage_municipality", "regulate", "classify_risk", "refer_outside"])
      expect((await post({ name: p, permissions: [p] })).status).toBe(400);
  });

  it("os dois papéis do município são fixos; papel que não existe → 404", async () => {
    const body = { name: "Outro nome", permissions: ["view_metrics"] };
    for (const r of [READY_ROLES.sms_management, READY_ROLES.sms_regulation]) {
      expect(await request("PUT", `roles/${r.id}`, manager, body)).toMatchObject({ body: { error: "fixed_role" } });
      expect(await request("DELETE", `roles/${r.id}`, manager)).toMatchObject({ body: { error: "fixed_role" } });
    }
    expect((await request("PUT", `roles/${crypto.randomUUID()}`, manager, body)).status).toBe(404);
    expect((await request("DELETE", `roles/${crypto.randomUUID()}`, manager)).status).toBe(404);
  });

  it("ajustar vale na hora para quem tem; quem deixa de chamar sai da sala", async () => {
    const role = await create("Chamada", "call_patients");
    const x = await loggedInUser(slug, manager, "chama", { occupation: "nurse", roles: [{ roleId: role.id, unitId }] });
    const inRoom = await enterRoom(x.id, "Sala do ajuste");
    // Salvar com o mesmo nome não é nome repetido, e quem ainda chama fica na sala.
    const keep = { name: "Chamada", permissions: ["call_patients", "view_metrics"] };
    expect((await request("PUT", `roles/${role.id}`, manager, keep)).status).toBe(200);
    expect(await inRoom()).toBe(true);
    const put = await request("PUT", `roles/${role.id}`, manager, {
      name: "Balcão",
      permissions: ["receive_patients"],
    });
    expect(put).toMatchObject({ status: 200, body: { name: "Balcão", permissions: ["receive_patients"] } });
    expect(await permissionsOf(x.cookie)).toEqual(["receive_patients"]);
    expect(await inRoom()).toBe(false);
  });

  it("excluir em uso: quem tem outro papel fica com ele; quem não tem fica sem acesso, sai da sala e mantém a conta", async () => {
    const role = await create("Temporária", "call_patients");
    const g = { roleId: role.id, unitId };
    const only = await loggedInUser(slug, manager, "sotemp", { occupation: "nurse", roles: [g] });
    const more = await loggedInUser(slug, manager, "maistemp", {
      occupation: null,
      roles: [g, grant("reception", unitId)],
    });
    const inRoom = await enterRoom(only.id, "Sala da exclusão");
    expect((await request("DELETE", `roles/${role.id}`, manager)).status).toBe(204);
    expect(await permissionsOf(only.cookie)).toEqual([]);
    expect(await permissionsOf(more.cookie)).toEqual(["receive_patients"]);
    expect(await inRoom()).toBe(false);
    const inList = async (cookie: string) =>
      (await request("GET", "users", cookie)).body.some((u: { id: string }) => u.id === only.id);
    expect(await inList(manager)).toBe(true);
    expect(await inList(unitManager)).toBe(false);
    const rows = await orchestrator.municipalityDatabase(slug).select().from(audit).where(eq(audit.targetId, role.id));
    expect(rows.map((r) => r.data)).toContainEqual(
      expect.objectContaining({ removed: true, users: expect.arrayContaining([only.id, more.id]) }),
    );
  });

  it("trocar a profissão tira a pessoa da sala: a fila dela pode não aceitar a nova", async () => {
    const x = await loggedInUser(slug, manager, "trocaprof", occupation(unitId, "nurse"));
    const inRoom = await enterRoom(x.id, "Sala da profissão");
    const put = (o: "nurse" | "dentist") =>
      request("PUT", `users/${x.id}/assignments`, unitManager, occupation(unitId, o));
    await put("nurse");
    expect(await inRoom()).toBe(true);
    await put("dentist");
    expect(await inRoom()).toBe(false);
  });
});
