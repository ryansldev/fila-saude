import {
  type Action,
  close,
  entryOutcome,
  firstName,
  hasPriority,
  type ItemState,
  openSession,
  type SessionDay,
  sameDay,
  sessionOrigin,
  verificationInEntry,
  verifyAndMark,
} from "@fila-saude/domain";
import type { QueueItem, SessionList, TodayList } from "@fila-saude/schemas/queue";
import type { Session } from "@fila-saude/schemas/session";
import { and, asc, count, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { requireUnit, SESSION } from "infra/config/common";
import { forSession, requireSession } from "infra/config/sessions";
import database from "infra/database";
import { patient } from "infra/database/central/schema/auth";
import { entry } from "infra/database/municipal/schema/entry";
import { localPerson } from "infra/database/municipal/schema/local-person";
import { preRegistration } from "infra/database/municipal/schema/pre-registration";
import { queue } from "infra/database/municipal/schema/queue";
import { room } from "infra/database/municipal/schema/room";
import { session } from "infra/database/municipal/schema/session";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { conditionsInUnit } from "infra/panel/guard";
import { resolvePreRegistration, verifyAccount, verifyDocument } from "infra/pre-registration";
import { buildDay, inSession, readDay } from "./day";
import { roomsToday } from "./occupancy";
import { stageOf } from "./path";

// "52998224725" → "•••.982.247-••": o bastante para conferir com o documento sem expor o CPF inteiro.
const maskedCpf = (cpf: string | null) => (cpf ? `•••.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-••` : null);

type EntryData = Pick<QueueItem, "name" | "document" | "guardian" | "preRegistration">;

/**
 * Numa consulta só (entrada ⋈ pessoa local), o que Atendimentos do dia mostra de cada pessoa: nome, documento para
 * conferir e, quando outra conta inscreveu, o primeiro nome dela (do banco central) e a relação (2026-11-16).
 */
async function entryData(db: TenantDatabase, ids: string[]): Promise<Map<string, EntryData>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({
      id: entry.id,
      name: localPerson.name,
      birthDate: localPerson.birthDate,
      cpf: localPerson.cpf,
      owner: localPerson.patientId,
      guardianId: entry.guardianPatientId,
      relationship: entry.guardianRelationship,
      code: preRegistration.code,
      preRegistration: preRegistration.state,
    })
    .from(entry)
    .innerJoin(localPerson, eq(entry.localPersonId, localPerson.id))
    .innerJoin(queue, eq(entry.queueId, queue.id))
    .leftJoin(
      preRegistration,
      and(eq(preRegistration.localPersonId, localPerson.id), eq(preRegistration.unitId, queue.unitId)),
    )
    .where(inArray(entry.id, ids));
  // Outra conta inscreveu quando quem inscreveu não é a própria pessoa atendida.
  const fromOtherAccount = (l: (typeof rows)[number]) => l.guardianId !== null && l.guardianId !== l.owner;
  const accountIds = [...new Set(rows.filter(fromOtherAccount).map((l) => l.guardianId as string))];
  const accounts =
    accountIds.length === 0
      ? []
      : await database
          .select({ id: patient.id, name: patient.name })
          .from(patient)
          .where(inArray(patient.id, accountIds));
  const names = new Map(accounts.map((c) => [c.id, firstName(c.name)]));
  return new Map(
    rows.map((l) => {
      const forWhom = fromOtherAccount(l) ? names.get(l.guardianId as string) : undefined;
      return [
        l.id,
        {
          name: l.name,
          document: { birthDate: l.birthDate, cpf: maskedCpf(l.cpf) },
          guardian: forWhom ? { name: forWhom, relationship: l.relationship } : null,
          preRegistration: l.code && l.preRegistration ? { code: l.code, state: l.preRegistration } : null,
        },
      ];
    }),
  );
}

export async function entryNames(db: TenantDatabase, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ id: entry.id, name: localPerson.name })
    .from(entry)
    .innerJoin(localPerson, eq(entry.localPersonId, localPerson.id))
    .where(inArray(entry.id, ids));
  return new Map(rows.map((l) => [l.id, l.name]));
}

