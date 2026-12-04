import { countActive, isInternal, modeOf, queueProblems, sessionMode, sessionPath } from "@fila-saude/domain";
import type { Queue, QueueEdit, QueueInput } from "@fila-saude/schemas/queues";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import { entry } from "infra/database/municipal/schema/entry";
import { queue } from "infra/database/municipal/schema/queue";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import { unit } from "infra/database/municipal/schema/unit";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError, domainFields } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { toSetup, unitQueues } from "infra/queue/path";
import { CONFIGURE, requireUnit } from "./common";

type Row = typeof queue.$inferSelect;

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function forList(s: Row): Queue {
  return {
    id: s.id,
    unitId: s.unitId,
    name: s.name,
    description: s.description,
    prefix: s.prefix,
    channels: s.channels,
    classifiesRisk: s.classifiesRisk,
    occupations: s.occupations,
    destinations: s.destinations,
    mostCommon: s.mostCommon,
    averageTimeMin: s.averageTimeMin,
    active: s.active,
  };
}

export async function requireQueue(db: TenantDatabase, id: string): Promise<Row> {
  const [s] = await db.select().from(queue).where(eq(queue.id, id));
  if (!s) throw new ApiError(404, "not_found");
  return s;
}

/** AD-085: a fila contra as outras da unidade (letra, destinos, quem atende); a letra repetida é 409. */
async function check(db: TenantDatabase, unitId: string, candidate: Row) {
  const others = (await unitQueues(db, unitId)).filter((o) => o.id !== candidate.id);
  const problems = queueProblems(toSetup(candidate), others.map(toSetup));
  if (problems.prefix?.startsWith("a letra")) throw new ApiError(409, "prefix_in_use");
  if (Object.keys(problems).length > 0) throw new ApiError(400, "invalid_input", domainFields(problems));
}

// AD-085: a fila da unidade com os canais, a classificação, quem atende, os destinos e o tempo médio.
export async function createQueue(ctx: ActionContext, unitId: string, data: QueueInput): Promise<Queue> {
  await requireUnit(ctx.db, unitId);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "queue", id: (s) => s.id }, unitId }, async (tx) => {
    const values = { unitId, ...data };
    await check(tx, unitId, { id: "", active: true, createdAt: new Date(ctx.now), ...values } as Row);
    const [s] = await tx.insert(queue).values(values).returning();
    return forList(s as Row);
  });
}

