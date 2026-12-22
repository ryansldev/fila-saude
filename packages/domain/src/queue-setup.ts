// A fila que a unidade configura (AD-085): por onde se entra, se classifica, quem atende e para onde manda.

import type { PathQueue } from "./queue.ts";
import type { QueueMode } from "./queues.ts";
import type { Occupation } from "./staff.ts";

/** Por onde a pessoa chega à fila: app livre, app com requisição, balcão, regulação ou encaminhada por outra fila. */
export type Channel = "app" | "app_referral" | "desk" | "regulation" | "forward";

/** Até quando o canal guarda as vagas dele (depois, a sobra vai para os outros): a abertura, 24 h ou 3 dias antes. */
export type ReleaseBefore = "opening" | "24h" | "3d";

export type QueueSetup = {
  id: string;
  name: string;
  /** Letra da senha (única na unidade); a fila interna não tem: a senha é de quem encaminhou. */
  prefix: string | null;
  channels: { channel: Channel; releaseBefore: ReleaseBefore }[];
  /** Classificação de risco: só o enfermeiro atende (RN-PERF-05). */
  classifiesRisk: boolean;
  /** As profissões que chamam nas salas desta fila. */
  occupations: Occupation[];
  /** As filas para onde a pessoa pode ir ao terminar aqui; vazio, o atendimento termina aqui. */
  destinations: string[];
  /** O destino que já vem marcado ao finalizar. */
  mostCommon: string | null;
  averageTimeMin: number;
};

/** Só encaminhada: a fila interna, que não aparece no app e só existe no caminho de outra. */
export const isInternal = (q: Pick<QueueSetup, "channels">): boolean =>
  q.channels.length > 0 && q.channels.every((c) => c.channel === "forward");

/**
 * O modo de hoje (RN-ENC-05), até os canais terem as suas vagas (fatia 8 do plano das salas): só regulação é
 * regulada; o app com requisição é por requisição; o resto é livre. É o modo do balcão e das entradas: na fila de
 * regulação e balcão a recepção inclui (livre), mas o app não inscreve nem há sessão pública (`appMode`,
 * `sessionMode`: regulada). A diferença é de propósito, até a fatia 8 dar a cada canal as suas regras.
 */
export function modeOf(channels: QueueSetup["channels"]): QueueMode {
  const kinds = new Set(channels.map((c) => c.channel));
  if (kinds.has("app_referral")) return "referral";
  if (kinds.size === 1 && kinds.has("regulation")) return "regulated";
  return "direct";
}

/**
 * Como o app vê a fila (AD-085): pelo app (com ou sem requisição) ou só pela regulação, que aparece para dizer o
 * motivo; `null` quando o app não é caminho (só balcão, ou interna).
 */
export function appMode(channels: QueueSetup["channels"]): QueueMode | null {
  const kinds = new Set(channels.map((c) => c.channel));
  if (kinds.has("app_referral")) return "referral";
  if (kinds.has("app")) return "direct";
  if (kinds.has("regulation")) return "regulated";
  return null;
}

/** O modo que decide a visibilidade da sessão: a pública é a do app, então sem o app a sessão é só privada. */
export const sessionMode = (channels: QueueSetup["channels"]): QueueMode => appMode(channels) ?? "regulated";

/** Os erros de cada campo da fila, contra as outras filas da unidade (`others`, sem ela). Vazio: tudo certo. */
export function queueProblems(q: QueueSetup, others: QueueSetup[]): Record<string, string> {
  const problems: Record<string, string> = {};
  const rest = others.filter((o) => o.id !== q.id);
  if (q.name.trim() === "") problems.name = "dê um nome à fila";
  const kinds = q.channels.map((c) => c.channel);
  if (kinds.length === 0) problems.channels = "escolha ao menos um jeito de chegar";
  else if (new Set(kinds).size !== kinds.length) problems.channels = "cada jeito de chegar aparece uma vez";
  else if (kinds.includes("app") && kinds.includes("app_referral"))
    problems.channels = "pelo app, com ou sem requisição: escolha um";
  if (isInternal(q)) {
    if (q.prefix !== null) problems.prefix = "a fila interna usa a senha de quem encaminha";
  } else if (q.prefix === null || q.prefix === "") problems.prefix = "escolha a letra da senha";
  else if (!/^[A-Z]{1,3}$/.test(q.prefix)) problems.prefix = "de 1 a 3 letras";
  else {
    const owner = rest.find((o) => o.prefix === q.prefix);
    if (owner) problems.prefix = `a letra ${q.prefix} já é de ${owner.name}`;
  }
  if (q.occupations.length === 0) problems.occupations = "escolha quem atende";
  else if (q.classifiesRisk && q.occupations.some((o) => o !== "nurse"))
    problems.occupations = "com classificação de risco, só o enfermeiro atende";
  if (q.destinations.includes(q.id)) problems.destinations = "a fila não manda para ela mesma";
  else if (q.destinations.some((d) => !rest.some((o) => o.id === d)))
    problems.destinations = "escolha filas desta unidade";
  if (q.destinations.length === 0) {
    if (q.mostCommon !== null) problems.mostCommon = "sem destino, nenhuma vem marcada";
  } else if (q.mostCommon === null || !q.destinations.includes(q.mostCommon))
    problems.mostCommon = "escolha a que já vem marcada";
  if (!(Number.isInteger(q.averageTimeMin) && q.averageTimeMin >= 1))
    problems.averageTimeMin = "o tempo médio é de ao menos 1 minuto";
  return problems;
}

/**
 * O caminho que a sessão da fila `entryId` abre (AD-085): ela e as filas internas para onde manda, seguindo os
 * destinos (sem repetir). As filas com sessão própria ficam de fora: ir para elas é transferência. A próxima de
 * cada fila é a mais comum, se estiver no caminho.
 */
export function sessionPath(entryId: string, queues: QueueSetup[]): PathQueue[] {
  const byId = new Map(queues.map((q) => [q.id, q]));
  const entry = byId.get(entryId);
  if (!entry || isInternal(entry)) throw new Error(`fila de entrada ${entryId} inválida`);
  const order: QueueSetup[] = [entry];
  for (let i = 0; i < order.length; i++) {
    for (const d of (order[i] as QueueSetup).destinations) {
      const q = byId.get(d);
      if (q && isInternal(q) && !order.includes(q)) order.push(q);
    }
  }
  const inPath = new Set(order.map((q) => q.id));
  return order.map((q) => ({
    id: q.id,
    classifiesRisk: q.classifiesRisk,
    next: q.mostCommon !== null && inPath.has(q.mostCommon) ? q.mostCommon : null,
    destinations: q.destinations.filter((d) => inPath.has(d)),
    initialTimeMin: q.averageTimeMin,
  }));
}
