import orchestrator from "tests/orchestrator";
import { municipalityWithUnit, UNIT } from "tests/panel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let slug: string;
let manager: string;
let unitId: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  ({ slug, manager, unitId } = await municipalityWithUnit());
});
afterAll(() => orchestrator.dropMunicipalities());

const request = (m: string, c: string, body?: unknown) =>
  orchestrator.panelRequest(slug, m, c, { cookie: manager, ...(body !== undefined ? { body } : {}) });

// O plantão da Unidade Mista: sex 19:00 até seg 07:00, toda semana.
const onCall = {
  name: "Plantão",
  start: "2026-12-25T19:00",
  end: "2026-12-28T07:00",
  open: true,
  repeat: "weekly",
  until: null,
};

describe("horário da unidade: banco", () => {
  it("T5: a unidade mista, a 24 h e as datas especiais são gravadas e voltam como foram", async () => {
    const created = await request("POST", "/v1/panel/units", {
      ...UNIT,
      name: "Unidade Mista São José",
      kind: "mixed",
      alwaysOpen: true,
      specialDates: [onCall],
    });
    expect(created.status).toBe(201);
    const read = await request("GET", `/v1/panel/units/${created.body.id}`);
    expect(read.body).toMatchObject({ kind: "mixed", alwaysOpen: true, specialDates: [onCall] });
  });

  it("T5: a unidade de antes da migration lê 24 h desligada e sem datas especiais", async () => {
    const read = await request("GET", `/v1/panel/units/${unitId}`);
    expect(read.body).toMatchObject({ alwaysOpen: false, specialDates: [] });
  });

  it("T5: editar troca a 24 h e as datas especiais", async () => {
    const edited = await request("PATCH", `/v1/panel/units/${unitId}`, {
      alwaysOpen: true,
      specialDates: [{ ...onCall, open: false, repeat: "none" }],
    });
    expect(edited.body).toMatchObject({ alwaysOpen: true, specialDates: [{ name: "Plantão", open: false }] });
  });
});
