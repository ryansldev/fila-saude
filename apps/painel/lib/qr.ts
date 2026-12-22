import { instantToLocal } from "@fila-saude/domain";

/** O código na tela: buscando, no ar, sem sessão aberta ou sem resposta da API. */
export type QrState = "loading" | "open" | "none" | "failed";

/**
 * RN-PRES-01: mostra o QR quando a API mandou um código e a última consulta deu certo. A API só manda
 * código com sessão aberta e a tela consulta de novo a cada 5 s; comparar a validade com o relógio do
 * computador esconderia o QR num balcão com o relógio adiantado.
 */
export function qrState(detail: { content: string | null } | null, error: string | null): QrState {
  if (error) return "failed";
  if (!detail) return "loading";
  return detail.content ? "open" : "none";
}

const at = (instant: string, timeZone: string) => instantToLocal(Date.parse(instant), timeZone).slice(11, 16);

/**
 * O que o Dr. Lino diz ao paciente (em minúsculas, como no app). `nextOpening`: `null` se nada mais abre hoje;
 * `undefined` se ainda não se sabe, e aí ele não afirma nada.
 */
export function patientSpeech(state: QrState, nextOpening: string | null | undefined, timeZone: string): string {
  if (state === "open") return "chegou? que bom! leia o código com a câmera do celular.";
  // A fila pode estar aberta: sem resposta, nunca dizer que não tem atendimento.
  if (state === "failed") return "o código já volta. se tiver pressa, fale com a recepção.";
  if (nextOpening === undefined) return "o código aparece quando a fila abrir.";
  return nextOpening ? `a fila abre às ${at(nextOpening, timeZone)}.` : "hoje não tem atendimento por aqui.";
}

const AND = new Intl.ListFormat("pt-BR");

/** A situação do código para a equipe: a pílula e uma linha. `null` enquanto busca. */
export function qrStatus(
  state: QrState,
  queues: string[],
  nextOpening: string | null | undefined,
  timeZone: string,
): { tone: "success" | "neutral" | "danger"; label: string; text: string } | null {
  if (state === "loading") return null;
  if (state === "open") return { tone: "success", label: "No ar", text: `Vale para ${AND.format(queues)}` };
  if (state === "failed")
    return { tone: "danger", label: "Fora do ar", text: "Não deu para buscar o código. A tela tenta de novo sozinha." };
  const text = nextOpening
    ? `Aparece sozinho quando a sessão abrir, às ${at(nextOpening, timeZone)}`
    : nextOpening === null
      ? "Nenhuma sessão para abrir hoje"
      : "Aparece sozinho quando uma sessão abrir";
  return { tone: "neutral", label: "Sem código", text };
}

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
