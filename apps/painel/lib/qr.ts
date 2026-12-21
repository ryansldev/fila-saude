import { instantToLocal } from "@fila-saude/domain";

/** O que o Dr. Lino diz na tela do paciente quando não há sessão aberta (em minúsculas, como no app). */
export function speechWithoutSession(nextOpening: string | null, timeZone: string): string {
  if (!nextOpening) return "hoje não tem atendimento por aqui.";
  return `a fila abre às ${instantToLocal(Date.parse(nextOpening), timeZone).slice(11, 16)}.`;
}

/**
 * RN-PRES-01: mostra o QR quando a API mandou um código e a última consulta deu certo. A API só manda
 * código com sessão aberta e a tela consulta de novo a cada 5 s; comparar a validade com o relógio do
 * computador esconderia o QR num balcão com o relógio adiantado.
 */
export const qrVisible = (
  detail: { content: string | null; expiresAt?: string | null } | null,
  error: string | null,
): boolean => Boolean(detail?.content) && !error;

/**
 * Quanto falta para o QR trocar (1 = cheio, 0 = vazio), pelo relógio do servidor: o que faltava quando a
 * resposta chegou, menos o tempo que passou desde então no computador (que pode estar adiantado).
 */
export function qrRemaining(
  expiresAt: string | null,
  serverNow: number,
  receivedAt: number,
  now: number,
  intervalSeconds: number,
): number {
  if (!expiresAt) return 1;
  const left = Date.parse(expiresAt) - serverNow - (now - receivedAt);
  return Math.max(0, Math.min(1, left / (intervalSeconds * 1000)));
}
