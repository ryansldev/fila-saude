import { and, eq } from "drizzle-orm";
import { session } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import orchestrator from "tests/orchestrator";
import { loggedInUser, municipalityWithUnit, unitManagerRoles } from "tests/panel";
import { queueInput } from "tests/queue";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

let slug: string;
let unitId: string;
let admin: string;
let queueId: string;
let regulatedId: string;
let roomId: string;
let otherRoom: string;

const answers = { alarms: [], reason: "follow_up", severity: null, conditions: [], groups: [] } as const;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  let manager: string;
  ({ slug, manager, unitId } = await municipalityWithUnit());
  admin = (await loggedInUser(slug, manager, "admin", unitManagerRoles(unitId))).cookie;
  const s = (body: Record<string, unknown>) =>
    request("POST", `/v1/panel/units/${unitId}/queues`, admin, queueInput(body));
  queueId = (await s({ name: "Odonto", prefix: "O" })).body.id;
  regulatedId = (
    await s({ name: "Cardio", prefix: "K", channels: [{ channel: "regulation", releaseBefore: "opening" }] })
  ).body.id;
  const e = (name: string) => request("POST", `/v1/panel/units/${unitId}/rooms`, admin, { name });
  roomId = (await e("C1")).body.id;
  otherRoom = (await e("C2")).body.id;
});
// AD-085: a fila tem uma sessão por horário; cada teste usa o seu dia de dezembro.
let day = 0;
beforeEach(() => {
  day++;
});
const D = () => `2026-12-${String(day).padStart(2, "0")}`;
afterAll(() => orchestrator.dropMunicipalities());

const request = (m: string, c: string, cookie: string, body?: unknown) =>
  orchestrator.panelRequest(slug, m, c, { cookie, ...(body !== undefined ? { body } : {}) });
const base = (extra: object = {}) => ({
  queueId,
  bands: [{ start: `${D()}T11:00:00.000Z`, end: `${D()}T15:00:00.000Z` }],
  slots: 20,
  visibility: "public",
  waivesPreRegistration: false,
  professional: "Dra. Helena",
  rooms: [{ roomId, queueId }],
  ...extra,
});
const create = (body: unknown) => request("POST", `/v1/panel/units/${unitId}/sessions`, admin, body);

