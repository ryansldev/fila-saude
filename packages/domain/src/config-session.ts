// Configuração de uma sessão (RN-ENC-05, RN-PUB-03, AD-016, AD-038, INV-02).

import type { Channel } from "./queue-setup.ts";
import type { QueueMode } from "./queues.ts";
import { failure, ok, type Result } from "./result.ts";

export type Visibility = "public" | "private";

export type SessionConfig = {
  slots: number | null;
  visibility: Visibility;
  waivesPreRegistration: boolean;
  professional: string | null;
  /** AD-085: cada sala com a fila do caminho que chama nesta sessão. */
  rooms: { roomId: string; queueId: string }[];
  /** AD-085: as vagas de cada canal; vazio, só o total. */
  channelSlots: Partial<Record<Channel, number>>;
};

export type SessionValidation =
  | { ok: true }
  | { ok: false; error: "regulated_queue" | "invalid_input"; fields?: Record<string, string> };

/**
 * Valida a configuração da sessão da fila de entrada. Erros de campo vêm juntos (`invalid_input`); com os campos
 * válidos, a fila regulada só aceita privada.
 */
export function validateSession(
  setup: {
    mode: QueueMode;
    /** As salas da unidade (sem as arquivadas). */
    unitRooms: string[];
    /** O caminho (AD-085): cada fila dele precisa de uma sala na sessão, senão ninguém é chamado nela. */
    path: { id: string; label: string }[];
    /** Os canais da fila de entrada. */
    channels: Channel[];
    /** As salas que já chamam noutra sessão no mesmo horário. */
    busyRooms?: string[];
  },
  c: SessionConfig,
): SessionValidation {
  const fields: Record<string, string> = {};
  if (c.slots !== null && !(Number.isInteger(c.slots) && c.slots >= 1)) {
    fields.slots = "vagas deve ser um inteiro maior ou igual a 1, ou vazio";
  }
  if (c.waivesPreRegistration && c.visibility !== "public") {
    fields.waivesPreRegistration = "a dispensa de pré-cadastro só vale em sessão pública";
  }
  const ids = c.rooms.map((r) => r.roomId);
  const covered = new Set(c.rooms.map((r) => r.queueId));
  const missing = setup.path.find((q) => !covered.has(q.id));
  if (ids.some((id) => !setup.unitRooms.includes(id))) fields.rooms = "escolha salas desta unidade";
  else if (new Set(ids).size !== ids.length) fields.rooms = "uma sala chama de uma fila só por vez";
  else if (c.rooms.some((r) => !setup.path.some((q) => q.id === r.queueId)))
    fields.rooms = "a sala só chama de uma fila deste caminho";
  else if (missing) fields.rooms = `inclua uma sala de ${missing.label}`;
  else if (ids.some((id) => setup.busyRooms?.includes(id)))
    fields.rooms = "a sala já chama noutra sessão nesse horário";
  const bySlot = Object.entries(c.channelSlots) as [Channel, number][];
  if (bySlot.some(([ch]) => !setup.channels.includes(ch))) fields.channelSlots = "esta fila não entra por esse caminho";
  else if (bySlot.length > 0 && c.slots === null)
    fields.channelSlots = "sem limite de vagas, não há o que dividir entre os caminhos";
  else if (bySlot.length > 0 && c.slots !== null) {
    const sum = bySlot.reduce((n, [, v]) => n + v, 0);
    if (sum !== c.slots) fields.channelSlots = `as vagas dos canais somam ${sum}, e o total é ${c.slots}`;
  }
  if (Object.keys(fields).length > 0) return { ok: false, error: "invalid_input", fields };
  if (setup.mode === "regulated" && c.visibility === "public") return { ok: false, error: "regulated_queue" };
  return { ok: true };
}

/** RN-PUB-03: privada perde a dispensa; pública não é permitida em serviço regulado. */
export function changeVisibility(c: SessionConfig, to: Visibility, mode: QueueMode): Result<SessionConfig> {
  if (to === "public" && mode === "regulated") return failure("regulated_queue");
  if (to === "private") return ok({ ...c, visibility: to, waivesPreRegistration: false });
  return ok({ ...c, visibility: to });
}
