// AD-086: só quem está na sala opera a sala; outra pessoa só assume a sala livre e parada.

/** A sala parada há este tanto (sem ação de gente: chamar, finalizar, pausar…) pode ser assumida. */
export const TAKE_OVER_IDLE_MIN = 30;
/** Quantas salas uma pessoa assume por hora (a conta roubada só pega poucas salas abandonadas). */
export const TAKE_OVERS_PER_HOUR = 3;

const MIN = 60_000;

export type Occupant = { userId: string; since: number; lastActionAt: number };

export type OccupancyInput = {
  occupant: Occupant | null;
  me: string;
  /** Desde quando há alguém chamado ou na sala nesta estação; `null` sem ninguém. */
  calledSince: number | null;
  paused: boolean;
  pausedUntil: number | null;
  /** Quantas salas `me` assumiu na última hora. */
  takeOversLastHour: number;
  now: number;
};

export type Occupancy =
  | { kind: "free" }
  | { kind: "mine" }
  | { kind: "serving"; sinceMin: number }
  | { kind: "paused"; until: number | null }
  | { kind: "in_use"; idleMin: number }
  | { kind: "idle"; idleMin: number; canTakeOver: boolean };

/** Como a sala está para quem quer entrar nela. */
export function occupancyOf(x: OccupancyInput): Occupancy {
  if (!x.occupant) return { kind: "free" };
  if (x.occupant.userId === x.me) return { kind: "mine" };
  if (x.calledSince !== null) return { kind: "serving", sinceMin: Math.floor((x.now - x.calledSince) / MIN) };
  if (x.paused) return { kind: "paused", until: x.pausedUntil };
  const idleMin = Math.floor((x.now - x.occupant.lastActionAt) / MIN);
  if (idleMin < TAKE_OVER_IDLE_MIN) return { kind: "in_use", idleMin };
  return { kind: "idle", idleMin, canTakeOver: x.takeOversLastHour < TAKE_OVERS_PER_HOUR };
}

/** `room_occupied` vem com o porquê (`reason`): alguém chamado, em pausa, com ação há pouco, ou parada (`idle`: falta confirmar). */
export type EnterRefusal =
  | { error: "room_occupied"; reason: "serving" | "paused" | "in_use" | "idle" }
  | { error: "take_over_limit" };

/** Entrar na sala: a livre ocupa, a minha segue, a parada só com `takeOver` (a confirmação da tela). */
export function enterRoom(
  x: OccupancyInput,
  takeOver: boolean,
): { ok: true; state: "entered" | "stayed" | "took_over" } | ({ ok: false } & EnterRefusal) {
  const o = occupancyOf(x);
  switch (o.kind) {
    case "free":
      return { ok: true, state: "entered" };
    case "mine":
      return { ok: true, state: "stayed" };
    case "serving":
    case "paused":
    case "in_use":
      return { ok: false, error: "room_occupied", reason: o.kind };
    case "idle":
      // Já dá para assumir, mas só com a confirmação da tela ("assumir mesmo assim").
      if (!takeOver) return { ok: false, error: "room_occupied", reason: "idle" };
      return o.canTakeOver ? { ok: true, state: "took_over" } : { ok: false, error: "take_over_limit" };
  }
}
