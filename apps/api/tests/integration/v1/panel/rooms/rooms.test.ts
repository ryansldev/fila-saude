import { eq } from "drizzle-orm";
import { room } from "infra/database/municipal/schema/room";
import orchestrator from "tests/orchestrator";
import { loggedInUser, municipalityWithUnit, unitManagerRoles } from "tests/panel";
import { queueInput } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let slug: string;
let manager: string;
let unitId: string;
let admin: string;
let queueId: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  ({ slug, manager, unitId } = await municipalityWithUnit());
  admin = (await loggedInUser(slug, manager, "admin", unitManagerRoles(unitId))).cookie;
  queueId = (await request("POST", `/v1/panel/units/${unitId}/queues`, admin, queueInput())).body.id;
});
afterAll(() => orchestrator.dropMunicipalities());

const request = (m: string, c: string, cookie: string, body?: unknown) =>
  orchestrator.panelRequest(slug, m, c, { cookie, ...(body !== undefined ? { body } : {}) });
const create = (body: unknown) => request("POST", `/v1/panel/units/${unitId}/rooms`, admin, body);

describe("salas (AD-085)", () => {
  it("a sala é só o nome; etapa e filas são recusadas", async () => {
    const r = await create({ name: "Consultório 1" });
    expect(r).toMatchObject({ status: 201, body: { name: "Consultório 1", open: false } });
    expect((await create({ name: "Triagem 1", stage: "triage" })).status).toBe(400);
  });

  it("renomeia; sala aberta não é arquivada; arquivada some da lista", async () => {
    const e = (await create({ name: "C3" })).body;
    expect((await request("PATCH", `/v1/panel/rooms/${e.id}`, admin, { name: "Consultório 3" })).body.name).toBe(
      "Consultório 3",
    );
    await orchestrator.municipalityDatabase(slug).update(room).set({ open: true }).where(eq(room.id, e.id));
    expect(await request("DELETE", `/v1/panel/rooms/${e.id}`, admin)).toMatchObject({
      status: 409,
      body: { error: "room_busy" },
    });
    await orchestrator.municipalityDatabase(slug).update(room).set({ open: false }).where(eq(room.id, e.id));
    expect((await request("DELETE", `/v1/panel/rooms/${e.id}`, admin)).status).toBe(204);
    const list = await request("GET", `/v1/panel/units/${unitId}/rooms`, admin);
    expect(list.body.map((x: { id: string }) => x.id)).not.toContain(e.id);
  });

  it("sala de sessão planejada não é arquivada (a sessão ficaria sem quem chame)", async () => {
    const st = (await create({ name: "Consultório 9" })).body.id;
    const start = Date.now() + 2 * 86400_000;
    const s = await request("POST", `/v1/panel/units/${unitId}/sessions`, admin, {
      queueId,
      bands: [{ start: new Date(start).toISOString(), end: new Date(start + 3600_000).toISOString() }],
      slots: 5,
      visibility: "public",
      waivesPreRegistration: false,
      professional: null,
      rooms: [{ roomId: st, queueId }],
    });
    expect(s.status).toBe(201);
    expect(await request("DELETE", `/v1/panel/rooms/${st}`, admin)).toMatchObject({
      status: 409,
      body: { error: "room_in_use" },
    });
  });

  it("outra unidade não mexe na sala", async () => {
    const e = (await create({ name: "C5" })).body;
    const { body: u2 } = await request("POST", "/v1/panel/units", manager, {
      ...(await import("tests/panel")).UNIT,
      name: "UBS 2",
    });
    const adm2 = (await loggedInUser(slug, manager, "adm2", unitManagerRoles(u2.id))).cookie;
    expect((await request("PATCH", `/v1/panel/rooms/${e.id}`, adm2, { name: "X" })).status).toBe(403);
  });
});
