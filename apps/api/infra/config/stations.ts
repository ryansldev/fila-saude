import type { Station, StationEdit, StationInput } from "@fila-saude/schemas/station";
import { and, asc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { queue } from "infra/database/municipal/schema/queue";
import { session, sessionStation } from "infra/database/municipal/schema/session";
import { station, stationQueue } from "infra/database/municipal/schema/station";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { CONFIGURE, requireUnit } from "./common";

type Row = typeof station.$inferSelect;

async function forStation(db: TenantDatabase, e: Row): Promise<Station> {
  const queues = await db
    .select({ id: stationQueue.queueId })
    .from(stationQueue)
    .where(eq(stationQueue.stationId, e.id));
  return {
    id: e.id,
    unitId: e.unitId,
    name: e.name,
    stage: e.stage,
    queues: queues.map((s) => s.id),
    open: e.open,
  };
}

// RN-EST-01 / RN-TRI-02: serviços da mesma unidade; estação de triagem só com serviços que exigem triagem.
async function validateQueues(db: TenantDatabase, unitId: string, stage: Row["stage"], ids: string[]) {
  const found = await db.select().from(queue).where(inArray(queue.id, ids));
  if (found.length !== new Set(ids).size || found.some((s) => s.unitId !== unitId)) {
    throw new ApiError(400, "invalid_input", { queues: ["só serviços desta unidade"] });
  }
  if (stage === "triage" && found.some((s) => !s.requiresTriage)) {
    throw new ApiError(400, "invalid_input", {
      queues: ["estação de triagem só atende serviços que exigem triagem"],
    });
  }
}

export async function requireStation(db: TenantDatabase, id: string): Promise<Row> {
  const [e] = await db
    .select()
    .from(station)
    .where(and(eq(station.id, id), isNull(station.archivedAt)));
  if (!e) throw new ApiError(404, "not_found");
  return e;
}

export async function createStation(ctx: ActionContext, unitId: string, data: StationInput): Promise<Station> {
  await requireUnit(ctx.db, unitId);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "station", id: (e) => e.id }, unitId }, async (tx) => {
    await validateQueues(tx, unitId, data.stage, data.queues);
    const [e] = await tx.insert(station).values({ unitId, name: data.name, stage: data.stage }).returning();
    const row = e as Row;
    await tx.insert(stationQueue).values(data.queues.map((queueId) => ({ stationId: row.id, queueId })));
    return forStation(tx, row);
  });
}

export async function editStation(ctx: ActionContext, id: string, data: StationEdit): Promise<Station> {
  const current = await requireStation(ctx.db, id);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "station", id }, unitId: current.unitId }, async (tx) => {
    let row = current;
    if (data.name !== undefined) {
      const [e] = await tx.update(station).set({ name: data.name }).where(eq(station.id, id)).returning();
      row = e as Row;
    }
    if (data.queues) {
      await validateQueues(tx, current.unitId, current.stage, data.queues);
      // Como no arquivar: sessão planejada ou aberta de um serviço tirado ficaria sem quem chame.
      const kept = data.queues;
      const [inUse] = await tx
        .select({ id: session.id })
        .from(sessionStation)
        .innerJoin(session, eq(sessionStation.sessionId, session.id))
        .where(
          and(
            eq(sessionStation.stationId, id),
            inArray(session.state, ["planned", "open"]),
            kept.length > 0 ? notInArray(session.queueId, kept) : undefined,
          ),
        )
        .limit(1);
      if (inUse)
        throw new ApiError(
          409,
          "station_in_use",
          undefined,
          "A estação está em uma sessão planejada ou aberta deste serviço. Tire-a dessas sessões antes.",
        );
      await tx.delete(stationQueue).where(eq(stationQueue.stationId, id));
      await tx.insert(stationQueue).values(data.queues.map((queueId) => ({ stationId: id, queueId })));
    }
    return forStation(tx, row);
  });
}

export async function archiveStation(ctx: ActionContext, id: string): Promise<void> {
  const current = await requireStation(ctx.db, id);
  await runAction(ctx, { action: CONFIGURE, target: { kind: "station", id }, unitId: current.unitId }, async (tx) => {
    if (current.open) throw new ApiError(409, "station_busy", undefined, "A estação está aberta.");
    // Sessão planejada ou aberta que usa a estação ficaria sem quem chama (ou sem poder encerrar).
    const [inUse] = await tx
      .select({ id: session.id })
      .from(sessionStation)
      .innerJoin(session, eq(sessionStation.sessionId, session.id))
      .where(and(eq(sessionStation.stationId, id), inArray(session.state, ["planned", "open"])))
      .limit(1);
    if (inUse)
      throw new ApiError(
        409,
        "station_in_use",
        undefined,
        "A estação está em uma sessão planejada ou aberta. Tire-a dessas sessões antes de remover.",
      );
    await tx
      .update(station)
      .set({ archivedAt: new Date(ctx.now) })
      .where(eq(station.id, id));
  });
}

export async function listStations(ctx: ActionContext, unitId: string): Promise<Station[]> {
  const rows = await ctx.db
    .select()
    .from(station)
    .where(and(eq(station.unitId, unitId), isNull(station.archivedAt)))
    .orderBy(asc(station.createdAt));
  return Promise.all(rows.map((e) => forStation(ctx.db, e)));
}
