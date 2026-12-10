import { desc, eq } from "drizzle-orm";
import { audit } from "infra/database/municipal/schema/audit";
import webserver from "infra/webserver";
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

describe("RN-HOR-01: horário da unidade: banco", () => {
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

  it("T5 e B4-a: editar troca a 24 h e as datas especiais, e a grade continua guardada", async () => {
    const before = await request("GET", `/v1/panel/units/${unitId}`);
    const edited = await request("PATCH", `/v1/panel/units/${unitId}`, {
      alwaysOpen: true,
      specialDates: [{ ...onCall, open: false, repeat: "none" }],
    });
    expect(edited.body).toMatchObject({ alwaysOpen: true, specialDates: [{ name: "Plantão", open: false }] });
    expect(Object.keys(before.body.time).length).toBeGreaterThan(0);
    const read = await request("GET", `/v1/panel/units/${unitId}`);
    expect(read.body.time).toEqual(before.body.time);
  });
});

const once = (name: string, day: string) => ({
  name,
  start: `${day}T08:00`,
  end: `${day}T12:00`,
  open: false,
  repeat: "none",
  until: null,
});
const days = (n: number, year: number) =>
  Array.from({ length: n }, (_, k) =>
    once(
      `Data ${k + 1}`,
      `${year}-${String(1 + Math.floor(k / 28)).padStart(2, "0")}-${String(1 + (k % 28)).padStart(2, "0")}`,
    ),
  );
const { time: _time, ...withoutTime } = UNIT;

describe("RN-HOR-02 e RN-HOR-03: horário da unidade: API", () => {
  it("9a e unidade mista 24 h: a unidade nova sem horário nasce com o padrão do tipo e sem datas especiais (B5-a)", async () => {
    const ubs = await request("POST", "/v1/panel/units", { ...withoutTime, name: "UBS Nova" });
    expect(ubs.body).toMatchObject({ alwaysOpen: false, specialDates: [] });
    expect(ubs.body.time["1"]).toEqual([
      { opens: "07:00", closes: "12:00" },
      { opens: "13:00", closes: "17:00" },
    ]);
    expect(ubs.body.time["6"]).toBeUndefined();
    const mixed = await request("POST", "/v1/panel/units", { ...withoutTime, name: "Mista", kind: "mixed" });
    expect(mixed.body).toMatchObject({ alwaysOpen: true, time: {} });
    const upa = await request("POST", "/v1/panel/units", { ...withoutTime, name: "UPA", kind: "upa" });
    expect(upa.body).toMatchObject({ alwaysOpen: true, time: {} });
  });

  it("o horário enviado vale no lugar do padrão", async () => {
    const r = await request("POST", "/v1/panel/units", { ...UNIT, name: "UBS Própria", kind: "upa" });
    expect(r.body).toMatchObject({ alwaysOpen: false, time: UNIT.time });
  });

  it("B6-a: 50 datas ativas valem, e as que já passaram não contam", async () => {
    const r = await request("PATCH", `/v1/panel/units/${unitId}`, {
      specialDates: [...days(50, 2099), ...days(3, 2020)],
    });
    expect(r.status).toBe(200);
    expect(r.body.specialDates).toHaveLength(53);
  });

  it("B6-a: a 51ª data ativa é recusada, ao criar e ao editar (a API não confia no painel)", async () => {
    const edit = await request("PATCH", `/v1/panel/units/${unitId}`, { specialDates: days(51, 2099) });
    expect(edit).toMatchObject({
      status: 400,
      body: {
        error: "invalid_input",
        fields: { specialDates: ["Chegou ao limite de 50 datas. Remova uma para cadastrar outra."] },
      },
    });
    const create = await request("POST", "/v1/panel/units", { ...UNIT, name: "Cheia", specialDates: days(51, 2099) });
    expect(create.status).toBe(400);
  });

  it("E1-b e D3-a: o período inválido é recusado com o texto no campo", async () => {
    const r = await request("PATCH", `/v1/panel/units/${unitId}`, {
      specialDates: [{ ...once("Errada", "2099-01-05"), end: "2099-01-05T07:00" }],
    });
    expect(r).toMatchObject({
      status: 400,
      body: { fields: { "specialDates.0.end": ["O fim precisa ser depois do começo."] } },
    });
    const long = await request("PATCH", `/v1/panel/units/${unitId}`, {
      specialDates: [{ ...once("Longa", "2099-01-05"), end: "2099-02-05T12:01" }],
    });
    expect(long.body.fields["specialDates.0.end"]).toEqual(["Um período vai até 31 dias."]);
  });

  it("17-a: duas edições seguidas, vale o último Salvar", async () => {
    await request("PATCH", `/v1/panel/units/${unitId}`, { specialDates: [once("Primeira", "2099-03-01")] });
    await request("PATCH", `/v1/panel/units/${unitId}`, { specialDates: [once("Segunda", "2099-03-02")] });
    const read = await request("GET", `/v1/panel/units/${unitId}`);
    expect(read.body.specialDates.map((d: { name: string }) => d.name)).toEqual(["Segunda"]);
  });

  it("22-a: a edição grava na auditoria quem, quando e o que mudou, antes e depois", async () => {
    await request("PATCH", `/v1/panel/units/${unitId}`, { alwaysOpen: false, specialDates: [] });
    const before = Date.now();
    await request("PATCH", `/v1/panel/units/${unitId}`, {
      name: "UBS Centro",
      alwaysOpen: true,
      specialDates: [once("Natal", "2099-12-25")],
    });
    const rows = await orchestrator
      .municipalityDatabase(slug)
      .select()
      .from(audit)
      .where(eq(audit.targetId, unitId))
      .orderBy(desc(audit.at));
    const last = rows[0];
    expect(last?.userId).toBeDefined();
    expect(last?.at.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(last?.data).toEqual({
      before: { alwaysOpen: false, specialDates: [] },
      after: { alwaysOpen: true, specialDates: [once("Natal", "2099-12-25")] },
    });
  });
});

describe("RN-AG-01, RN-HOR-05 e RN-HOR-07: horário da unidade: app", () => {
  it("21: a unidade pública leva a grade, a 24 h e só as datas especiais que ainda não sumiram", async () => {
    const coming = once("Natal", "2099-12-25");
    const gone = once("Antiga", "2020-01-02");
    const created = await request("POST", "/v1/panel/units", {
      ...UNIT,
      name: "UBS do App",
      specialDates: [gone, coming],
    });
    const r = await fetch(`${webserver.origin}/v1/municipalities/${slug}/units`);
    const units = (await r.json()) as { id: string }[];
    expect(units.find((u) => u.id === created.body.id)).toMatchObject({
      time: UNIT.time,
      alwaysOpen: false,
      specialDates: [coming],
    });
  });
});
