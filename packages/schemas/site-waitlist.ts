import { z } from "zod";

// Lista de espera do site (`siteWaitlist`, não a `waitlist` dos pacientes): só quem decide pela saúde do município (secretaria, coordenação, direção de unidade).

/** Os cargos, na ordem do formulário. */
export const SITE_WAITLIST_ROLES = [
  { value: "health_secretary", label: "secretário(a) de saúde" },
  { value: "primary_care_coordination", label: "coordenação da atenção básica" },
  { value: "unit_management", label: "direção ou coordenação de unidade" },
  { value: "other_management", label: "outro cargo na gestão" },
] as const;

export type SiteWaitlistRole = (typeof SITE_WAITLIST_ROLES)[number]["value"];

const MESSAGES = {
  name: "Escreva o seu nome.",
  role: "Escolha o seu cargo.",
  city: "Escreva o município e a UF, por exemplo Areial, PB.",
  email: "Escreva um e-mail válido, por exemplo ana@prefeitura.gov.br.",
  phone: "Escreva o WhatsApp com DDD, por exemplo (83) 99999-0000.",
} as const;

export type SiteWaitlistField = keyof typeof MESSAGES;

const text = (max: number, message: string) => z.string({ error: message }).trim().min(1, message).max(max, message);

export const siteWaitlistSignupSchema = z.object({
  name: text(120, MESSAGES.name),
  role: z.enum(SITE_WAITLIST_ROLES.map((r) => r.value) as [SiteWaitlistRole, ...SiteWaitlistRole[]], {
    error: MESSAGES.role,
  }),
  city: text(120, MESSAGES.city),
  email: z
    .string({ error: MESSAGES.email })
    .trim()
    .toLowerCase()
    .max(254, MESSAGES.email)
    .pipe(z.email(MESSAGES.email)),
  // Vazio é o mesmo que sem WhatsApp (o campo é opcional no formulário).
  phone: z
    .string()
    .trim()
    .max(30, MESSAGES.phone)
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export type SiteWaitlistSignup = z.infer<typeof siteWaitlistSignupSchema>;

/** A mensagem de cada campo com erro, para mostrar embaixo dele; vazio quando a inscrição é válida. */
export function siteWaitlistErrors(input: unknown): Partial<Record<SiteWaitlistField, string>> {
  const result = siteWaitlistSignupSchema.safeParse(input);
  if (result.success) return {};
  const errors: Partial<Record<SiteWaitlistField, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as SiteWaitlistField | undefined;
    if (field && !errors[field]) errors[field] = MESSAGES[field];
  }
  return errors;
}
