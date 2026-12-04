import type { Room, RoomEdit, RoomInput } from "@fila-saude/schemas/room";
import { and, asc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { queue } from "infra/database/municipal/schema/queue";
import { room, roomQueue } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { CONFIGURE, requireUnit } from "./common";

type Row = typeof room.$inferSelect;

async function forRoom(db: TenantDatabase, e: Row): Promise<Room> {
  const queues = await db.select({ id: roomQueue.queueId }).from(roomQueue).where(eq(roomQueue.roomId, e.id));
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

export async function requireRoom(db: TenantDatabase, id: string): Promise<Row> {
  const [e] = await db
    .select()
    .from(room)
    .where(and(eq(room.id, id), isNull(room.archivedAt)));
  if (!e) throw new ApiError(404, "not_found");
  return e;
}

export async function createRoom(ctx: ActionContext, unitId: string, data: RoomInput): Promise<Room> {
  await requireUnit(ctx.db, unitId);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "room", id: (e) => e.id }, unitId }, async (tx) => {
    await validateQueues(tx, unitId, data.stage, data.queues);
    const [e] = await tx.insert(room).values({ unitId, name: data.name, stage: data.stage }).returning();
    const row = e as Row;
    await tx.insert(roomQueue).values(data.queues.map((queueId) => ({ roomId: row.id, queueId })));
    return forRoom(tx, row);
  });
}

export async function editRoom(ctx: ActionContext, id: string, data: RoomEdit): Promise<Room> {
  const current = await requireRoom(ctx.db, id);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "room", id }, unitId: current.unitId }, async (tx) => {
    let row = current;
    if (data.name !== undefined) {
      const [e] = await tx.update(room).set({ name: data.name }).where(eq(room.id, id)).returning();
      row = e as Row;
    }
    if (data.queues) {
      await validateQueues(tx, current.unitId, current.stage, data.queues);
      // Como no arquivar: sessão planejada ou aberta de um serviço tirado ficaria sem quem chame.
      const kept = data.queues;
      const [inUse] = await tx
        .select({ id: session.id })
        .from(sessionRoom)
        .innerJoin(session, eq(sessionRoom.sessionId, session.id))
        .where(
          and(
            eq(sessionRoom.roomId, id),
            inArray(session.state, ["planned", "open"]),
            kept.length > 0 ? notInArray(session.queueId, kept) : undefined,
          ),
        )
        .limit(1);
      if (inUse)
        throw new ApiError(
          409,
          "room_in_use",
          undefined,
          "A estação está em uma sessão planejada ou aberta deste serviço. Tire-a dessas sessões antes.",
        );
      await tx.delete(roomQueue).where(eq(roomQueue.roomId, id));
      await tx.insert(roomQueue).values(data.queues.map((queueId) => ({ roomId: id, queueId })));
    }
    return forRoom(tx, row);
  });
}

export async function archiveRoom(ctx: ActionContext, id: string): Promise<void> {
  const current = await requireRoom(ctx.db, id);
  await runAction(ctx, { action: CONFIGURE, target: { kind: "room", id }, unitId: current.unitId }, async (tx) => {
    if (current.open) throw new ApiError(409, "room_busy", undefined, "A estação está aberta.");
    // Sessão planejada ou aberta que usa a estação ficaria sem quem chama (ou sem poder encerrar).
    const [inUse] = await tx
      .select({ id: session.id })
      .from(sessionRoom)
      .innerJoin(session, eq(sessionRoom.sessionId, session.id))
      .where(and(eq(sessionRoom.roomId, id), inArray(session.state, ["planned", "open"])))
      .limit(1);
    if (inUse)
      throw new ApiError(
        409,
        "room_in_use",
        undefined,
        "A estação está em uma sessão planejada ou aberta. Tire-a dessas sessões antes de remover.",
      );
    await tx
      .update(room)
      .set({ archivedAt: new Date(ctx.now) })
      .where(eq(room.id, id));
  });
}

export async function listRooms(ctx: ActionContext, unitId: string): Promise<Room[]> {
  const rows = await ctx.db
    .select()
    .from(room)
    .where(and(eq(room.unitId, unitId), isNull(room.archivedAt)))
    .orderBy(asc(room.createdAt));
  return Promise.all(rows.map((e) => forRoom(ctx.db, e)));
}
