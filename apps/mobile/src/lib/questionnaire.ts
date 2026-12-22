import { alarmOutcome, type PartialAnswers, type Screen } from "@fila-saude/domain";

export {
  complete,
  EMPTY_ANSWERS,
  markMultiple,
  NONE,
  type PartialAnswers as AppAnswers,
  QUESTIONS,
  type Screen,
  screensOf,
} from "@fila-saude/domain";

/**
 * Na 1ª pergunta (2026-11-17): as respostas mudam a ordem da fila, então quem inventa sintoma passa na
 * frente de quem precisa. Texto provisório até a revisão jurídica (D5).
 */
export const TRUTH_WARNING = {
  title: "responda com a verdade",
  text: "suas respostas mudam a ordem da fila. informar um sintoma que não tem para passar na frente pode ser crime de falsidade ideológica (art. 299 do código penal).",
};

const SPEECHES: Record<Screen, { me: string; other: (name: string) => string }> = {
  alarms: {
    me: "antes de tudo: você está com algum destes agora?",
    other: (n) => `antes de tudo: ${n} está com algum destes agora?`,
  },
  reason: { me: "e por que você quer o atendimento?", other: (n) => `e por que ${n} precisa do atendimento?` },
  severity: { me: "entendi. e como está esse problema?", other: () => "entendi. e como está esse problema?" },
  conditions: { me: "você tem alguma destas condições?", other: (n) => `${n} tem alguma destas condições?` },
  groups: {
    me: "por último: alguma destas se aplica a você?",
    other: (n) => `por último: alguma destas se aplica a ${n}?`,
  },
};

/** A fala do Dr. Lino em cada pergunta (2026-11-16): "você" para mim; para outra pessoa, o primeiro nome dela. */
export const questionSpeech = (screen: Screen, forWhom: "me" | "other" | null, name: string): string =>
  forWhom === "other" ? SPEECHES[screen].other(name || "a pessoa") : SPEECHES[screen].me;

/**
 * RN-RISCO-02 / RN-RISCO-06: emergência não entra na lista (orienta 192); autolesão mostra CVV e SAMU
 * e deixa seguir. O nível de verdade é calculado de novo na API.
 */
export const questionnaireOutcome = (r: PartialAnswers): "emergency" | "support" | "continues" =>
  alarmOutcome(r.alarms) ?? "continues";
