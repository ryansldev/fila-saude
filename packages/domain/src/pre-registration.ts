import type { EffectiveConfig } from "./configuration.ts";

export type PreRegistrationState = "sent" | "validated" | "refused";
type Rules = Pick<EffectiveConfig, "requiresPreRegistration" | "onlyLinked">;

/** RN-LE-01: o que falta para entrar pelo app; a sessão pública que dispensa (RN-PUB-04) não pede nada. */
export function preRegistrationNeed(
  rules: Rules,
  waived: boolean,
  state: PreRegistrationState | null,
): "linked_only" | "pre_registration_required" | null {
  if (waived || state === "validated") return null;
  if (rules.onlyLinked) return "linked_only";
  return rules.requiresPreRegistration && state !== "sent" ? "pre_registration_required" : null;
}

/** RN-FILA-05: até a recepção validar, o QR é recusado. */
export const preRegistrationPending = (rules: Rules, waived: boolean, state: PreRegistrationState | null): boolean =>
  !waived && (rules.requiresPreRegistration || rules.onlyLinked) && state !== "validated";

// Sem 0/O, 1/I/L: o ID é lido em voz alta e digitado na recepção.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** RN-PRE-02: o ID de atendimento. */
export const newPreRegistrationCode = (): string =>
  [...crypto.getRandomValues(new Uint8Array(6))].map((b) => ALPHABET[b % ALPHABET.length]).join("");

/** O ID como foi digitado ou lido; `null` se não pode ser um. */
export function normalizePreRegistrationCode(text: string): string | null {
  const code = text.replace(/[\s-]/g, "").toUpperCase();
  return code.length === 6 && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}
