import z from "zod";
import { occupationSchema } from "./user.ts";

// AD-085: por onde se entra na fila e até quando o canal guarda as vagas dele.
export const channelSchema = z.enum(["app", "app_referral", "desk", "regulation", "forward"]);
export const releaseBeforeSchema = z.enum(["opening", "24h", "3d"]);

export const queueInputSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().nullable(),
  // A fila interna (só encaminhamento) não tem letra: a senha é a de quem encaminhou.
  prefix: z
    .string()
    .regex(/^[A-Z]{1,3}$/, "1 a 3 letras maiúsculas")
    .nullable(),
  channels: z.array(z.object({ channel: channelSchema, releaseBefore: releaseBeforeSchema })),
  classifiesRisk: z.boolean(),
  occupations: z.array(occupationSchema),
  destinations: z.array(z.uuid()),
  mostCommon: z.uuid().nullable(),
  averageTimeMin: z.number().int().min(1),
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