async function forList(
  db: TenantDatabase,
  sessionId: string,
  day: SessionDay | null,
  documents: boolean,
): Promise<SessionList> {
  const { s } = await requireSession(db, sessionId);
  const items = day?.items ?? [];
  const data = await entryData(
    db,
    items.map((i) => i.entryId),
  );
  const [reserve] = await db
    .select({ n: count() })
    .from(entry)
    .where(and(eq(entry.sessionId, sessionId), eq(entry.state, "in_reserve")));
  const inReserve = reserve?.n ?? 0;
  return {
    session: await forSession(db, s),
    items: items.map((i) => ({
      id: i.id,
      entryId: i.entryId,
      ticket: i.ticket,
      name: data.get(i.entryId)?.name ?? "",
      stage: stageOf(day, i.queueId),
      state: i.state,
      skips: i.skips,
      risk: i.risk,
      priority: hasPriority(i.priority),
      roomId: day?.rooms.find((e) => e.calledItemId === i.id)?.id ?? null,
      pendingChecks: i.pendingChecks,
      // RN-PERF-01: documento e quem inscreveu (dado de outra conta) só para quem pode ver documentos.
      document: documents ? (data.get(i.entryId)?.document ?? null) : null,
      guardian: documents ? (data.get(i.entryId)?.guardian ?? null) : null,
      preRegistration: documents ? (data.get(i.entryId)?.preRegistration ?? null) : null,
    })),
    reserve: inReserve,
  };
}

// Qualquer pessoa da equipe com papel na unidade (ou no município) vê os atendimentos do dia (decisão F1).
export async function sessionList(ctx: ActionContext, sessionId: string): Promise<SessionList> {
  const { queue } = await requireSession(ctx.db, sessionId);
  await fromUnitStaff(ctx, queue.unitId);
  return forList(ctx.db, sessionId, await readDay(ctx.db, sessionId), seesDocuments(ctx, queue.unitId));
}

// T3.4 / PD-33: abertura por botão; o worker chama a mesma função depois.
export async function openDaySession(ctx: ActionContext, sessionId: string): Promise<SessionList> {
  const { queue: q, s } = await requireSession(ctx.db, sessionId);
  return runAction(
    ctx,
    {
      action: SESSION,
      target: { kind: "session", id: sessionId },
      unitId: q.unitId,
      data: () => ({ event: "open" }),
    },
    async (tx) => {
      const day = await inSession(tx, sessionId, async (c) => {
        if (c.row.state !== "planned") throw new ApiError(409, "forbidden_transition");
        // AD-085: a senha segue no dia pela fila de entrada; com outra sessão dela aberta, as duas dariam a mesma
        // senha. A fila travada (depois da sessão, a ordem da inscrição) põe em série duas aberturas ao mesmo tempo.
        await tx.execute(sql`select 1 from ${queue} where ${queue.id} = ${q.id} for update`);
        const others = await tx
          .select({ start: session.start })
          .from(session)
          .where(and(eq(session.queueId, q.id), eq(session.state, "open"), ne(session.id, sessionId)));
        // Também a de outro dia esquecida aberta: ela segue numerando, e a de hoje recomeçaria do 1 (C-046 duas vezes).
        if (others.length > 0) {
          const tz = (await requireUnit(tx, q.unitId)).timeZone;
          const today = others.some((o) => sameDay(o.start.getTime(), s.start.getTime(), tz));
          throw new ApiError(
            409,
            "session_open",
            undefined,
            today
              ? "A outra sessão desta fila ainda está aberta. Encerre-a antes."
              : "Uma sessão de outro dia desta fila ainda está aberta. Encerre-a antes.",
          );
        }
        const r = openSession(
          c.day ?? (await buildDay(tx, sessionId)),
          c.session,
          c.entries,
          { queue: c.queue, acceptedPhotos: [] },
          ctx.now,
        );
        if (!r.ok) throw new ApiError(409, r.error);
        return {
          day: r.state.day,
          session: r.state.session,
          entries: r.state.entries,
          events: r.events,
          result: r.state.day,
        };
      });
      return forList(tx, sessionId, day, seesDocuments(ctx, q.unitId));
    },
  );
}

