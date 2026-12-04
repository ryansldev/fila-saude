import z from "zod";
import { channelSchema } from "./queues.ts";

/** Campos de configuração compartilhados por sessão e série. */
export const sessionConfigFields = {
  slots: z.number().int().min(1).nullable(),
  visibility: z.enum(["public", "private"]),
  waivesPreRegistration: z.boolean(),
  professional: z.string().trim().min(1).nullable(),
  /** AD-085: as salas da sessão, cada uma com a fila do caminho que chama. */
  rooms: z.array(z.object({ roomId: z.uuid(), queueId: z.uuid() })),
  /** AD-085: as vagas de cada canal; somam `slots` quando dadas. */
  channelSlots: z.partialRecord(channelSchema, z.number().int().min(0)).default({}),
};

/** Na edição, sem o padrão: o que não vem fica como está. */
const channelSlotsEdit = z.partialRecord(channelSchema, z.number().int().min(0));

/**
 * RN-SES-06: um intervalo do horário, o vão entre duas faixas (ex.: 09:00 às 12:00 e 13:00 às 18:00 têm o intervalo
 * das 12:00 às 13:00). `start` e `end` da sessão são o início da primeira faixa e o fim da última.
 */
export const sessionBreakSchema = z.object({ start: z.iso.datetime(), end: z.iso.datetime() });

/** RN-SES-06 (HF1): uma faixa do horário, como a API recebe; a sessão é uma ou mais faixas sem sobreposição. */
export const sessionBandSchema = z
  .object({ start: z.iso.datetime(), end: z.iso.datetime() })
  .refine((b) => Date.parse(b.end) > Date.parse(b.start), { message: "fim deve ser depois do início", path: ["end"] });

const bandsSchema = z.array(sessionBandSchema).min(1, { message: "inclua um horário" });

export const sessionInputSchema = z.object({
  queueId: z.uuid(),
  /** As faixas do horário, em qualquer ordem; uma só é o caso comum. */
  bands: bandsSchema,
  ...sessionConfigFields,
});

export type SessionInput = z.infer<typeof sessionInputSchema>;

export const sessionStateSchema = z.enum(["planned", "open", "closed", "cancelled"]);

// Edição: horário (as faixas, só planejada) e configuração; `versao` é a trava otimista (PD-37).
export const sessionEditSchema = z
  .object({
    bands: bandsSchema,
    slots: sessionConfigFields.slots,
    professional: sessionConfigFields.professional,
    rooms: sessionConfigFields.rooms,
    channelSlots: channelSlotsEdit,
  })
  .partial()
  .extend({ version: z.number().int().min(0) });

// RN-PUB-03.
export const visibilityInputSchema = z.object({
  visibility: sessionConfigFields.visibility,
  waivesPreRegistration: z.boolean().optional(),
  version: z.number().int().min(0),
});

export const sessionSchema = z.object({
  id: z.uuid(),
  queueId: z.uuid(),
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  breaks: z.array(sessionBreakSchema),
  /** RV-HF1: as faixas do horário, como a API recebe (o mesmo que início, fim e intervalos). */
  bands: z.array(z.object({ start: z.iso.datetime(), end: z.iso.datetime() })),
  taken: z.number().int().min(0),
  state: sessionStateSchema,
  version: z.number().int().min(0),
  ...sessionConfigFields,
});

export type SessionEdit = z.infer<typeof sessionEditSchema>;
export type VisibilityInput = z.infer<typeof visibilityInputSchema>;
export type Session = z.infer<typeof sessionSchema>;
