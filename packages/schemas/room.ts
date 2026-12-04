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

export type RoomEdit = z.infer<typeof roomEditSchema>;
export type Room = z.infer<typeof roomSchema>;