// T3.9 / RN-SES-01..03: encerrar só sem estação com chamado; remanejados e faltas pelo domínio.
export async function closeDaySession(ctx: ActionContext, sessionId: string): Promise<SessionList> {
  const { queue } = await requireSession(ctx.db, sessionId);
  return runAction(
    ctx,
    {
      action: SESSION,
      target: { kind: "session", id: sessionId },
      unitId: queue.unitId,
      data: () => ({ event: "close" }),
    },
    async (tx) => {
      const day = await inSession(tx, sessionId, async (c) => {
        if (c.day?.state !== "open") throw new ApiError(409, "forbidden_transition");
        const r = close(c.day, c.entries, ctx.now, {
          withoutSignalWithoutContingency: false,
          origin: sessionOrigin(c.session, c.queue),
        });
        if (!r.ok) throw new ApiError(409, r.error);
        return { day: r.state.day, entries: r.state.entries, result: r.state.day };
      });
      return forList(tx, sessionId, day, seesDocuments(ctx, queue.unitId));
    },
  );
}

// RN-FILA-05 / RN-ID-05: a recepção confere e marca a presença na mesma ação (quem teve o QR recusado).
// A conferência fica: o dono da conta fica verificado na central; outra pessoa, conferida na unidade.
export async function markAttendanceInQueue(
  ctx: ActionContext,
  sessionId: string,
  data: {
    entryId: string;
    result: "matches" | "does_not_match" | "priority_does_not_match";
    reason?: string | undefined;
  },
  municipalityId: string | null = null,
): Promise<SessionList> {
  const { queue } = await requireSession(ctx.db, sessionId);
  let verifiedAccount: string | null = null;
  const list = await runAction(
    ctx,
    {
      action: "verify_and_mark_attendance",
      target: { kind: "entry", id: data.entryId },
      unitId: queue.unitId,
      reason: data.reason ?? null,
      // Recusar a validação tira a pessoa da fila; tirar a prioridade mexe na ordem (RN-PERF-03): com motivo.
      requiresReason: data.result === "does_not_match" || data.result === "priority_does_not_match",
      data: () => ({ result: data.result }),
    },
    async (tx) => {
      const day = await inSession(tx, sessionId, async (c) => {
        const item = c.day?.items.find((i) => i.entryId === data.entryId);
        if (!c.day || !item) throw new ApiError(404, "not_found");
        const cmd = { itemId: item.id, result: data.result, ...(data.reason ? { reason: data.reason } : {}) };
        const r = verifyAndMark(c.day, cmd, ctx.now);
        if (!r.ok) throw new ApiError(409, r.error);
        const entries = c.entries.map((en) => {
          const it = r.state.items.find((i) => i.entryId === en.id);
          if (!it || en.state !== "in_queue") return en;
          // AD-024: a prioridade conferida (ou retirada) fica na entrada e vale nas próximas idas.
          const verified =
            en.id === data.entryId && data.result !== "does_not_match" ? verificationInEntry(en, it) : en;
          const d = entryOutcome(verified, it);
          return d.ok ? d.state : verified;
        });
        return { day: r.state, entries, result: r.state };
      });
      const matches = data.result !== "does_not_match";
      const [row] = await tx
        .select({
          personId: localPerson.id,
          patientId: localPerson.patientId,
          guardian: entry.guardianPatientId,
        })
        .from(entry)
        .innerJoin(localPerson, eq(entry.localPersonId, localPerson.id))
        .where(eq(entry.id, data.entryId));
      if (row) {
        // AD-111: a mesma conferência resolve o pré-cadastro e apaga a foto do documento.
        const target = { unitId: queue.unitId, localPersonId: row.personId };
        if (matches) await resolvePreRegistration(tx, target, "validated", ctx, ["sent", "refused"]);
        else await resolvePreRegistration(tx, target, "refused", ctx);
        if (matches && row.patientId && row.patientId === row.guardian) verifiedAccount = row.patientId;
        else if (matches) await verifyDocument(tx, row.personId, ctx);
      }
      return forList(tx, sessionId, day, seesDocuments(ctx, queue.unitId));
    },
  );
  if (verifiedAccount) await verifyAccount(verifiedAccount, municipalityId, ctx.now);
  return list;
}

// F1 (revisto): os atendimentos do dia são de quem tem, na unidade, alguma ação deles (como o menu do painel).
export const QUEUE_ACTIONS: Action[] = ["open_cancel_close_session", "verify_and_mark_attendance", "operate_calls"];

/** RN-PERF-01: a recepção e quem agenda veem os documentos; os outros perfis da unidade, não. */
const seesDocuments = (ctx: ActionContext, unitId: string) =>
  conditionsInUnit(ctx.actor.permissions, "view_documents", unitId) !== null;

