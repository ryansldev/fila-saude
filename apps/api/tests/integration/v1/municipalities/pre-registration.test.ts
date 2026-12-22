import { tokenQr } from "@fila-saude/domain";
import { eq } from "drizzle-orm";
import database from "infra/database";
import { patient } from "infra/database/central/schema/auth";
import { audit } from "infra/database/municipal/schema/audit";
import { preRegistration, preRegistrationPhoto } from "infra/database/municipal/schema/pre-registration";
import { session } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import webserver from "infra/webserver";
import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation } from "tests/panel";
import { CAPTCHA_OK, queueScenario, ROUTINE } from "tests/queue";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("foto-do-rg")]).toString("base64");
const address = { postalCode: "01001000", street: "Rua A", number: "1", complement: null, neighborhood: "Centro" };
const BIA = {
  kind: "other",
  relationship: "legal_guardian",
  declared: true,
  name: "Bia Reis",
  birthDate: "2018-03-03",
  cpf: null,
};

type Patient = Awaited<ReturnType<typeof orchestrator.loginPatient>>;
let c: Awaited<ReturnType<typeof queueScenario>>;
let reception: string;
let ana: Patient;

async function app(method: string, path: string, cookie: string | undefined, body?: unknown) {
  const r = await fetch(`${webserver.origin}/v1/municipalities/${c.slug}${path}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...CAPTCHA_OK,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : undefined };
}
const db = () => orchestrator.municipalityDatabase(c.slug);
const setConfig = (config: Record<string, unknown>) =>
  c.request("PATCH", `/v1/panel/units/${c.unitId}`, c.manager, { config });
const send = (who: Patient, extra: Record<string, unknown> = {}) =>
  app("POST", `/units/${c.unitId}/pre-registrations`, who.cookie, {
    forWhom: { kind: "me" },
    address,
    susCard: null,
    photo: JPEG,
    ...extra,
  });
const signUp = (who: Patient, forWhom: unknown = { kind: "me" }) =>
  app("POST", `/sessions/${c.sessionId}/sign-ups`, who.cookie, { forWhom, answers: ROUTINE });
const mine = async (who: Patient) => (await app("GET", "/pre-registrations", who.cookie)).body;
const panel = (path: string, cookie = reception, method = "GET", body?: unknown) =>
  c.request(method, `/v1/panel/units/${c.unitId}/pre-registrations/${path}`, cookie, body);
const photos = () => db().select().from(preRegistrationPhoto);
const newPatient = (name: string) => orchestrator.loginPatient(orchestrator.registrationData({ name }));

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  reception = (await loggedInUser(c.slug, c.manager, "reception", occupation(c.unitId, "reception"))).cookie;
});
beforeEach(async () => {
  await setConfig({ requiresPreRegistration: true, onlyLinked: false });
  ana = await newPatient("Ana Lima");
});
afterAll(() => orchestrator.dropMunicipalities());

describe("entrar pelo app (RN-LE-01, RN-PUB-04)", () => {
  it("só entra na sessão depois de enviar; a conferência antes das perguntas já avisa", async () => {
    const check = await app("POST", `/sessions/${c.sessionId}/sign-ups/check`, ana.cookie, { forWhom: { kind: "me" } });
    expect(check).toMatchObject({ status: 409, body: { error: "pre_registration_required" } });
    expect((await signUp(ana)).body.error).toBe("pre_registration_required");
    expect((await send(ana)).status).toBe(201);
    expect((await signUp(ana)).status).toBe(201);
  });

  it("na lista de espera também, com a mesma conferência", async () => {
    const path = `/queues/${c.queueId}/entries`;
    const check = await app("POST", `${path}/check`, ana.cookie, { forWhom: { kind: "me" } });
    expect(check).toMatchObject({ status: 409, body: { error: "pre_registration_required" } });
    await send(ana);
    expect((await app("POST", `${path}/check`, ana.cookie, { forWhom: { kind: "me" } })).status).toBe(200);
    expect((await app("GET", "/mine", ana.cookie)).body).toEqual([]);
    expect((await app("POST", path, ana.cookie, { forWhom: { kind: "me" }, answers: ROUTINE })).status).toBe(201);
  });

  it("vínculo: enviado não basta, só validado", async () => {
    await setConfig({ onlyLinked: true });
    const { body } = await send(ana);
    expect((await signUp(ana)).body.error).toBe("linked_only");
    expect((await panel(`${body.code}/check`, reception, "POST", { result: "matches" })).status).toBe(200);
    expect((await signUp(ana)).status).toBe(201);
  });

  it("sessão que dispensa e unidade que não exige não pedem nada", async () => {
    await db().update(session).set({ waivesPreRegistration: true }).where(eq(session.id, c.sessionId));
    expect((await signUp(ana)).status).toBe(201);
    await db().update(session).set({ waivesPreRegistration: false }).where(eq(session.id, c.sessionId));
    await setConfig({ requiresPreRegistration: false });
    const rui = await newPatient("Rui Sá");
    expect((await send(rui)).body.error).toBe("pre_registration_not_needed");
    expect((await signUp(rui)).status).toBe(201);
  });

  it("criança sem CPF: o pré-cadastro enviado pela conta vale na inscrição dela", async () => {
    expect((await signUp(ana, BIA)).body.error).toBe("pre_registration_required");
    const first = await send(ana, { forWhom: BIA });
    expect((await send(ana, { forWhom: BIA })).body.code).toBe(first.body.code);
    // Outra conta com os mesmos dados não herda o cadastro (sem CPF, só o nome não prova quem é).
    expect((await signUp(await newPatient("Zé Alves"), BIA)).body.error).toBe("pre_registration_required");
    expect((await signUp(ana, BIA)).status).toBe(201);
  });
});

describe("envio (RN-PRE-01, RN-PRE-02, RNF-LGPD-03)", () => {
  it("devolve o ID de 6 caracteres; reenviar troca os dados e mantém o ID; só a conta vê o seu", async () => {
    const r = await send(ana);
    expect(r.body).toMatchObject({ unitId: c.unitId, person: "Ana Lima", forMe: true, state: "sent" });
    expect(r.body.code).toMatch(/^[2-9A-Z]{6}$/);
    expect((await send(ana, { susCard: "700000000000005" })).body.code).toBe(r.body.code);
    expect(await mine(ana)).toHaveLength(1);
    expect(await mine(await newPatient("Outra Pessoa"))).toEqual([]);
  });

  it("outra conta não troca o que já foi enviado e espera conferência; recusado, qualquer responsável reenvia", async () => {
    const cpf = orchestrator.generateCpf();
    const child = { ...BIA, name: "Caio Reis", cpf };
    const { code } = (await send(ana, { forWhom: child })).body;
    const zeca = await newPatient("Zeca Reis");
    const other = { forWhom: child, address: { ...address, street: "Rua B" } };
    expect((await send(zeca, other)).body).toMatchObject({ code, state: "sent" });
    expect((await panel(code)).body.address.street).toBe("Rua A");
    expect(await mine(ana)).toMatchObject([{ code }]);
    await panel(`${code}/check`, reception, "POST", { result: "does_not_match", reason: "foto ruim" });
    expect((await send(zeca, other)).body.state).toBe("sent");
    expect((await panel(code)).body.address.street).toBe("Rua B");
  });

  it("endereço sem fim é recusado", async () => {
    for (const field of ["street", "neighborhood"])
      expect((await send(ana, { address: { ...address, [field]: "a".repeat(1000) } })).status).toBe(400);
  });

  it("a foto fica cifrada no banco", async () => {
    const { code } = (await send(ana)).body;
    const [row] = await db().select().from(preRegistration).where(eq(preRegistration.code, code));
    const photo = (await photos()).find((p) => p.preRegistrationId === row?.id);
    expect(photo?.content.length).toBeGreaterThan(14);
    expect(photo?.content.includes(Buffer.from("foto-do-rg"))).toBe(false);
  });

  it("sem conta → 401; arquivo que não é imagem → 400", async () => {
    expect((await app("POST", `/units/${c.unitId}/pre-registrations`, undefined, {})).status).toBe(401);
    const r = await send(ana, { photo: Buffer.from("<svg onload=x>").toString("base64") });
    expect(r).toMatchObject({ status: 400, body: { error: "invalid_input", fields: { photo: expect.anything() } } });
  });
});

describe("envio sem conta", () => {
  it("é recusado antes de a API ler o corpo, que pode ter 11 MB", async () => {
    const r = await fetch(`${webserver.origin}/v1/municipalities/${c.slug}/units/${c.unitId}/pre-registrations`, {
      method: "POST",
      headers: { "content-type": "application/json", ...CAPTCHA_OK },
      body: "{ corpo que nem é JSON",
    });
    expect(r.status).toBe(401);
  });
});

describe("conferência na recepção (RN-PRE-03, AD-111)", () => {
  it("cada visualização da foto é registrada; quem não vê documentos não abre", async () => {
    const { code } = (await send(ana)).body;
    const r = await panel(code.toLowerCase());
    expect(r.body).toMatchObject({ code, state: "sent", person: "Ana Lima", address: { street: "Rua A" } });
    expect(r.body.photo).toBe(`data:image/jpeg;base64,${JPEG}`);
    await panel(code);
    const [row] = await db().select().from(preRegistration).where(eq(preRegistration.code, code));
    const views = await db()
      .select()
      .from(audit)
      .where(eq(audit.targetId, row?.id as string));
    expect(views.map((v) => v.action)).toEqual(["view_documents", "view_documents"]);
    expect((await panel(code, c.nurse)).status).toBe(403);
    expect((await panel("ZZZZZZ")).status).toBe(404);
  });

  it("confere: fica validado e a foto é apagada; a validação vale nas próximas idas", async () => {
    const { code } = (await send(ana)).body;
    const before = (await photos()).length;
    const r = await panel(`${code}/check`, reception, "POST", { result: "matches" });
    expect(r).toMatchObject({ status: 200, body: { state: "validated", photo: null } });
    expect(await photos()).toHaveLength(before - 1);
    expect(await mine(ana)).toMatchObject([{ state: "validated", code }]);
    // Reenviar depois de validado não guarda outra foto.
    expect((await send(ana)).body.state).toBe("validated");
    expect(await photos()).toHaveLength(before - 1);
    expect((await panel(`${code}/check`, reception, "POST", { result: "matches" })).status).toBe(409);
    const [account] = await database.select().from(patient).where(eq(patient.id, ana.patientId));
    expect(account?.verifiedAt).not.toBeNull();
  });

  it("não confere: pede motivo, apaga a foto e a pessoa envia de novo", async () => {
    const { code } = (await send(ana)).body;
    expect((await panel(`${code}/check`, reception, "POST", { result: "does_not_match" })).status).toBe(400);
    const r = await panel(`${code}/check`, reception, "POST", {
      result: "does_not_match",
      reason: "RG de outra pessoa",
    });
    expect(r.body).toMatchObject({ state: "refused", photo: null });
    expect((await signUp(ana)).body.error).toBe("pre_registration_required");
    expect((await send(ana)).body).toMatchObject({ state: "sent", code });
  });

  it("foto que não abre (chave trocada) não impede ver os dados e responder", async () => {
    const { code } = (await send(ana)).body;
    const [row] = await db().select().from(preRegistration).where(eq(preRegistration.code, code));
    await db()
      .update(preRegistrationPhoto)
      .set({ content: Buffer.alloc(64) })
      .where(eq(preRegistrationPhoto.preRegistrationId, row?.id as string));
    expect(await panel(code)).toMatchObject({ status: 200, body: { state: "sent", person: "Ana Lima", photo: null } });
    expect((await panel(`${code}/check`, reception, "POST", { result: "matches" })).status).toBe(200);
  });

  it("recusado pelo ID e depois conferido na fila: fica validado", async () => {
    const { code } = (await send(ana)).body;
    const { entryId } = (await signUp(ana)).body;
    await panel(`${code}/check`, reception, "POST", { result: "does_not_match", reason: "foto ruim" });
    await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
    const r = await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, {
      entryId,
      result: "matches",
    });
    expect(r.status).toBe(200);
    expect(await mine(ana)).toMatchObject([{ state: "validated" }]);
  });

  it("RN-FILA-05: no QR fica pendente com o ID; a recepção confere na fila e valida na mesma ação", async () => {
    const { code } = (await send(ana)).body;
    await signUp(ana);
    await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
    const [day] = await db().select().from(sessionDay).where(eq(sessionDay.sessionId, c.sessionId));
    const checkIn = async () =>
      app("POST", "/check-in", ana.cookie, {
        unitId: c.unitId,
        tokens: [await tokenQr(day?.qrSecret as string, Date.now())],
      });
    expect((await checkIn()).body).toMatchObject([
      { result: "pending_check", pendingChecks: ["account", "pre_registration"], code },
    ]);
    const list = await c.request("GET", `/v1/panel/sessions/${c.sessionId}/list`, reception);
    const item = list.body.items.find(
      (i: { name: string; state: string }) =>
        i.name === "Ana Lima" &&
        i.state === "remote" &&
        (i as unknown as { preRegistration: { code: string } }).preRegistration?.code === code,
    );
    expect(item.preRegistration).toEqual({ code, state: "sent" });
    // Quem não vê documentos não recebe o ID.
    const nurse = await c.request("GET", `/v1/panel/sessions/${c.sessionId}/list`, c.nurse);
    expect(nurse.body.items.every((i: { preRegistration: unknown }) => i.preRegistration === null)).toBe(true);
    const r = await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, {
      entryId: item.entryId,
      result: "matches",
    });
    expect(r.status).toBe(200);
    expect(await mine(ana)).toMatchObject([{ state: "validated" }]);
    const [row] = await db().select().from(preRegistration).where(eq(preRegistration.code, code));
    expect((await photos()).some((p) => p.preRegistrationId === row?.id)).toBe(false);
  });
});
