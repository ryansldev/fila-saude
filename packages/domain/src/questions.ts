import type { Alarm, Answers, Condition, DeclaredGroup, Reason, Severity } from "./kinds.ts";
import { toggleOption } from "./questionnaire.ts";

// Questionário v1 (specs/lista-espera): as perguntas do app e as que a recepção faz no balcão são as mesmas.

export type Screen = "alarms" | "reason" | "severity" | "conditions" | "groups";
export type PartialAnswers = Omit<Answers, "reason"> & { reason: Answers["reason"] | null };

export const EMPTY_ANSWERS: PartialAnswers = {
  alarms: [],
  reason: null,
  severity: null,
  conditions: [],
  groups: [],
};

export const NONE = "nenhum";

/**
 * Marca ou desmarca numa pergunta de várias respostas. `NONE` ("nenhum destes", "nenhuma") é exclusivo
 * e não entra nas respostas: vira `none`, que conta como pergunta respondida.
 */
export function markMultiple(answers: string[], none: boolean, option: string): { answers: string[]; none: boolean } {
  const fresh = toggleOption(none ? [NONE] : answers, option, NONE);
  return { answers: fresh.filter((x) => x !== NONE), none: fresh.includes(NONE) };
}

type Options = readonly (readonly [string, string])[];
/** Cada opção leva o valor que a API guarda; um valor fora do tipo não compila. */
const options = <T extends string>(o: readonly (readonly [T, string])[]): Options => o;

export const QUESTIONS: Record<Screen, { multiple: boolean; options: Options; none?: string }> = {
  alarms: {
    multiple: true,
    none: "nenhum destes",
    options: options<Alarm>([
      ["shortness_of_breath", "falta de ar forte ou dificuldade para respirar"],
      ["chest_pain", "dor ou aperto forte no peito"],
      ["fainting", "desmaio, confusão ou sonolência estranha"],
      ["one_sided_weakness", "fraqueza, formigamento ou boca torta de repente"],
      ["bleeding", "sangramento que não para"],
      ["seizure", "convulsão"],
      ["self_harm", "pensamentos de tirar a própria vida ou de se machucar"],
    ]),
  },
  reason: {
    multiple: false,
    options: options<Reason>([
      ["new", "problema novo ou que piorou"],
      ["follow_up", "acompanhamento de doença que já tenho"],
      ["exam", "exame, check-up ou rotina"],
      ["prescription", "renovar receita"],
    ]),
  },
  severity: {
    multiple: false,
    options: options<Severity>([
      ["mild", "leve, faço as coisas normalmente"],
      ["moderate", "moderado, atrapalha o dia"],
      ["severe", "forte, não consigo fazer quase nada"],
    ]),
  },
  conditions: {
    multiple: true,
    none: "nenhuma",
    options: options<Condition>([
      ["diabetes", "diabetes"],
      ["high_blood_pressure", "pressão alta"],
      ["heart", "doença do coração"],
      ["respiratory", "asma, bronquite ou DPOC"],
      ["cancer", "câncer em tratamento"],
      ["low_immunity", "imunidade baixa (transplante, HIV, uso de corticoide)"],
    ]),
  },
  groups: {
    multiple: true,
    none: "nenhuma",
    options: options<DeclaredGroup>([
      ["pregnant", "gestante"],
      ["breastfeeding", "lactante"],
      ["infant_in_arms", "com criança de colo"],
      ["disability", "pessoa com deficiência"],
      ["autism", "TEA"],
      ["reduced_mobility", "mobilidade reduzida"],
      ["blood_donor", "doador de sangue"],
      ["obesity", "obesidade"],
    ]),
  },
};

/** A gravidade só é perguntada para problema novo (Tela 3). */
export function screensOf(r: PartialAnswers): Screen[] {
  return r.reason === "new"
    ? ["alarms", "reason", "severity", "conditions", "groups"]
    : ["alarms", "reason", "conditions", "groups"];
}

export const complete = (r: PartialAnswers): r is Answers =>
  r.reason !== null && (r.reason !== "new" || r.severity !== null);