describe("sessões avulsas", () => {
  it("T2.5: admin cria sessão avulsa pública com vagas e estações; lista por intervalo", async () => {
    const r = await create(base());
    expect(r).toMatchObject({
      status: 201,
      body: { state: "planned", slots: 20, taken: 0, version: 0, rooms: [{ roomId, queueId }] },
    });
    const list = await request(
      "GET",
      `/v1/panel/units/${unitId}/sessions?from=2026-12-01T00:00:00Z&until=2026-12-02T00:00:00Z`,
      admin,
    );
    expect(list.body.map((s: { id: string }) => s.id)).toContain(r.body.id);
    const empty = await request(
      "GET",
      `/v1/panel/units/${unitId}/sessions?from=2026-12-02T00:00:00Z&until=2026-12-03T00:00:00Z`,
      admin,
    );
    expect(empty.body).toEqual([]);
  });

  it("vagas 0 → 400; 1 aceito; AD-016 dispensa em privada → 400; sala de fila fora do caminho → 400", async () => {
    expect((await create(base({ slots: 0 }))).status).toBe(400);
    expect((await create(base({ slots: 1 }))).status).toBe(201);
    expect((await create(base({ visibility: "private", waivesPreRegistration: true }))).status).toBe(400);
    expect((await create(base({ slots: 1 }))).body).toMatchObject({
      fields: { bands: ["a fila já tem uma sessão nesse horário"] },
    });
    expect((await create(base({ rooms: [{ roomId: otherRoom, queueId: regulatedId }] }))).status).toBe(400);
  });

  it("AD-085: a sala que já chama noutra sessão no mesmo horário → 400; cada fila do caminho precisa de sala", async () => {
    expect((await create(base())).status).toBe(201);
    const other = base({ queueId: regulatedId, visibility: "private", rooms: [{ roomId, queueId: regulatedId }] });
    expect((await create(other)).body).toMatchObject({
      fields: { rooms: ["a sala já chama noutra sessão nesse horário"] },
    });
    expect((await create({ ...other, rooms: [] })).body).toMatchObject({
      fields: { rooms: ["inclua uma sala de Cardio"] },
    });
  });

  it("pública em serviço regulado → 409 servico_regulado", async () => {
    expect(
      await create(base({ queueId: regulatedId, rooms: [{ roomId: otherRoom, queueId: regulatedId }] })),
    ).toMatchObject({
      status: 409,
      body: { error: "regulated_queue" },
    });
  });

  it("AD-085: pública sem o app entre os caminhos (só balcão, ou regulação e balcão) → 409 regulated_queue", async () => {
    const q = (
      await request(
        "POST",
        `/v1/panel/units/${unitId}/queues`,
        admin,
        queueInput({
          name: "Só balcão",
          prefix: "SB",
          channels: [
            { channel: "regulation", releaseBefore: "opening" },
            { channel: "desk", releaseBefore: "opening" },
          ],
        }),
      )
    ).body.id;
    expect(await create(base({ queueId: q, rooms: [{ roomId: otherRoom, queueId: q }] }))).toMatchObject({
      status: 409,
      body: { error: "regulated_queue" },
    });
    expect(
      (await create(base({ queueId: q, visibility: "private", rooms: [{ roomId: otherRoom, queueId: q }] }))).status,
    ).toBe(201);
  });

  it("duas sessões criadas ao mesmo tempo na mesma sala e horário: só uma passa", async () => {
    const results = await Promise.all(Array.from({ length: 4 }, () => create(base({ visibility: "private" }))));
    expect(results.map((r) => r.status).sort()).toEqual([201, 400, 400, 400]);
  });

  it("vagas = ocupadas aceito; ocupadas − 1 → 409; versao velha → 409; aberta não muda horário", async () => {
    const s = (await create(base())).body;
    const db = orchestrator.municipalityDatabase(slug);
    await db.update(session).set({ taken: 5 }).where(eq(session.id, s.id));
    const ok = await request("PATCH", `/v1/panel/sessions/${s.id}`, admin, { slots: 5, version: 0 });
    expect(ok).toMatchObject({ status: 200, body: { slots: 5, version: 1 } });
    expect(await request("PATCH", `/v1/panel/sessions/${s.id}`, admin, { slots: 4, version: 1 })).toMatchObject({
      status: 409,
      body: { error: "slots_below_taken" },
    });
    expect(await request("PATCH", `/v1/panel/sessions/${s.id}`, admin, { slots: 9, version: 0 })).toMatchObject({
      status: 409,
      body: { error: "outdated_version" },
    });
    await db.update(session).set({ state: "open" }).where(eq(session.id, s.id));
    expect(
      await request("PATCH", `/v1/panel/sessions/${s.id}`, admin, {
        bands: [{ start: `${D()}T12:00:00.000Z`, end: `${D()}T15:00:00.000Z` }],
        version: 1,
      }),
    ).toMatchObject({ status: 409, body: { error: "forbidden_transition" } });
    // A fila não abre outra sessão com esta aberta (SL22): os testes seguintes abrem as suas.
    await db.update(session).set({ state: "closed" }).where(eq(session.id, s.id));
  });

  it("RN-PUB-03: pública vira privada e perde a dispensa", async () => {
    const s = (await create(base({ waivesPreRegistration: true }))).body;
    const r = await request("POST", `/v1/panel/sessions/${s.id}/visibility`, admin, {
      visibility: "private",
      version: 0,
    });
    expect(r).toMatchObject({ status: 200, body: { visibility: "private", waivesPreRegistration: false } });
  });

  it("cancelar planejada vazia; com entrada → 409 sessao_com_pacientes", async () => {
    const empty = (await create(base())).body;
    expect(await request("POST", `/v1/panel/sessions/${empty.id}/cancel`, admin, {})).toMatchObject({
      status: 200,
      body: { state: "cancelled" },
    });
    // Sessão cancelada não muda mais de visibilidade (só planejada ou aberta).
    const visibility = await request("POST", `/v1/panel/sessions/${empty.id}/visibility`, admin, {
      visibility: "private",
      version: empty.version + 1,
    });
    expect(visibility).toMatchObject({ status: 409, body: { error: "forbidden_transition" } });
    const full = (await create(base())).body;
    const { joinWaitlist } = await import("infra/queue/entries");
    const { entry } = await import("infra/database/municipal/schema/entry");
    const r = await joinWaitlist(orchestrator.municipalityDatabase(slug), {
      queueId,
      person: { name: "Bia", birthDate: "1990-01-01", cpf: null, patientId: null },
      guardianPatientId: null,
      answers: { ...answers, alarms: [], conditions: [], groups: [] },
      now: Date.now(),
    });
    if (!r.ok) throw new Error(r.error);
    await orchestrator
      .municipalityDatabase(slug)
      .update(entry)
      .set({ sessionId: full.id, state: "allocated" })
      .where(eq(entry.id, r.state.id));
    expect(await request("POST", `/v1/panel/sessions/${full.id}/cancel`, admin, {})).toMatchObject({
      status: 409,
      body: { error: "session_has_patients" },
    });
  });
});

