import { firstName } from "@fila-saude/domain";
import type { Room, RoomEdit, RoomInput, RoomListItem } from "@fila-saude/schemas/room";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { room, roomOccupant } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, runAction } from "infra/panel/action";
import { currentOccupant } from "infra/queue/occupancy";
import { CONFIGURE, requireUnit } from "./common";

type Row = typeof room.$inferSelect;

// AD-085: a sala é só o nome; a fila que ela chama vem da sessão daquela hora.
const forRoom = (e: Row): Room => ({ id: e.id, unitId: e.unitId, name: e.name, open: e.open });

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
    const [e] = await tx.insert(room).values({ unitId, name: data.name }).returning();
    return forRoom(e as Row);
  });
}

export async function editRoom(ctx: ActionContext, id: string, data: RoomEdit): Promise<Room> {
  const current = await requireRoom(ctx.db, id);
  return runAction(ctx, { action: CONFIGURE, target: { kind: "room", id }, unitId: current.unitId }, async (tx) => {
    if (data.name === undefined) return forRoom(current);
    const [e] = await tx.update(room).set({ name: data.name }).where(eq(room.id, id)).returning();
    return forRoom(e as Row);
  });
}

export async function archiveRoom(ctx: ActionContext, id: string): Promise<void> {
  const current = await requireRoom(ctx.db, id);
  await runAction(ctx, { action: CONFIGURE, target: { kind: "room", id }, unitId: current.unitId }, async (tx) => {
    if (current.open) throw new ApiError(409, "room_busy", undefined, "A sala está aberta.");
    // Sessão planejada ou aberta que usa a sala ficaria sem quem chama (ou sem poder encerrar).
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
        "A sala está em uma sessão planejada ou aberta. Tire-a dessas sessões antes de remover.",
      );
    await tx
      .update(room)
      .set({ archivedAt: new Date(ctx.now) })
      .where(eq(room.id, id));
    // AD-086: quem estava nela sai (a sala some das listas e ninguém a liberaria).
    await tx.delete(roomOccupant).where(eq(roomOccupant.roomId, id));
  });
}

export async function listRooms(ctx: ActionContext, unitId: string): Promise<RoomListItem[]> {
  const rows = await ctx.db
    .select({ r: room, occupied: roomOccupant.roomId })
    .from(room)
    .leftJoin(roomOccupant, eq(roomOccupant.roomId, room.id))
    .where(and(eq(room.unitId, unitId), isNull(room.archivedAt)))
    .orderBy(asc(room.createdAt));
  // Quem está na sala pela mesma regra da estação (quem ficou de ontem, parado, não conta).
  return Promise.all(
    rows.map(async ({ r, occupied }) => {
      const o = occupied ? await currentOccupant(ctx.db, r.id, ctx.now) : null;
      return {
        ...forRoom(r),
        occupant: o ? { name: firstName(o.name), lastActionAt: new Date(o.lastActionAt).toISOString() } : null,
      };
    }),
  );
}
