import type { SessionDay } from "./queue.ts";
import { instantToLocal } from "./time.ts";

/** "Venha agora" a tempo: a pessoa chegou à fila até este tanto depois do aviso. */
export const COME_NOW_IN_TIME_MIN = 20;

/** As seções de operação dos Indicadores (IND-11 a IND-13), do mesmo período. */
export type PeriodOperations = {
  /**
   * IND-11: por hora local, na média por dia com sessão: chegadas à unidade e salas chamando (as que fizeram ao menos
   * uma chamada na hora; a mesma sala em duas sessões conta uma vez). `breakMin`: minutos de pausa planejada por dia, na
   * média (o vão entre as faixas da sessão; sessões em paralelo com a mesma pausa contam uma vez).
   */
  team: { hours: number[]; arrivals: number[]; rooms: number[]; breakMin: number };
  /**
   * IND-12: "venha agora" dados, os que chegaram a tempo e os que perderam a vez; rechamadas; pulos; minutos em modo
   * manual no período (contingência registrada e quedas que o sistema percebeu, sem repetir a mesma queda vista por
   * várias sessões da unidade).
   */
  system: {
    comeNow: number;
    comeNowInTime: number;
    turnLost: number;
    recalls: number;
    skips: number;
    manualMin: number;
  };
  /** IND-13: as vagas das sessões com limite no período (oferecidas e ocupadas). */
  slots: { offered: number; taken: number };
};

const MIN = 60_000;

/** O tempo coberto por intervalos que podem se sobrepor (cada trecho conta uma vez). */
function unionLength(xs: { start: number; end: number }[]): number {
  let total = 0;
  let until = -Infinity;
  for (const x of [...xs].sort((a, b) => a.start - b.start)) {
    const from = Math.max(x.start, until);
    if (x.end > from) total += x.end - from;
    until = Math.max(until, x.end);
  }
  return total;
}
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * `slots`: as vagas da sessão (nulo: sem limite, fica fora das vagas); `unitId`: para juntar as sessões da mesma unidade
 * no mesmo dia (salas, pausas e quedas).
 */
export function periodOperations(input: {
  from: string;
  to: string;
  timeZone: string;
  days: { date: string; day: SessionDay; slots?: number | null; taken?: number; unitId?: string }[];
}): PeriodOperations {
  const { from, to, timeZone } = input;
  const days = input.days.filter((d) => d.date >= from && d.date <= to);
  const hourOf = (t: number) => Number(instantToLocal(t, timeZone).slice(11, 13));
  const arrivals = new Map<number, number>();
  const rooms = new Map<string, Set<string>>();
  const breaks = new Map<string, { start: number; end: number }[]>();
  const manual = new Map<string, { start: number; end: number }[]>();
  const push = (m: Map<string, { start: number; end: number }[]>, k: string, xs: { start: number; end: number }[]) =>
    m.set(k, [...(m.get(k) ?? []), ...xs]);
  const system = { comeNow: 0, comeNowInTime: 0, turnLost: 0, recalls: 0, skips: 0, manualMin: 0 };
  const slots = { offered: 0, taken: 0 };

  for (const { date, day, slots: offered, taken, unitId = "" } of days) {
    if (offered != null) {
      slots.offered += offered;
      slots.taken += taken ?? 0;
    }
    const place = `${unitId}|${date}`;
    for (const x of day.items) {
      const first = x.arrivals?.[0]?.at;
      if (first !== undefined) arrivals.set(hourOf(first), (arrivals.get(hourOf(first)) ?? 0) + 1);
      system.skips += x.skips;
    }
    for (const c of day.calls) {
      const key = `${place}|${hourOf(c.at)}`;
      rooms.set(key, (rooms.get(key) ?? new Set()).add(c.roomId));
      system.recalls += c.recalls?.length ?? 0;
    }
    const byId = new Map(day.items.map((x) => [x.id, x]));
    for (const n of day.comeNow ?? []) {
      system.comeNow++;
      if (n.turnLostAt !== undefined) system.turnLost++;
      const came = byId.get(n.itemId)?.arrivals?.some((a) => a.at >= n.at && a.at - n.at <= COME_NOW_IN_TIME_MIN * MIN);
      if (came) system.comeNowInTime++;
    }
    push(breaks, place, day.breaks ?? []);
    // Queda que segue aberta (end nulo) não tem fim para medir: fica fora.
    push(manual, place, [
      ...day.contingencies,
      ...(day.outages ?? []).flatMap((o) => (o.end === null ? [] : [{ start: o.start, end: o.end }])),
    ]);
  }
  const roomsPerHour = new Map<number, number>();
  for (const [key, set] of rooms) {
    const h = Number(key.slice(key.lastIndexOf("|") + 1));
    roomsPerHour.set(h, (roomsPerHour.get(h) ?? 0) + set.size);
  }
  const breakMs = [...breaks.values()].reduce((n, xs) => n + unionLength(xs), 0);
  const manualMs = [...manual.values()].reduce((n, xs) => n + unionLength(xs), 0);

  const dates = new Set(days.map((d) => d.date)).size || 1;
  const all = [...arrivals.keys(), ...roomsPerHour.keys()];
  const hours =
    all.length === 0
      ? []
      : Array.from({ length: Math.max(...all) - Math.min(...all) + 1 }, (_, i) => Math.min(...all) + i);
  system.manualMin = Math.round(manualMs / MIN);
  return {
    team: {
      hours,
      arrivals: hours.map((h) => round1((arrivals.get(h) ?? 0) / dates)),
      rooms: hours.map((h) => round1((roomsPerHour.get(h) ?? 0) / dates)),
      breakMin: Math.round(breakMs / dates / MIN),
    },
    system,
    slots,
  };
}
