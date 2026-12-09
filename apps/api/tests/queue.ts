import type { Answers } from "@fila-saude/domain";
import { eq, or } from "drizzle-orm";
import { roomOccupant } from "infra/database/municipal/schema/room";
import { signUp } from "infra/queue/sign-up";
import orchestrator from "tests/orchestrator";
import { loggedInUser, municipalityWithUnit, occupation, unitManagerRoles } from "tests/panel";

// AD-062: token que a API aceita no lugar do Turnstile, só com NODE_ENV=test (sem ir à Cloudflare).
export const CAPTCHA_OK = { "x-captcha-token": "teste-captcha-ok" };

export const ROUTINE: Answers = { alarms: [], reason: "follow_up", severity: null, conditions: [], groups: [] };

/** Uma fila válida (AD-085): pelo app e pelo balcão, atendida por enfermeiro e médico, sem destino. */
export const queueInput = (partial: Record<string, unknown> = {}) => ({
  name: "Clínico",
  description: null,
  prefix: "C",
  channels: [
    { channel: "app", releaseBefore: "opening" },
    { channel: "desk", releaseBefore: "opening" },
  ],
  classifiesRisk: false,
  occupations: ["nurse", "physician"],
  destinations: [],
  mostCommon: null,
  averageTimeMin: 15,
  ...partial,
});

/** Só encaminhamento: a fila interna, que abre com a de entrada (AD-085). */
export const INTERNAL = { prefix: null, channels: [{ channel: "forward", releaseBefore: "opening" }] };

/**
 * Município com unidade, admin, enfermeiro, uma fila, duas salas que a chamam e uma sessão pública de hoje. Com
 * `triage`, a fila de entrada (`queueId`) classifica e manda para a Consulta (`careId`, interna), e a sala
 * "Acolhimento" (`t1`) chama a de entrada.
 */
export async function queueScenario(options: { slots?: number; triage?: boolean; dressing?: boolean } = {}) {
  const { slug, manager, unitId } = await municipalityWithUnit();
  const admin = (await loggedInUser(slug, manager, "admin", unitManagerRoles(unitId))).cookie;
  const nurse = (await loggedInUser(slug, manager, "enfermeira", occupation(unitId, "nurse"))).cookie;
  const request = (m: string, c: string, cookie: string, body?: unknown) =>
    orchestrator.panelRequest(slug, m, c, { cookie, ...(body !== undefined ? { body } : {}) });
  const newQueue = async (body: Record<string, unknown>) => {
    const r = await request("POST", `/v1/panel/units/${unitId}/queues`, admin, queueInput(body));
    if (r.status !== 201) throw new Error(`fila: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body.id as string;
  };
  const careId = await newQueue(options.triage ? { name: "Consulta", ...INTERNAL } : {});
  // Com `dressing`, a Triagem também manda para o Curativo, no mesmo caminho (AD-085).
  const dressingId = options.triage && options.dressing ? await newQueue({ name: "Curativo", ...INTERNAL }) : null;
  const queueId = options.triage
    ? await newQueue({
        name: "Triagem",
        classifiesRisk: true,
        occupations: ["nurse"],
        destinations: dressingId ? [careId, dressingId] : [careId],
        mostCommon: careId,
        averageTimeMin: 5,
      })
    : careId;
  const room = async (name: string) =>
    (await request("POST", `/v1/panel/units/${unitId}/rooms`, admin, { name })).body.id as string;
  const e1 = await room("Sala 1");
  const e2 = await room("Sala 2");
  const t1 = options.triage ? await room("Acolhimento") : null;
  const c1 = dressingId ? await room("Sala de curativo") : null;
  const now = Date.now();
  const s = await request("POST", `/v1/panel/units/${unitId}/sessions`, admin, {
    queueId,
    // Começou há 1 min: "hoje" no fuso da unidade a qualquer hora (1 h antes falhava depois da meia-noite).
    bands: [{ start: new Date(now - 60_000).toISOString(), end: new Date(now + 3 * 3600_000).toISOString() }],
    slots: options.slots ?? 20,
    visibility: "public",
    waivesPreRegistration: false,
    professional: null,
    rooms: [
      { roomId: e1, queueId: careId },
      { roomId: e2, queueId: careId },
      ...(t1 ? [{ roomId: t1, queueId }] : []),
      ...(c1 && dressingId ? [{ roomId: c1, queueId: dressingId }] : []),
    ],
  });
  if (s.status !== 201) throw new Error(`sessão: ${s.status} ${JSON.stringify(s.body)}`);
  return {
    slug,
    manager,
    unitId,
    admin,
    nurse,
    queueId,
    careId,
    dressingId,
    e1,
    e2,
    t1,
    c1,
    sessionId: s.body.id as string,
    request,
  };
}

// Inscrição de uma pessoa sem conta pela mesma função da rota do app.
export async function signUpPerson(slug: string, sessionId: string, name: string, answers = ROUTINE) {
  return signUp(orchestrator.municipalityDatabase(slug), sessionId, {
    person: { name, birthDate: "1990-05-05", cpf: orchestrator.generateCpf(), patientId: null },
    guardianPatientId: null,
    answers,
    now: Date.now(),
  });
}

const seated = new Map<string, string>();

/**
 * AD-086: põe quem tem o `cookie` na sala, como a estação faz ao escolher a sala, sem as travas de entrar (a pessoa
 * sai da sala de antes mesmo com alguém chamado nela). Para os testes que não são sobre quem ocupa a sala.
 */
export async function seat(slug: string, roomId: string, cookie: string): Promise<void> {
  let userId = seated.get(cookie);
  if (!userId) {
    const me = await orchestrator.panelRequest(slug, "GET", "/v1/panel/me", { cookie });
    userId = me.body.id as string;
    seated.set(cookie, userId);
  }
  const db = orchestrator.municipalityDatabase(slug);
  const at = new Date();
  await db.delete(roomOccupant).where(or(eq(roomOccupant.roomId, roomId), eq(roomOccupant.userId, userId)));
  await db.insert(roomOccupant).values({ roomId, userId, since: at, lastActionAt: at });
}
