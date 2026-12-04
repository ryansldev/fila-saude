import z from "zod";

export const queueModeSchema = z.enum(["direct", "referral", "regulated"]);

export const queueInputSchema = z.object({
  name: z.string().trim().min(1),
  prefix: z.string().regex(/^[A-Z]{1,3}$/, "1 a 3 letras maiúsculas"),
  requiresTriage: z.boolean(),
  mode: queueModeSchema,
  averageTimeMin: z.object({
    triage: z.number().int().min(1).optional(),
    care: z.number().int().min(1).optional(),
  }),
});

export type QueueInput = z.infer<typeof queueInputSchema>;

export const queueEditSchema = queueInputSchema.partial();

export const queueSchema = queueInputSchema.extend({
  id: z.uuid(),
  unitId: z.uuid(),
  active: z.boolean(),
});

export type QueueEdit = z.infer<typeof queueEditSchema>;
export type Queue = z.infer<typeof queueSchema>;
