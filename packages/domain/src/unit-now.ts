import type { SessionDay } from "./queue.ts";

/** IND-06: o que acontece agora na unidade, das sessões de hoje (minutos inteiros). */
export type UnitNow = {
  /** Presentes na fila de uma sessão aberta. */
  waiting: number;
  oldestMin: number | null;
  averageMin: number | null;
  /** Salas abertas que não estão em pausa, de `roomsOpen` abertas nas sessões abertas. */
  roomsCalling: number;
  roomsOpen: number;
  /** Chamadas de hoje (rechamadas não contam de novo). */
  calledToday: number;
};

const minutes = (ms: number) => Math.round(ms / 60_000);

export function unitNow(days: SessionDay[], now: number): UnitNow {
  const since: number[] = [];
  const open = new Set<string>();
  const calling = new Set<string>();
  let calledToday = 0;
  for (const day of days) {
    calledToday += day.calls.length;
    if (day.state !== "open") continue;
    for (const x of day.items) if (x.state === "present" && x.presentSince != null) since.push(x.presentSince);
    for (const r of day.rooms) {
      if (!r.open) continue;
      open.add(r.id);
      if (r.pause?.state !== "paused") calling.add(r.id);
    }
  }
  // A mesma sala aberta em duas sessões conta uma vez.
  const roomsOpen = open.size;
  const roomsCalling = calling.size;
  const waits = since.map((t) => now - t);
  return {
    waiting: since.length,
    oldestMin: waits.length === 0 ? null : minutes(Math.max(...waits)),
    averageMin: waits.length === 0 ? null : minutes(waits.reduce((a, b) => a + b, 0) / waits.length),
    roomsCalling,
    roomsOpen,
    calledToday,
  };
}
