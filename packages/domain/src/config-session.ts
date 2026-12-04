// Configuração de uma sessão (RN-ENC-05, RN-PUB-03, AD-016, AD-038, INV-02).

import type { QueueMode } from "./queues.ts";
import { failure, ok, type Result } from "./result.ts";

export type Visibility = "public" | "private";

export type SessionConfig = {
  slots: number | null;
  visibility: Visibility;
  waivesPreRegistration: boolean;
  professional: string | null;
  rooms: string[];
};

export type SessionValidation =
  | { ok: true }
  | { ok: false; error: "regulated_queue" | "invalid_input"; fields?: Record<string, string> };

/**
 * Valida a configuração da sessão para o serviço. Erros de campo vêm juntos
 * (`invalid_input`); com os campos válidos, serviço regulado só aceita privada.
 */
export function validateSession(
  setup: {
    mode: QueueMode;
    queueRooms: string[];
    /** O caminho (AD-085): cada fila dele precisa de uma estação na sessão, senão ninguém é chamado nela. */
    queues?: { path: { id: string; label: string }[]; roomQueue: Record<string, string> };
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
  const outside = c.rooms.filter((e) => !setup.queueRooms.includes(e));
  if (outside.length > 0) {
    fields.rooms = "a sessão só pode usar estações que atendem o serviço";
  } else if (new Set(c.rooms).size !== c.rooms.length) {
    fields.rooms = "estação repetida";
  } else if (setup.queues) {
    const { path, roomQueue } = setup.queues;
    const covered = new Set(c.rooms.map((e) => roomQueue[e]));
    const missing = path.find((q) => !covered.has(q.id));
    if (missing) fields.rooms = `inclua uma estação de ${missing.label}`;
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
