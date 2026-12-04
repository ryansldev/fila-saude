import type { PathQueue } from "@fila-saude/domain";

/**
 * Ponte até as filas configuráveis (AD-085, fatia 2 do plano das salas): o banco ainda guarda o serviço "com
 * triagem" e a estação de triagem ou de atendimento. O caminho da sessão é a fila "triage" (que classifica e manda
 * para "care") e a fila "care"; a estação chama a fila da sua etapa. As respostas da API seguem dizendo a etapa.
 */
export type BridgeQueue = "triage" | "care";

/** O nome da fila nas mensagens ("inclua uma estação de triagem"). */
export const QUEUE_LABEL: Record<BridgeQueue, string> = { triage: "triagem", care: "atendimento" };

/** A fila classifica o risco (só o enfermeiro a opera, RN-PERF-05). */
export const classifiesRisk = (queue: BridgeQueue): boolean => queue === "triage";

/** A etapa que as respostas da API mostram para a fila do item. */
export const stageOf = (queueId: string): BridgeQueue => (queueId === "triage" ? "triage" : "care");

export function pathOf(srv: {
  requiresTriage: boolean;
  averageTriageTimeMin: number | null;
  averageCareTimeMin: number;
}): PathQueue[] {
  const care: PathQueue = { id: "care", classifiesRisk: false, next: null, initialTimeMin: srv.averageCareTimeMin };
  if (!srv.requiresTriage) return [care];
  const triage: PathQueue = { id: "triage", classifiesRisk: true, next: "care" };
  return [srv.averageTriageTimeMin === null ? triage : { ...triage, initialTimeMin: srv.averageTriageTimeMin }, care];
}
