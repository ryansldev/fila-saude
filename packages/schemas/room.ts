import z from "zod";

export const stageSchema = z.enum(["triage", "care"]);

export const roomInputSchema = z.object({
  name: z.string().trim().min(1),
  stage: stageSchema,
  queues: z.array(z.uuid()).min(1),
});

export type RoomInput = z.infer<typeof roomInputSchema>;

// A etapa não muda depois de criada.
export const roomEditSchema = z
  .object({ name: z.string().trim().min(1), queues: z.array(z.uuid()).min(1) })
  .partial()
  .strict();

export const roomSchema = z.object({
  id: z.uuid(),
  unitId: z.uuid(),
  name: z.string(),
  stage: stageSchema,
  queues: z.array(z.uuid()),
  open: z.boolean(),
});

export type RoomEdit = z.infer<typeof roomEditSchema>;
export type Room = z.infer<typeof roomSchema>;
