import { GROUP_LABEL, type Group, TARGET_TIME_MIN } from "@fila-saude/domain";
import type { ApiRiskLevel } from "@fila-saude/schemas/queue";

export type TriageColor = {
  level: ApiRiskLevel;
  color: "red" | "orange" | "yellow" | "green" | "blue";
  label: string;
  /** Nome da categoria no Manchester. */
  description: string;
  /** Tempo-alvo para o primeiro atendimento médico, no Manchester padrão. */
  targetTime: string;
  /** A bolinha da cor (os tokens de risco do kit). */
  dot: string;
};

/**
 * O tempo-alvo do Manchester vem do domínio (o mesmo que a API usa na pílula "o mais antigo"), escrito como o GBCR
 * publica ("Cinco cores, cinco tempos-alvo de segurança", gbcr.org.br).
 */
const targetTime = (level: ApiRiskLevel) =>
  TARGET_TIME_MIN[level] === 0 ? "atendimento imediato" : `até ${TARGET_TIME_MIN[level]} minutos`;

/**
 * AD-058: as cinco cores do Sistema Manchester de Classificação de Risco, da mais grave para a
 * mais leve. Vermelho põe a pessoa em 1º lugar no atendimento; encaminhar à emergência é uma ação à parte (AD-059).
 */
export const TRIAGE_COLORS: TriageColor[] = (
  [
    {
      level: "emergency",
      color: "red",
      label: "Vermelho",
      description: "Emergência",
      dot: "bg-risk-red",
    },
    {
      level: "very_urgent",
      color: "orange",
      label: "Laranja",
      description: "Muito urgente",
      dot: "bg-risk-orange",
    },
    {
      level: "urgent",
      color: "yellow",
      label: "Amarelo",
      description: "Urgente",
      dot: "bg-risk-yellow",
    },
    {
      level: "attention",
      color: "green",
      label: "Verde",
      description: "Pouco urgente",
      dot: "bg-risk-green",
    },
    {
      level: "routine",
      color: "blue",
      label: "Azul",
      description: "Não urgente",
      dot: "bg-risk-blue",
    },
  ] satisfies Omit<TriageColor, "targetTime">[]
).map((c) => ({ ...c, targetTime: targetTime(c.level) }));

export const levelColor = (level: ApiRiskLevel): TriageColor =>
  TRIAGE_COLORS.find((c) => c.level === level) ?? (TRIAGE_COLORS[4] as TriageColor);

/** H3: com alguém chamado na triagem, fechar o chamado pede a cor (a API recusa sem ela). */
export const needsClassify = (stage: "triage" | "care", hasCalled: boolean, chosen: ApiRiskLevel | null): boolean =>
  stage === "triage" && hasCalled && chosen === null;

export const priorityText = (groups: string[]): string =>
  groups.length > 0 ? groups.map((g) => GROUP_LABEL[g as Group] ?? g).join(", ") : "Nenhuma";

/** AD-059: vermelho vai ao 1º lugar do atendimento; encaminhar à emergência é uma ação à parte. */
export const canRefer = (color: ApiRiskLevel | null): boolean => color === "emergency";
