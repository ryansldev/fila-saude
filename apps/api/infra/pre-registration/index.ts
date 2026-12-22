import {
  effectiveConfig,
  newPreRegistrationCode,
  normalizePreRegistrationCode,
  type PreRegistrationState,
  preRegistrationNeed,
} from "@fila-saude/domain";
import type {
  MyPreRegistration,
  PreRegistrationDetails,
  PreRegistrationInput,
} from "@fila-saude/schemas/pre-registration";
import type { Address } from "@fila-saude/schemas/unit";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { attemptErrors, SlidingLimit } from "infra/auth/attempts";
import type { AuthenticatedPatient } from "infra/auth/patient-session";
import database from "infra/database";
import { patient } from "infra/database/central/schema/auth";
import { localPerson } from "infra/database/municipal/schema/local-person";
import { preRegistration, preRegistrationPhoto } from "infra/database/municipal/schema/pre-registration";
import type { session } from "infra/database/municipal/schema/session";
import { unit } from "infra/database/municipal/schema/unit";
import type { TenantDatabase, TenantDb } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { notifyPatient } from "infra/live/notify";
import { type ActionContext, runAction } from "infra/panel/action";
import { personFromRequest } from "infra/queue/app";
import { attendedPerson, findPerson, type InformedPerson } from "infra/queue/entries";
import { encryptPhoto, photoDataUrl, readPhoto } from "./photo";

type UnitRow = typeof unit.$inferSelect;
type Row = Awaited<ReturnType<typeof byCode>>;

/** O que a unidade pede (RN-PRE-01 e o vínculo), com a herança. */
export const rulesOf = (u: UnitRow) => effectiveConfig({ municipality: {}, unit: u.config });

// Cada envio guarda uma foto: uma conta não enche o banco.
const sends = new SlidingLimit({ name: "pre-registration", max: 20, windowMs: 3_600_000 });

async function stateOf(db: TenantDatabase, unitId: string, personId: string): Promise<PreRegistrationState | null> {
  const [row] = await db
    .select({ state: preRegistration.state })
    .from(preRegistration)
    .where(and(eq(preRegistration.unitId, unitId), eq(preRegistration.localPersonId, personId)));
  return row?.state ?? null;
}

const NEED_MESSAGES = {
  pre_registration_required: "Esta unidade pede o pré-cadastro antes. Envie os dados e a foto do documento pelo app.",
  linked_only:
    "Esta unidade atende quem já tem o cadastro conferido nela. Envie o pré-cadastro e leve o documento à recepção.",
};

/** RN-LE-01 / RN-PUB-04: recusa quem entra pelo app sem o pré-cadastro que a unidade pede. */
export async function requirePreRegistration(
  db: TenantDatabase,
  u: UnitRow,
  person: InformedPerson,
  s: Pick<typeof session.$inferSelect, "waivesPreRegistration"> | null,
): Promise<void> {
  const known = await findPerson(db, person);
  const state = known ? await stateOf(db, u.id, known.id) : null;
  const need = preRegistrationNeed(rulesOf(u), s?.waivesPreRegistration ?? false, state);
  // `unitId`: para onde o app manda o pré-cadastro (a lista e o link não o têm).
  if (need) throw new ApiError(409, need, undefined, NEED_MESSAGES[need], { unitId: u.id });
}

/**
 * RN-PRE-01/02: envia ou reenvia; o ID é o mesmo. Quem já foi validado continua, e a foto nova não é guardada. O que
 * espera conferência só é trocado por quem enviou ou pela própria pessoa: outra conta recebe o ID do que já existe.
 */