describe("horário em faixas (RN-SES-06, HF1)", () => {
  const H = (h: string) => `${D()}T${h}:00.000Z`;
  const lunch = () => [{ start: H("12:00"), end: H("13:00") }];
  const twoBands = () => [
    { start: H("11:00"), end: H("12:00") },
    { start: H("13:00"), end: H("15:00") },
  ];

  it("uma faixa só não tem intervalo", async () => {
    const r = await create(base());
    expect(r.body).toMatchObject({ start: H("11:00"), end: H("15:00"), breaks: [] });
  });

  it("cria e edita com duas faixas; ao abrir, o vão é a pausa de todas as estações", async () => {
    // Em qualquer ordem: a API ordena.
    const r = await create(base({ bands: [...twoBands()].reverse() }));
    // RV-HF1: a resposta traz também as faixas, como foram enviadas (em ordem).
    expect(r).toMatchObject({
      status: 201,
      body: { start: H("11:00"), end: H("15:00"), breaks: lunch(), bands: twoBands() },
    });
    const half = { start: H("12:30"), end: H("13:30") };
    const later = [
      { start: H("11:00"), end: H("12:30") },
      { start: H("13:30"), end: H("15:00") },
    ];
    const edited = await request("PATCH", `/v1/panel/sessions/${r.body.id}`, admin, { bands: later, version: 0 });
    expect(edited).toMatchObject({ status: 200, body: { breaks: [half] } });
    expect((await request("POST", `/v1/panel/sessions/${r.body.id}/open`, admin)).status).toBe(200);
    const [row] = await orchestrator
      .municipalityDatabase(slug)
      .select({ day: sessionDay.day })
      .from(sessionDay)
      .where(eq(sessionDay.sessionId, r.body.id));
    expect(row?.day.breaks).toEqual([{ start: Date.parse(half.start), end: Date.parse(half.end) }]);
    // Reenviar as mesmas faixas com outra mudança não conta como mudar o horário.
    const db = orchestrator.municipalityDatabase(slug);
    const version = async () =>
      (await db.select({ v: session.version }).from(session).where(eq(session.id, r.body.id)))[0]?.v ?? -1;
    const same = await request("PATCH", `/v1/panel/sessions/${r.body.id}`, admin, {
      bands: later,
      slots: 30,
      version: await version(),
    });
    expect(same).toMatchObject({ status: 200, body: { slots: 30 } });
    // Sem mandar as faixas (só as vagas), também não.
    const onlySlots = await request("PATCH", `/v1/panel/sessions/${r.body.id}`, admin, {
      slots: 31,
      version: await version(),
    });
    expect(onlySlots).toMatchObject({ status: 200, body: { slots: 31 } });
    // Aberta, o horário não muda mais.
    const again = await request("PATCH", `/v1/panel/sessions/${r.body.id}`, admin, {
      bands: [{ start: H("11:00"), end: H("15:00") }],
      version: await version(),
    });
    expect(again).toMatchObject({ status: 409, body: { error: "forbidden_transition" } });
  });

  it("HF3: mudar o horário avisa quem tem conta na sessão, uma vez por edição; mudar só as vagas, não", async () => {
    const db = orchestrator.municipalityDatabase(slug);
    const s = (await create(base({ bands: twoBands() }))).body;
    const { joinWaitlist } = await import("infra/queue/entries");
    const { entry } = await import("infra/database/municipal/schema/entry");
    const { notice } = await import("infra/database/municipal/schema/notice");
    const join = async (name: string, guardianPatientId: string | null) => {
      const r = await joinWaitlist(db, {
        queueId,
        person: { name, birthDate: "1990-01-01", cpf: null, patientId: null },
        guardianPatientId,
        answers: { ...answers, alarms: [], conditions: [], groups: [] },
        now: Date.now(),
      });
      if (!r.ok) throw new Error(r.error);
      await db.update(entry).set({ sessionId: s.id, state: "confirmed" }).where(eq(entry.id, r.state.id));
      return r.state.id;
    };
    const bia = await join("Bia Horario", "conta-bia-horario");
    await join("Caio Balcao", null);
    const later = [
      { start: H("11:00"), end: H("12:30") },
      { start: H("13:30"), end: H("15:00") },
    ];
    expect((await request("PATCH", `/v1/panel/sessions/${s.id}`, admin, { bands: later, version: 0 })).status).toBe(
      200,
    );
    expect((await request("PATCH", `/v1/panel/sessions/${s.id}`, admin, { slots: 25, version: 1 })).status).toBe(200);
    const sent = await db.select().from(notice).where(eq(notice.kind, "hours_changed"));
    // Só quem tem conta recebe (o Caio, do balcão, não), e só a mudança de horário.
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ entryId: bia, patientId: "conta-bia-horario", title: "o horário mudou" });
    expect(sent[0]?.body).toContain("das 8h às 9h30 e 10h30 às 12h");
    // Corrigido antes de o aviso sair: só o horário novo vai; o anterior perde a vez.
    const fixed = [
      { start: H("11:00"), end: H("12:00") },
      { start: H("13:00"), end: H("15:00") },
    ];
    expect((await request("PATCH", `/v1/panel/sessions/${s.id}`, admin, { bands: fixed, version: 2 })).status).toBe(
      200,
    );
    const pending = await db
      .select()
      .from(notice)
      .where(and(eq(notice.kind, "hours_changed"), eq(notice.state, "pending")));
    expect(pending).toHaveLength(1);
    expect(pending[0]?.body).toContain("das 8h às 9h e 10h às 12h");
  });

  it("faixas sobrepostas, encostadas, invertidas ou nenhuma → 400 no campo bands", async () => {
    const overlap = await create(
      base({
        bands: [
          { start: H("11:00"), end: H("13:00") },
          { start: H("12:30"), end: H("15:00") },
        ],
      }),
    );
    expect(overlap).toMatchObject({ status: 400, body: { fields: { bands: ["as faixas não podem se sobrepor"] } } });
    const touching = await create(
      base({
        bands: [
          { start: H("11:00"), end: H("12:00") },
          { start: H("12:00"), end: H("15:00") },
        ],
      }),
    );
    expect(touching).toMatchObject({ status: 400, body: { fields: { bands: ["as faixas não podem se sobrepor"] } } });
    expect((await create(base({ bands: [{ start: H("15:00"), end: H("11:00") }] }))).status).toBe(400);
    expect((await create(base({ bands: [] }))).status).toBe(400);
  });
});