export async function fromUnitStaff(ctx: ActionContext, unitId: string) {
  for (const action of QUEUE_ACTIONS) {
    if (conditionsInUnit(ctx.actor.permissions, action, unitId) !== null) return;
  }
  throw new ApiError(403, "no_permission");
}

/** O dia da unidade para a equipe: as sessões de hoje (com o nome da fila) e as salas. */
type TodayInUnit = { sessions: (Session & { queue: string })[]; rooms: { id: string; name: string }[] };

// F1: sessões de hoje (dia local da unidade) e estações, para quem tem ação da fila na unidade.
export async function todayInUnit(ctx: ActionContext, unitId: string): Promise<TodayInUnit> {
  const u = await requireUnit(ctx.db, unitId);
  await fromUnitStaff(ctx, unitId);
  const rows = await ctx.db
    .select({ s: session, queue: queue.name })
    .from(session)
    .innerJoin(queue, eq(session.queueId, queue.id))
    .where(
      and(
        eq(queue.unitId, unitId),
        // Sessão aberta de outro dia continua aqui até alguém encerrar (senão ficaria presa).
        or(
          eq(session.state, "open"),
          and(gt(session.end, new Date(ctx.now - 36 * 3600_000)), lt(session.start, new Date(ctx.now + 36 * 3600_000))),
        ),
      ),
    )
    .orderBy(asc(session.start));
  const sessions = [];
  for (const { s, queue: name } of rows) {
    if (s.state === "cancelled") continue;
    if (s.state !== "open" && !sameDay(s.start.getTime(), ctx.now, u.timeZone)) continue;
    sessions.push({ ...(await forSession(ctx.db, s)), queue: name });
  }
  const rooms = await ctx.db
    .select({ id: room.id, name: room.name })
    .from(room)
    .where(and(eq(room.unitId, unitId), isNull(room.archivedAt)))
    .orderBy(asc(room.createdAt));
  return { sessions, rooms };
}

const iso = (n: number | null | undefined) => (n == null ? null : new Date(n).toISOString());

// Atendimentos do dia, caminho C: as sessões de hoje (as mesmas de `/hoje`) e as pessoas de todas, numa consulta.
export async function todayList(ctx: ActionContext, unitId: string): Promise<TodayList> {
  const today = await todayInUnit(ctx, unitId);
  const documents = seesDocuments(ctx, unitId);
  const roomName = new Map(today.rooms.map((e) => [e.id, e.name]));
  const sessions: TodayList["sessions"] = [];
  const items: TodayList["items"] = [];
  // As sessões são independentes: lidas em paralelo (a tela consulta a cada poucos segundos).
  const loaded = await Promise.all(
    today.sessions.map(async (s) => {
      const day = await readDay(ctx.db, s.id);
      return { s, day, list: await forList(ctx.db, s.id, day, documents) };
    }),
  );
  for (const { s, day, list } of loaded) {
    const inStates = (states: ItemState[]) => list.items.filter((i) => states.includes(i.state)).length;
    sessions.push({
      ...s,
      reserve: list.reserve,
      counts: {
        inQueue: inStates(["remote", "present", "called"]),
        inUnit: inStates(["present"]),
        onTheWay: inStates(["remote"]),
        called: inStates(["called"]),
        attended: inStates(["done_in_queue"]),
      },
    });
    for (const i of list.items) {
      const fromDay = day?.items.find((x) => x.id === i.id);
      const call = day?.calls.findLast((c) => c.itemId === i.id);
      const since = i.state === "called" ? iso(call?.at) : i.state === "present" ? iso(fromDay?.presentSince) : null;
      items.push({
        ...i,
        sessionId: s.id,
        queue: s.queue,
        since,
        room: i.state === "called" && i.roomId ? (roomName.get(i.roomId) ?? null) : null,
      });
    }
  }
  const open = loaded
    .filter(({ s }) => s.state === "open")
    .map(({ s, day }) => ({ id: s.id, roomIds: s.rooms.map((r) => r.roomId), day }));
  const rooms = await roomsToday(ctx.db, today.rooms, open, ctx.now);
  return { now: new Date(ctx.now).toISOString(), sessions, items, rooms };
}
