import { instantToLocal } from "@fila-saude/domain";
import type { QueueWaitlist, StationRoom, TodayList } from "@fila-saude/schemas/queue";

// Os blocos em volta da fila em Atendimentos do dia: os números do dia, as salas agora, as sessões e a lista de espera.

type Session = TodayList["sessions"][number];

const hour = (iso: string, timeZone: string) => instantToLocal(Date.parse(iso), timeZone).slice(11, 16);

/** Os números do topo: a soma das sessões de hoje (as canceladas não contam). */
export function dayNumbers(sessions: Session[]) {
  const live = sessions.filter((s) => s.state !== "cancelled");
  const sum = (f: (s: Session) => number) => live.reduce((n, s) => n + f(s), 0);
  return {
    taken: sum((s) => s.taken),
    inUnit: sum((s) => s.counts.inUnit),
    onTheWay: sum((s) => s.counts.onTheWay),
    attended: sum((s) => s.counts.attended),
  };
}

export type Tone = "success" | "warning" | "neutral";

/** Uma sala agora: o que ela faz (fila até que horas) e o estado, sem o nome do paciente. */
export function roomNow(r: StationRoom, timeZone: string): { queue: string; state: string; tone: Tone } {
  const queue = r.now ? `${r.now.queue} até ${hour(r.now.until, timeZone)}` : "Sem fila agora";
  const o = r.occupancy;
  switch (o.kind) {
    case "serving":
      return { queue, state: `Atendendo ${o.ticket}`, tone: "success" };
    case "paused":
      return { queue, state: o.until ? `Em pausa até ${hour(o.until, timeZone)}` : "Em pausa", tone: "warning" };
    case "idle":
      return { queue, state: `Parada há ${o.idleMin} min`, tone: "warning" };
    case "in_use":
    case "mine":
      return { queue, state: "Aberta", tone: "success" };
    case "free":
      return { queue, state: "Fechada", tone: "neutral" };
  }
}

/** As salas em uso, uma por linha, e as fechadas só pelo nome (numa unidade parada, a lista não vira um muro). */
export function splitRooms(rooms: StationRoom[]): { active: StationRoom[]; closed: string[] } {
  const sorted = [...rooms].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return {
    active: sorted.filter((r) => r.occupancy.kind !== "free"),
    closed: sorted.filter((r) => r.occupancy.kind === "free").map((r) => r.name),
  };
}

/** As sessões de hoje na ordem do horário, com o intervalo e a ocupação escritos. */
export function sessionsOfDay(sessions: Session[], timeZone: string) {
  return [...sessions]
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .map((s) => ({
      id: s.id,
      queue: s.queue,
      professional: s.professional,
      state: s.state,
      when: `${hour(s.start, timeZone)}–${hour(s.end, timeZone)}`,
      taken: s.slots === null ? `${s.taken} inscritos` : `${s.taken} de ${s.slots}`,
    }));
}

/** A lista de espera: só as filas com alguém esperando; as com alerta primeiro, depois as mais cheias. */
export function waitingQueues(list: QueueWaitlist[]) {
  return list
    .filter((q) => q.waiting > 0)
    .sort((a, b) => b.alerts - a.alerts || b.waiting - a.waiting)
    .map((q) => ({ id: q.queue.id, name: q.queue.name, waiting: q.waiting, alerts: q.alerts }));
}
