import { canChangeRequiresTriage, countActive } from "@fila-saude/domain";
import type { Queue, QueueEdit, QueueInput } from "@fila-saude/schemas/queues";
import { and, asc, eq, isNull } from "drizzle-orm";
import { entry } from "infra/database/municipal/schema/entry";
import { queue } from "infra/database/municipal/schema/queue";
import { session } from "infra/database/municipal/schema/session";
import { station, stationQueue } from "infra/database/municipal/schema/station";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { CONFIGURE, requireUnit } from "./common";

type Row = typeof queue.$inferSelect;

export function forList(s: Row): Queue {
  return {
    id: s.id,
    unitId: s.unitId,
    name: s.name,
    prefix: s.prefix,
    requiresTriage: s.requiresTriage,
    mode: s.mode,
    averageTimeMin: {
      ...(s.averageTriageTimeMin !== null ? { triage: s.averageTriageTimeMin } : {}),
      care: s.averageCareTimeMin,
    },
    active: s.active,
  };
}

export async function requireQueue(db: TenantDatabase, id: string): Promise<Row> {
  const [s] = await db.select().from(queue).where(eq(queue.id, id));
  if (!s) throw new ApiError(404, "not_found");
  return s;
}

async function freePrefix(db: TenantDatabase, unitId: string, prefix: string, except?: string) {
  const [other] = await db
    .select({ id: queue.id })
    .from(queue)
    .where(and(eq(queue.unitId, unitId), eq(queue.prefix, prefix)));
  if (other && other.id !== except) throw new ApiError(409, "prefix_in_use");
}

// T2.3: serviço da unidade com prefixo, triagem, modo e tempos médios.
export async function createQueue(ctx: ActionContext, unitId: string, data: QueueInput): Promise<Queue> {
  await requireUnit(ctx.db, unitId);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "queue", id: (s) => s.id }, unitId }, async (tx) => {
    await freePrefix(tx, unitId, data.prefix);
    const [s] = await tx
      .insert(queue)
      .values({
        unitId,
        name: data.name,
        prefix: data.prefix,
        requiresTriage: data.requiresTriage,
        mode: data.mode,
        averageTriageTimeMin: data.averageTimeMin.triage ?? null,
        ...(data.averageTimeMin.care ? { averageCareTimeMin: data.averageTimeMin.care } : {}),
      })
      .returning();
    return forList(s as Row);
  });
}

export async function editQueue(ctx: ActionContext, queueId: string, data: QueueEdit): Promise<Queue> {
  const current = await requireQueue(ctx.db, queueId);
  return runAction(
    ctx,
    { action: CONFIGURE, target: { kind: "queue", id: queueId }, unitId: current.unitId },
    async (tx) => {
      // Trava o serviço (a inscrição e a lista de espera travam o mesmo): a contagem de entradas ativas
      // abaixo não deixa escapar uma entrada que chega ao mesmo tempo (PD-42).
      await tx.select({ id: queue.id }).from(queue).where(eq(queue.id, queueId)).for("update");
      if (data.prefix && data.prefix !== current.prefix) await freePrefix(tx, current.unitId, data.prefix, queueId);

      if (data.requiresTriage !== undefined && data.requiresTriage !== current.requiresTriage) {
        const sessions = await tx.select({ state: session.state }).from(session).where(eq(session.queueId, queueId));
        if (!canChangeRequiresTriage(sessions))
          throw new ApiError(409, "session_open", undefined, "Há sessão aberta deste serviço.");
        if (!data.requiresTriage) {
          const [triage] = await tx
            .select({ id: station.id })
            .from(stationQueue)
            .innerJoin(station, eq(stationQueue.stationId, station.id))
            .where(and(eq(stationQueue.queueId, queueId), eq(station.stage, "triage"), isNull(station.archivedAt)));
          if (triage) throw new ApiError(409, "queue_in_triage_station");
        }
      }

      // PD-42: na v0.1 o modo só muda sem entradas ativas.
      if (data.mode && data.mode !== current.mode) {
        const entries = await tx.select({ state: entry.state }).from(entry).where(eq(entry.queueId, queueId));
        const active = countActive(entries);
        if (active > 0) throw new ApiError(409, "queue_has_entries", undefined, undefined, { activeEntries: active });
        if (data.mode === "regulated") {
          const [publicOne] = await tx
            .select({ id: session.id })
            .from(session)
            .where(and(eq(session.queueId, queueId), eq(session.visibility, "public"), eq(session.state, "planned")));
          if (publicOne) throw new ApiError(409, "regulated_queue");
        }
      }

      const [s] = await tx
        .update(queue)
        .set({
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.prefix !== undefined ? { prefix: data.prefix } : {}),
          ...(data.requiresTriage !== undefined ? { requiresTriage: data.requiresTriage } : {}),
          ...(data.mode !== undefined ? { mode: data.mode } : {}),
          ...(data.averageTimeMin
            ? {
                averageTriageTimeMin: data.averageTimeMin.triage ?? null,
                ...(data.averageTimeMin.care ? { averageCareTimeMin: data.averageTimeMin.care } : {}),
              }
            : {}),
        })
        .where(eq(queue.id, queueId))
        .returning();
      return forList(s as Row);
    },
  );
}

export async function listQueues(ctx: ActionContext, unitId: string): Promise<Queue[]> {
  const rows = await ctx.db.select().from(queue).where(eq(queue.unitId, unitId)).orderBy(asc(queue.createdAt));
  return rows.map(forList);
}
