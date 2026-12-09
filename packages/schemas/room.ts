import z from "zod";

// AD-085: a sala é só o nome; a fila que ela chama vem da sessão daquela hora.
export const roomInputSchema = z.object({ name: z.string().trim().min(1) }).strict();

export type RoomInput = z.infer<typeof roomInputSchema>;

export const roomEditSchema = roomInputSchema.partial().strict();

export const roomSchema = z.object({
  id: z.uuid(),
  unitId: z.uuid(),
  name: z.string(),
  open: z.boolean(),
});

/** Na lista da unidade, quem está na sala agora (AD-086) e a última ação dela: a gestão libera a sala largada. */
export const roomListItemSchema = roomSchema.extend({
  occupant: z.object({ name: z.string(), lastActionAt: z.iso.datetime() }).nullable(),
});

export type RoomEdit = z.infer<typeof roomEditSchema>;
export type Room = z.infer<typeof roomSchema>;
export type RoomListItem = z.infer<typeof roomListItemSchema>;