export async function editQueue(ctx: ActionContext, queueId: string, data: QueueEdit): Promise<Queue> {
  const current = await requireQueue(ctx.db, queueId);
  return runAction(
    ctx,
    { action: CONFIGURE, target: { kind: "queue", id: queueId }, unitId: current.unitId },
    async (tx) => {
      // Trava a fila (a inscrição e a lista de espera travam o mesmo): a contagem de entradas ativas
      // abaixo não deixa escapar uma entrada que chega ao mesmo tempo (PD-42).
      await tx.select({ id: queue.id }).from(queue).where(eq(queue.id, queueId)).for("update");
      // As sessões da unidade são conferidas uma de cada vez (como em sessions.ts): uma sessão criada agora não
      // escapa da conferência do caminho abaixo.
      await tx.select({ id: unit.id }).from(unit).where(eq(unit.id, current.unitId)).for("update");
      // Os campos ausentes ficam como estão.
      const given = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as Partial<Row>;
      if (Object.keys(given).length === 0) return forList(current);
      const next: Row = { ...current, ...given };
      await check(tx, current.unitId, next);

      // O caminho das sessões abertas está no dia: classificar ou mandar para outro lugar só sem sessão aberta
      // com esta fila (a de entrada ou uma interna do caminho, que tem sala na sessão).
      const destinationsChanged = !sameSet(next.destinations, current.destinations);
      const pathChanged =
        next.classifiesRisk !== current.classifiesRisk || destinationsChanged || next.mostCommon !== current.mostCommon;
      if (pathChanged) {
        const [open] = await tx
          .selectDistinct({ id: session.id })
          .from(session)
          .leftJoin(sessionRoom, eq(sessionRoom.sessionId, session.id))
          .where(and(eq(session.state, "open"), or(eq(session.queueId, queueId), eq(sessionRoom.queueId, queueId))));
        if (open) throw new ApiError(409, "session_open", undefined, "Há sessão aberta desta fila.");
      }

      // AD-085: as vagas por canal das sessões planejadas e abertas são dos canais da fila; tirar um canal com vagas
      // deixaria a sessão sem como ser editada.
      const kept = new Set(next.channels.map((c) => c.channel));
      if (current.channels.some((c) => !kept.has(c.channel))) {
        const live = await tx
          .select({ channelSlots: session.channelSlots })
          .from(session)
          .where(and(eq(session.queueId, queueId), inArray(session.state, ["planned", "open"])));
        if (live.some((l) => Object.keys(l.channelSlots).some((c) => !kept.has(c as never))))
          throw new ApiError(
            409,
            "session_channel_slots",
            undefined,
            "Há sessão planejada ou aberta com vagas deste caminho; tire as vagas dele antes.",
          );
      }

      // AD-085: as salas das sessões planejadas e abertas chamam das filas do caminho de quando foram escolhidas.
      // Mudar quem é interna ou para onde se manda não pode deixar uma sala fora do caminho nem uma fila sem sala.
      const internalChanged = isInternal(toSetup(next)) !== isInternal(toSetup(current));
      if (internalChanged || destinationsChanged) {
        await checkSessionPaths(tx, current.unitId, next);
      }
      if (internalChanged && isInternal(toSetup(next))) {
        const entries = await tx.select({ state: entry.state }).from(entry).where(eq(entry.queueId, queueId));
        const active = countActive(entries);
        if (active > 0) throw new ApiError(409, "queue_has_entries", undefined, undefined, { activeEntries: active });
      }

      // PD-42 / RN-ENC-07: na v0.1 o modo (que vem dos canais, AD-085) só muda sem entradas ativas; nem o modo do
      // balcão (`modeOf`) nem o do app (`sessionMode`: tirar o app deixa quem entrou por ele sem como seguir).
      const modeChanged =
        modeOf(current.channels) !== modeOf(next.channels) ||
        sessionMode(current.channels) !== sessionMode(next.channels);
      if (modeChanged) {
        const entries = await tx.select({ state: entry.state }).from(entry).where(eq(entry.queueId, queueId));
        const active = countActive(entries);
        if (active > 0) throw new ApiError(409, "queue_has_entries", undefined, undefined, { activeEntries: active });
      }
      // A sessão pública é a do app: sem o app entre os caminhos, não pode haver uma planejada ou aberta.
      if (sessionMode(next.channels) === "regulated" && sessionMode(current.channels) !== "regulated") {
        const [publicOne] = await tx
          .select({ id: session.id })
          .from(session)
          .where(
            and(
              eq(session.queueId, queueId),
              eq(session.visibility, "public"),
              inArray(session.state, ["planned", "open"]),
            ),
          );
        if (publicOne) throw new ApiError(409, "regulated_queue");
      }

      const [s] = await tx.update(queue).set(given).where(eq(queue.id, queueId)).returning();
      return forList(s as Row);
    },
  );
}

/** Cada sessão planejada ou aberta da unidade continua com uma sala para cada fila do caminho, e só delas. */
async function checkSessionPaths(tx: TenantDatabase, unitId: string, candidate: Row) {
  const all = (await unitQueues(tx, unitId)).map((q) => (q.id === candidate.id ? candidate : q));
  const active = all.filter((q) => q.active).map(toSetup);
  const ids = all.map((q) => q.id);
  const live = await tx
    .select({ id: session.id, queueId: session.queueId })
    .from(session)
    .where(and(inArray(session.queueId, ids), inArray(session.state, ["planned", "open"])));
  if (live.length === 0) return;
  const rooms = await tx
    .select({ sessionId: sessionRoom.sessionId, queueId: sessionRoom.queueId })
    .from(sessionRoom)
    .where(
      inArray(
        sessionRoom.sessionId,
        live.map((l) => l.id),
      ),
    );
  for (const l of live) {
    const used = new Set(rooms.filter((r) => r.sessionId === l.id).map((r) => r.queueId));
    let path: Set<string>;
    try {
      // Como no pathOf: as ativas, mais a de entrada mesmo se desativada.
      const own = all.find((q) => q.id === l.queueId);
      const queues = own && !own.active ? [toSetup(own), ...active] : active;
      path = new Set(sessionPath(l.queueId, queues).map((q) => q.id));
    } catch {
      path = new Set();
    }
    // Sem salas (sessão antiga), só conta se a de entrada ainda abre um caminho.
    const same = used.size === 0 ? path.size > 0 : path.size === used.size && [...used].every((q) => path.has(q));
    if (!same)
      throw new ApiError(
        409,
        "session_path",
        undefined,
        "Há sessão planejada ou aberta com este caminho; edite-a antes.",
      );
  }
}

export async function listQueues(ctx: ActionContext, unitId: string): Promise<Queue[]> {
  const rows = await ctx.db.select().from(queue).where(eq(queue.unitId, unitId)).orderBy(asc(queue.createdAt));
  return rows.map(forList);
}
