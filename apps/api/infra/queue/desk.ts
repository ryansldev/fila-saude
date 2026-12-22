import { randomUUID } from "node:crypto";
import { type Answers, createEntry, type Entry, includeAtDesk, properName, type SessionDay } from "@fila-saude/domain";
import type { DeskInput, DeskKnownPerson, DeskOptions, DeskResult } from "@fila-saude/schemas/desk";
import { and, asc, eq } from "drizzle-orm";
import { requireUnit } from "infra/config/common";
import database from "infra/database";
import { patient } from "infra/database/central/schema/auth";
import { localPerson } from "infra/database/municipal/schema/local-person";
import { preRegistration } from "infra/database/municipal/schema/pre-registration";
import { queue } from "infra/database/municipal/schema/queue";
import type { TenantTx } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { allowed } from "infra/panel/guard";
import { registerAtDesk, rulesOf, verifyAccount, verifyDocument } from "infra/pre-registration";
import { forList, inSession, unitConfig } from "./day";
import { attendedPerson, insertEntry, queueActiveEntries, sameFirstName } from "./entries";
import { todayInUnit } from "./panel";
import { activeQueue } from "./waitlist";

const ADD = "add_at_desk_and_mark_attendance" as const;
type Person = DeskInput["person"];
type QueueRow = typeof queue.$inferSelect;

const hasDesk = (q: Pick<QueueRow, "channels">) => q.channels.some((c) => c.channel === "desk");
/** Fila com requisição ainda não entra pela lista (I2), como no app. */
const takesWaitlist = (q: QueueRow) => hasDesk(q) && forList(q).mode === "direct";

const MESSAGES: Record<string, string> = {
  duplicate: "Essa pessoa já está nesta fila ou na lista de espera dela. Procure pelo nome em Atendimentos do dia.",
  no_slot: "Não há mais vaga nesta fila hoje.",
  session_closed: "A sessão não está aberta. Abra a sessão antes de incluir.",
  emergency: "Sinal de emergência: não entra na fila. Chame a equipe agora ou ligue para o SAMU (192).",
  desk_not_allowed: "Esta fila não recebe pessoas pela recepção. A gestão da unidade muda isso em Filas.",
  person_mismatch:
    "Esse CPF já tem cadastro com outro nome ou nascimento. Compare com o documento. Se ele estiver certo, deixe o CPF em branco.",
};
const conflict = (code: string) => new ApiError(409, code, undefined, MESSAGES[code]);

/** Para onde a recepção pode incluir agora: as sessões de hoje e as listas de espera. */
export async function deskOptions(ctx: ActionContext, unitId: string): Promise<DeskOptions> {
  if (!(await allowed(ctx.actor.permissions, ADD, unitId))) throw new ApiError(403, "no_permission");
  const { requiresPreRegistration, onlyLinked } = rulesOf(await requireUnit(ctx.db, unitId));
  const asksAddress = requiresPreRegistration || onlyLinked;
  const [{ sessions }, queues] = await Promise.all([
    todayInUnit(ctx, unitId),
    ctx.db
      .select()
      .from(queue)
      .where(and(eq(queue.unitId, unitId), eq(queue.active, true)))
      .orderBy(asc(queue.name)),
  ]);
  const atDesk = new Set(queues.filter((q) => hasDesk(q)).map((q) => q.id));
  return {
    sessions: sessions.flatMap((s) =>
      (s.state === "open" || s.state === "planned") && atDesk.has(s.queueId) && Date.parse(s.end) > ctx.now
        ? [
            {
              id: s.id,
              queue: s.queue,
              start: s.start,
              state: s.state,
              remainingSlots: s.slots === null ? null : Math.max(0, s.slots - s.taken),
              asksAddress: asksAddress && !s.waivesPreRegistration,
            },
          ]
        : [],
    ),
    queues: queues.filter(takesWaitlist).map((q) => ({ id: q.id, name: q.name })),
    asksAddress,
  };
}

/** O cadastro de quem já veio, pelo CPF do documento; a consulta que acha alguém fica na auditoria. */
export async function findAtDesk(ctx: ActionContext, unitId: string, cpf: string): Promise<DeskKnownPerson> {
  if (!(await allowed(ctx.actor.permissions, ADD, unitId))) throw new ApiError(403, "no_permission");
  const [row] = await ctx.db
    .select({ p: localPerson, address: preRegistration.address })
    .from(localPerson)
    .leftJoin(
      preRegistration,
      and(eq(preRegistration.localPersonId, localPerson.id), eq(preRegistration.unitId, unitId)),
    )
    .where(eq(localPerson.cpf, cpf));
  if (!row) return { person: null };
  const { p, address } = row;
  await runAction(
    ctx,
    { action: ADD, target: { kind: "local_person", id: p.id }, unitId, data: () => ({ event: "find" }) },
    async () => null,
  );
  const [account] = p.patientId
    ? await database.select({ phone: patient.phone }).from(patient).where(eq(patient.id, p.patientId))
    : [];
  return { person: { name: p.name, birthDate: p.birthDate, phone: p.phone ?? account?.phone ?? null, address } };
}

/** A conta do dono do CPF, só se bate com o documento: quem usou o CPF de outra pessoa não recebe a senha dela. */
async function accountOf(p: Person, cpf: string): Promise<string | null> {
  const [account] = await database
    .select({ id: patient.id, name: patient.name, birthDate: patient.birthDate })
    .from(patient)
    .where(eq(patient.cpf, cpf));
  return account && account.birthDate === p.birthDate && sameFirstName(account.name, p.name) ? account.id : null;
}

