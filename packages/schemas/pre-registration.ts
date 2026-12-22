import z from "zod";
import { cpfSchema } from "./cpf.ts";
import { signUpInputSchema } from "./queue.ts";
import { addressSchema } from "./unit.ts";

/** Dígito do Cartão SUS (CNS): a soma dos 15 dígitos com pesos de 15 a 1 é múltipla de 11. */
export function validSusCard(text: string): boolean {
  const card = text.replace(/\D/g, "");
  if (!/^[12789]\d{14}$/.test(card)) return false;
  return [...card].reduce((sum, d, i) => sum + Number(d) * (15 - i), 0) % 11 === 0;
}

/** A foto vai em base64 no JSON; 8 MB de imagem. */
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const PHOTO_MAX_BASE64 = Math.ceil(PHOTO_MAX_BYTES / 3) * 4;

// O endereço da unidade, escrito pela gestão, não tem limite; o que vem de uma conta de paciente, sim.
export const STREET_MAX = 200;
export const NEIGHBORHOOD_MAX = 100;
export const patientAddressSchema = addressSchema.extend({
  street: addressSchema.shape.street.max(STREET_MAX),
  neighborhood: addressSchema.shape.neighborhood.max(NEIGHBORHOOD_MAX),
});

/** RN-PRE-01: o que o app envia. O telefone é o da conta; o nome e o nascimento, de quem vai ser atendido. */
export const preRegistrationInputSchema = z.object({
  forWhom: signUpInputSchema.shape.forWhom,
  address: patientAddressSchema,
  susCard: z
    .string()
    .transform((t) => t.replace(/\D/g, ""))
    .refine(validSusCard, "Cartão SUS inválido. Confira os 15 números.")
    .nullable(),
  /** Documento com foto (criança sem ele: a certidão de nascimento), JPEG ou PNG em base64. */
  photo: z.string().min(1).max(PHOTO_MAX_BASE64),
});
export type PreRegistrationInput = z.infer<typeof preRegistrationInputSchema>;

export const preRegistrationStateSchema = z.enum(["sent", "validated", "refused"]);

/** O pré-cadastro como a conta que enviou o vê. */
export const myPreRegistrationSchema = z.object({
  unitId: z.uuid(),
  unit: z.string(),
  person: z.string(),
  birthDate: z.string(),
  forMe: z.boolean(),
  state: preRegistrationStateSchema,
  code: z.string(),
});
export type MyPreRegistration = z.infer<typeof myPreRegistrationSchema>;

/** O que a recepção compara com o documento. `photo` é `null` depois da conferência (a foto é apagada). */
export const preRegistrationDetailsSchema = z.object({
  code: z.string(),
  state: preRegistrationStateSchema,
  person: z.string(),
  birthDate: z.string(),
  cpf: z.string().nullable(),
  phone: z.string().nullable(),
  /** `null`: sem endereço fixo, ou a unidade não pede. */
  address: addressSchema.nullable(),
  susCard: z.string().nullable(),
  /** Feito na recepção, para quem não usou o app: nunca teve foto. */
  atDesk: z.boolean(),
  /** `data:image/...;base64,...` */
  photo: z.string().nullable(),
});
export type PreRegistrationDetails = z.infer<typeof preRegistrationDetailsSchema>;

export const preRegistrationCheckSchema = z.discriminatedUnion("result", [
  // `cpf`: visto no documento, para quem foi incluído na recepção sem ele.
  z.object({ result: z.literal("matches"), cpf: cpfSchema.nullable().optional() }),
  z.object({ result: z.literal("does_not_match"), reason: z.string().trim().min(1).max(500) }),
]);
