import type { FastifyReply } from "fastify";

/**
 * Tempo real (WS2): o cabeçalho em que cada tela ao vivo diz de que assuntos ela é: as unidades (`u:<id>`) e, no
 * "meus" do app, a conta (`p:<id>`). O aviso de mudança vem com o assunto, e o canal só remonta as telas dele (uma
 * chamada na UBS Centro não remonta as telas da UBS Bairro).
 */
export const LIVE_TOPICS_HEADER = "x-live-topics";

export const unitTopic = (unitId: string) => `u:${unitId}`;
export const patientTopic = (patientId: string) => `p:${patientId}`;

export function liveTopics(reply: FastifyReply, topics: Iterable<string>): void {
  reply.header(LIVE_TOPICS_HEADER, [...new Set(topics)].join(","));
}

/** Os assuntos que a tela disse; `null` se ela não disse (recebe o aviso de qualquer assunto). */
export function topicsOf(header: string | string[] | number | undefined): string[] | null {
  if (typeof header !== "string") return null;
  return header === "" ? [] : header.split(",");
}