/**
 * A pessoa atendida. O documento na mão da recepção corrige o nome e o nascimento que ninguém conferiu; o que já foi
 * conferido, ou é de uma conta, não muda por aqui.
 */
async function personAtDesk(tx: TenantTx, p: Person) {
  const [known] = p.cpf ? await tx.select().from(localPerson).where(eq(localPerson.cpf, p.cpf)) : [];
  if (known && (known.birthDate !== p.birthDate || !sameFirstName(known.name, p.name))) {
    if (known.patientId || known.documentVerifiedAt) throw conflict("person_mismatch");
    await tx
      .update(localPerson)
      .set({ name: properName(p.name), birthDate: p.birthDate })
      .where(eq(localPerson.id, known.id));
  }
  const patientId = known?.patientId ?? (p.cpf ? await accountOf(p, p.cpf) : null);
  const { id } = await attendedPerson(tx, { name: p.name, birthDate: p.birthDate, cpf: p.cpf, patientId });
  if (p.phone) await tx.update(localPerson).set({ phone: p.phone }).where(eq(localPerson.id, id));
  return { id, patientId };
}

type Command = { answers: Answers; now: number; person: Person; guardianId: string | null };

const newEntry = (c: Command) => ({
  person: { name: c.person.name, birthDate: c.person.birthDate, cpf: c.person.cpf },
  answers: c.answers,
  guardianId: c.guardianId,
  id: randomUUID(),
});

function requireAddress(p: Person, asked: boolean) {
  if (asked && !p.address && !p.noFixedAddress)
    throw new ApiError(400, "invalid_input", {
      "person.address": ["Preencha o endereço ou marque “sem endereço fixo”."],
    });
}

const ticketOf = (day: SessionDay, e: Entry) => day.items.find((i) => i.entryId === e.id)?.ticket ?? null;

/**
 * AD-112: a recepção inclui quem está sem o app. Na fila de hoje entra presente (RN-FILA-03); na lista de espera, a
 * equipe liga quando sair a vaga (RN-LE-04). Sem documento, entra igual, e a recepção confere depois pelo ID.
 */
export async function addAtDesk(
  ctx: ActionContext,
  unitId: string,
  data: DeskInput,
  municipalityId: string | null,
): Promise<DeskResult> {
  const { person, to } = data;
  let account: string | null = null;
  const result = await runAction(
    ctx,
    {
      action: ADD,
      target: { kind: "entry", id: (r: DeskResult) => r.entryId },
      unitId,
      // RN-PERF-03: a prioridade dada aqui muda a ordem da fila, então fica registrada.
      data: () => ({ to: to.kind, hasDocument: person.hasDocument, priority: data.answers.groups }),
    },
    async (tx) => {
      const u = await requireUnit(tx, unitId);
      const { requiresPreRegistration, onlyLinked } = rulesOf(u);
      const asks = requiresPreRegistration || onlyLinked;

      const save = async (e: Entry, id: string, q: QueueRow, ticket: string | null): Promise<DeskResult> => {
        await insertEntry(tx, e, id, null, true);
        const address = person.noFixedAddress ? null : (person.address ?? undefined);
        const code = await registerAtDesk(tx, { unitId, localPersonId: id }, address, person.hasDocument, ctx);
        if (person.hasDocument) await verifyDocument(tx, id, ctx);
        return {
          entryId: e.id,
          person: properName(person.name),
          queue: q.name,
          ticket,
          code,
          hasDocument: person.hasDocument,
          support: e.classification.support,
        };
      };

      if (to.kind === "today")
        return inSession(tx, to.sessionId, async (c) => {
          if (c.rowQueue.unitId !== unitId || !c.rowQueue.active) throw new ApiError(404, "not_found");
          if (!hasDesk(c.rowQueue)) throw conflict("desk_not_allowed");
          requireAddress(person, asks && !c.row.waivesPreRegistration);
          if (!c.day || c.row.end.getTime() <= ctx.now) throw conflict("session_closed");
          // INV-01: a mesma ordem de travas da inscrição pelo app (sessão, depois fila).
          await tx.select({ id: queue.id }).from(queue).where(eq(queue.id, c.queue.id)).for("update");
          const activeEntries = await queueActiveEntries(tx, c.queue.id);
          const { id, patientId } = await personAtDesk(tx, person);
          account = patientId;
          const cmd = newEntry({ ...data, now: ctx.now, guardianId: patientId });
          const r = includeAtDesk(c.day, { ...cmd, queue: c.queue, session: c.session, activeEntries }, ctx.now);
          if (!r.ok) throw conflict(r.error);
          const { day, session, entry } = r.state;
          return { day, session, result: await save(entry, id, c.rowQueue, ticketOf(day, entry)) };
        });

      await tx.select({ id: queue.id }).from(queue).where(eq(queue.id, to.queueId)).for("update");
      const { s: q } = await activeQueue(tx, to.queueId);
      if (q.unitId !== unitId) throw new ApiError(404, "not_found");
      if (!takesWaitlist(q)) throw conflict("desk_not_allowed");
      requireAddress(person, asks);
      const activeEntries = await queueActiveEntries(tx, q.id);
      const { id, patientId } = await personAtDesk(tx, person);
      account = patientId;
      const cmd = newEntry({ ...data, now: ctx.now, guardianId: patientId });
      const r = createEntry(activeEntries, { ...cmd, queue: forList(q) }, ctx.now, unitConfig(u));
      if (!r.ok) throw conflict(r.error);
      return save(r.state, id, q, null);
    },
  );
  if (account && person.hasDocument) await verifyAccount(account, municipalityId, ctx.now);
  return result;
}
