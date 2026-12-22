import z from "zod";
import { birthDateSchema, phoneSchema } from "./auth.ts";
import { cpfSchema } from "./cpf.ts";
import { patientAddressSchema } from "./pre-registration.ts";
import { answersSchema } from "./queue.ts";
import { addressSchema } from "./unit.ts";

/** Quem a recepção inclui (AD-112). Sem documento não há CPF: um CPF só dito cairia no cadastro de outra pessoa. */
export const deskPersonSchema = z
  .object({
    name: z.string().trim().min(3, "Escreva o nome completo.").max(200),
    birthDate: birthDateSchema,
    cpf: cpfSchema.nullable(),
    phone: phoneSchema.nullable(),
    hasDocument: z.boolean(),
    address: patientAddressSchema.nullable(),
    noFixedAddress: z.boolean(),
  })
  .refine((p) => p.hasDocument || p.cpf === null, { path: ["cpf"], message: "Sem documento, deixe o CPF em branco." });

export const deskInputSchema = z
  .object({
    person: deskPersonSchema,
    to: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("today"), sessionId: z.uuid() }),
      z.object({ kind: z.literal("waitlist"), queueId: z.uuid() }),
    ]),
    answers: answersSchema,
  })
  .refine((d) => d.to.kind === "today" || d.person.phone !== null, {
    path: ["person", "phone"],
    message: "Escreva um telefone para avisar da vaga. Pode ser de recado.",
  });
export type DeskInput = z.infer<typeof deskInputSchema>;

/** Para onde dá para incluir agora. `asksAddress`: a unidade pede pré-cadastro e a sessão não o dispensa. */
export const deskOptionsSchema = z.object({
  sessions: z.array(
    z.object({
      id: z.uuid(),
      queue: z.string(),
      start: z.iso.datetime(),
      state: z.enum(["planned", "open"]),
      /** `null`: sem limite. */
      remainingSlots: z.number().int().min(0).nullable(),
      asksAddress: z.boolean(),
    }),
  ),
  queues: z.array(z.object({ id: z.uuid(), name: z.string() })),
  asksAddress: z.boolean(),
});
export type DeskOptions = z.infer<typeof deskOptionsSchema>;

export const deskLookupSchema = z.object({ cpf: cpfSchema });
/** O cadastro que já existe com esse CPF, para não digitar de novo; o endereço é o desta unidade. */
export const deskKnownPersonSchema = z.object({
  person: z
    .object({
      name: z.string(),
      birthDate: z.string(),
      phone: z.string().nullable(),
      address: addressSchema.nullable(),
    })
    .nullable(),
});
export type DeskKnownPerson = z.infer<typeof deskKnownPersonSchema>;

export const deskResultSchema = z.object({
  entryId: z.uuid(),
  person: z.string(),
  queue: z.string(),
  /** `null` na lista de espera. */
  ticket: z.string().nullable(),
  /** RN-PRE-02: com ele a recepção acha o cadastro para conferir depois. */
  code: z.string(),
  hasDocument: z.boolean(),
  /** RN-RISCO-06: mostrar CVV e SAMU. */
  support: z.boolean(),
});
export type DeskResult = z.infer<typeof deskResultSchema>;