export async function sendPreRegistration(
  db: TenantDb,
  p: AuthenticatedPatient,
  unitId: string,
  data: PreRegistrationInput,
  now: number,
): Promise<MyPreRegistration> {
  const photo = readPhoto(data.photo);
  const [u] = await db
    .select()
    .from(unit)
    .where(and(eq(unit.id, unitId), isNull(unit.archivedAt)));
  if (!u) throw new ApiError(404, "not_found");
  const { requiresPreRegistration, onlyLinked } = rulesOf(u);
  if (!requiresPreRegistration && !onlyLinked)
    throw new ApiError(409, "pre_registration_not_needed", undefined, "Esta unidade não pede pré-cadastro.");
  if (!(await sends.take(p.patientId, now)))
    throw new ApiError(429, "pre_registration_limit", undefined, "Muitos envios em pouco tempo. Tente mais tarde.");
  const person = await personFromRequest(p, data.forWhom);
  return db.transaction(async (tx) => {
    // Dois toques em "enviar" não criam duas vezes a pessoa sem CPF (nenhum índice único a segura).
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`pre-registration:${p.patientId}`}))`);
    const { id: localPersonId } = await attendedPerson(tx, person);
    const sent = {
      state: "sent" as const,
      sentBy: p.patientId,
      address: data.address,
      susCard: data.susCard,
      sentAt: new Date(now),
      checkedBy: null,
      checkedAt: null,
    };
    const [row] = await tx
      .insert(preRegistration)
      .values({ unitId, localPersonId, code: await freeCode(tx), ...sent })
      .onConflictDoUpdate({
        target: [preRegistration.unitId, preRegistration.localPersonId],
        set: sent,
        setWhere: sql`${preRegistration.state} = 'refused' or (${preRegistration.state} = 'sent' and (${preRegistration.sentBy} = ${p.patientId} or ${person.patientId !== null}))`,
      })
      .returning();
    if (row) {
      const content = encryptPhoto(photo, row.id);
      await tx
        .insert(preRegistrationPhoto)
        .values({ preRegistrationId: row.id, content })
        .onConflictDoUpdate({ target: preRegistrationPhoto.preRegistrationId, set: { content } });
    }
    const [saved] = await mineQuery(tx, p.patientId).where(
      and(eq(preRegistration.unitId, unitId), eq(preRegistration.localPersonId, localPersonId)),
    );
    return saved as MyPreRegistration;
  });
}

async function freeCode(db: TenantDatabase): Promise<string> {
  for (;;) {
    const code = newPreRegistrationCode();
    const [taken] = await db
      .select({ id: preRegistration.id })
      .from(preRegistration)
      .where(eq(preRegistration.code, code));
    if (!taken) return code;
  }
}

const mineQuery = (db: TenantDatabase, patientId: string) =>
  db
    .select({
      unitId: unit.id,
      unit: unit.name,
      person: localPerson.name,
      birthDate: localPerson.birthDate,
      forMe: sql<boolean>`${localPerson.patientId} is not distinct from ${patientId}`,
      state: preRegistration.state,
      code: preRegistration.code,
    })
    .from(preRegistration)
    .innerJoin(localPerson, eq(preRegistration.localPersonId, localPerson.id))
    .innerJoin(unit, eq(preRegistration.unitId, unit.id));

/** Os pré-cadastros que a conta enviou. */
export const myPreRegistrations = (db: TenantDb, patientId: string): Promise<MyPreRegistration[]> =>
  mineQuery(db, patientId)
    .where(and(eq(preRegistration.sentBy, patientId), isNull(unit.archivedAt)))
    .orderBy(asc(preRegistration.sentAt));

async function byCode(db: TenantDatabase, unitId: string, text: string) {
  const code = normalizePreRegistrationCode(text);
  const [row] = code
    ? await db
        .select({ r: preRegistration, p: localPerson, photo: preRegistrationPhoto.content })
        .from(preRegistration)
        .innerJoin(localPerson, eq(preRegistration.localPersonId, localPerson.id))
        .leftJoin(preRegistrationPhoto, eq(preRegistrationPhoto.preRegistrationId, preRegistration.id))
        .where(and(eq(preRegistration.unitId, unitId), eq(preRegistration.code, code)))
    : [];
  if (!row) throw new ApiError(404, "not_found", undefined, "Nenhum pré-cadastro com esse ID nesta unidade.");
  return row;
}

/** A foto, ou `null` se já foi apagada ou não abre (chave trocada): os dados ainda servem para conferir. */
function openPhoto(content: Buffer | null, id: string): string | null {
  if (!content) return null;
  try {
    return photoDataUrl(content, id);
  } catch (error) {
    attemptErrors.log(error, "foto do pré-cadastro");
    return null;
  }
}

async function details({ r, p, photo }: Row): Promise<PreRegistrationDetails> {
  const [account] = r.sentBy
    ? await database.select({ phone: patient.phone }).from(patient).where(eq(patient.id, r.sentBy))
    : [];
  return {
    code: r.code,
    state: r.state,
    person: p.name,
    birthDate: p.birthDate,
    cpf: p.cpf,
    phone: account?.phone ?? p.phone,
    address: r.address,
    susCard: r.susCard,
    atDesk: r.sentBy === null,
    photo: openPhoto(photo, r.id),
  };
}

/** RNF-LGPD-03: abrir o pré-cadastro (com a foto) é uma ação registrada, a cada vez. */
export async function viewPreRegistration(ctx: ActionContext, unitId: string, code: string) {
  return runAction(
    ctx,
    { action: "view_documents", target: { kind: "pre_registration", id: (row: Row) => row.r.id }, unitId },
    (tx) => byCode(tx, unitId, code),
  ).then(details);
}

/**
 * RN-PRE-03 / AD-111: marca o enviado como validado ou recusado e apaga a foto, na transação de quem chama.
 * Devolve `false` quando não havia nada para conferir. `from`: na fila, com a pessoa ali, quem foi recusado também
 * pode ser validado (ele não consegue reenviar enquanto está inscrito).
 */
export async function resolvePreRegistration(
  tx: TenantDatabase,
  target: { unitId: string; localPersonId: string },
  state: "validated" | "refused",
  ctx: ActionContext,
  from: PreRegistrationState[] = ["sent"],
): Promise<boolean> {
  const [row] = await tx
    .update(preRegistration)
    .set({ state, checkedBy: ctx.actor.userId, checkedAt: new Date(ctx.now) })
    .where(
      and(
        eq(preRegistration.unitId, target.unitId),
        eq(preRegistration.localPersonId, target.localPersonId),
        inArray(preRegistration.state, from),
      ),
    )
    .returning({ id: preRegistration.id, sentBy: preRegistration.sentBy });
  if (!row) return false;
  await tx.delete(preRegistrationPhoto).where(eq(preRegistrationPhoto.preRegistrationId, row.id));
  if (row.sentBy) await notifyPatient(tx, row.sentBy);
  return true;
}

/**
 * AD-112: o cadastro feito na recepção, sem foto. Com o documento visto, já nasce validado (e resolve o que a pessoa
 * tinha enviado pelo app); sem ele, fica para conferir pelo ID. `address` indefinido mantém o que havia.
 */
export async function registerAtDesk(
  tx: TenantDatabase,
  target: { unitId: string; localPersonId: string },
  address: Address | null | undefined,
  hasDocument: boolean,
  ctx: ActionContext,
): Promise<string> {
  const at = new Date(ctx.now);
  const checked = hasDocument
    ? { state: "validated" as const, checkedBy: ctx.actor.userId, checkedAt: at }
    : { state: "sent" as const };
  const [row] = await tx
    .insert(preRegistration)
    .values({ ...target, code: await freeCode(tx), address: address ?? null, sentAt: at, ...checked })
    .onConflictDoUpdate({
      target: [preRegistration.unitId, preRegistration.localPersonId],
      set: { ...checked, ...(address === undefined ? {} : { address }) },
    })
    .returning({ id: preRegistration.id, code: preRegistration.code, sentBy: preRegistration.sentBy });
  if (!row) throw new Error("pré-cadastro não gravado");
  await tx.delete(preRegistrationPhoto).where(eq(preRegistrationPhoto.preRegistrationId, row.id));
  if (row.sentBy) await notifyPatient(tx, row.sentBy);
  return row.code;
}

/** RN-ID-05: o documento visto pela recepção; a conta da própria pessoa fica verificada também na central. */
export async function verifyDocument(tx: TenantDatabase, personId: string, ctx: ActionContext): Promise<void> {
  await tx
    .update(localPerson)
    .set({ documentVerifiedBy: ctx.actor.userId, documentVerifiedAt: new Date(ctx.now) })
    .where(eq(localPerson.id, personId));
}

export async function verifyAccount(patientId: string, municipalityId: string | null, now: number): Promise<void> {
  await database
    .update(patient)
    .set({ verifiedAt: new Date(now), verificationMethod: "reception", verifiedMunicipality: municipalityId })
    .where(and(eq(patient.id, patientId), isNull(patient.verifiedAt)));
}

/** O CPF visto só na conferência. shortcut: não junta dois cadastros da mesma pessoa; fazer se o piloto pedir. */
async function addCpf(tx: TenantDatabase, personId: string, cpf: string): Promise<void> {
  const taken = await tx.select({ id: localPerson.id }).from(localPerson).where(eq(localPerson.cpf, cpf));
  if (taken.length > 0)
    throw new ApiError(
      409,
      "cpf_in_use",
      undefined,
      "Esse CPF já está em outro cadastro. Deixe o CPF em branco para conferir só este.",
    );
  await tx.update(localPerson).set({ cpf }).where(eq(localPerson.id, personId));
}

/** RN-PRE-03: a recepção confere pelo ID, fora da fila (é como se valida quem precisa de vínculo). */
export async function checkPreRegistration(
  ctx: ActionContext,
  unitId: string,
  code: string,
  data: { result: "matches" | "does_not_match"; reason?: string; cpf?: string | null | undefined },
  municipalityId: string | null,
): Promise<PreRegistrationDetails> {
  const row = await runAction(
    ctx,
    {
      action: "verify_and_mark_attendance",
      target: { kind: "pre_registration", id: (row: Row) => row.r.id },
      unitId,
      reason: data.reason ?? null,
      requiresReason: data.result === "does_not_match",
      data: () => ({ result: data.result }),
    },
    async (tx) => {
      const { r, p } = await byCode(tx, unitId, code);
      const state = data.result === "matches" ? "validated" : "refused";
      if (!(await resolvePreRegistration(tx, r, state, ctx)))
        throw new ApiError(409, "pre_registration_checked", undefined, "Este pré-cadastro já foi conferido.");
      if (state === "validated" && data.cpf && !p.cpf) await addCpf(tx, p.id, data.cpf);
      if (state === "validated" && !(p.patientId && p.patientId === r.sentBy)) await verifyDocument(tx, p.id, ctx);
      return byCode(tx, unitId, code);
    },
  );
  if (data.result === "matches" && row.p.patientId && row.p.patientId === row.r.sentBy)
    await verifyAccount(row.p.patientId, municipalityId, ctx.now);
  return details(row);
}
