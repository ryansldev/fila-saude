import type { SessionDay } from "./queue.ts";
import { instantToLocal } from "./time.ts";

/** "Venha agora" a tempo: a pessoa chegou à fila até este tanto depois do aviso. */
export const COME_NOW_IN_TIME_MIN = 20;

/** As seções de operação dos Indicadores (IND-11 a IND-13), do mesmo período. */
export type PeriodOperations = {
  /**
   * IND-11: por hora local, na média por dia com sessão: chegadas à unidade e salas chamando (as que fizeram ao menos
   * uma chamada na hora). `breakMin`: minutos de pausa planejada (o vão entre as faixas da sessão).
   */
  team: { hours: number[]; arrivals: number[]; rooms: number[]; breakMin: number };
  /**
   * IND-12: "venha agora" dados, os que chegaram a tempo e os que perderam a vez; rechamadas; pulos; minutos em modo
   * manual (contingência registrada e quedas que o sistema percebeu).
   */
  system: {
    comeNow: number;
    comeNowInTime: number;
    turnLost: number;
    recalls: number;
    skips: number;
    manualMin: number;
  };
  /** IND-13: as vagas das sessões do período (oferecidas e ocupadas). */
  slots: { offered: number; taken: number };
};

const MIN = 60_000;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** `slots`: as vagas da sessão (nulo: sem limite, não entra nas oferecidas). */
export function periodOperations(input: {
  from: string;
  to: string;
  timeZone: string;
  days: { date: string; day: SessionDay; slots?: number | null; taken?: number }[];
}): PeriodOperations {
  const { from, to, timeZone } = input;
  const days = input.days.filter((d) => d.date >= from && d.date <= to);
  const hourOf = (t: number) => Number(instantToLocal(t, timeZone).slice(11, 13));
  const arrivals = new Map<number, number>();
  const rooms = new Map<number, number>();
  const system = { comeNow: 0, comeNowInTime: 0, turnLost: 0, recalls: 0, skips: 0, manualMin: 0 };
  const slots = { offered: 0, taken: 0 };
  let breakMs = 0;
  let manualMs = 0;

  for (const { day, slots: offered, taken } of days) {
    slots.offered += offered ?? 0;
    slots.taken += taken ?? 0;
    for (const x of day.items) {
      const first = x.arrivals?.[0]?.at;
      if (first !== undefined) arrivals.set(hourOf(first), (arrivals.get(hourOf(first)) ?? 0) + 1);
      system.skips += x.skips;
    }
    const calling = new Map<number, Set<string>>();
    for (const c of day.calls) {
      const h = hourOf(c.at);
      calling.set(h, (calling.get(h) ?? new Set()).add(c.roomId));
      system.recalls += c.recalls?.length ?? 0;
    }
    for (const [h, set] of calling) rooms.set(h, (rooms.get(h) ?? 0) + set.size);
    const byId = new Map(day.items.map((x) => [x.id, x]));
    for (const n of day.comeNow ?? []) {
      system.comeNow++;
      if (n.turnLostAt !== undefined) system.turnLost++;
      const came = byId.get(n.itemId)?.arrivals?.some((a) => a.at >= n.at && a.at - n.at <= COME_NOW_IN_TIME_MIN * MIN);
      if (came) system.comeNowInTime++;
    }
    for (const b of day.breaks ?? []) breakMs += b.end - b.start;
    for (const c of day.contingencies) manualMs += c.end - c.start;
    // Queda que segue aberta (end nulo) não tem fim para medir: fica fora.
    for (const o of day.outages ?? []) if (o.end !== null) manualMs += o.end - o.start;
  }

  const dates = new Set(days.map((d) => d.date)).size || 1;
  const all = [...arrivals.keys(), ...rooms.keys()];
  const hours =
    all.length === 0
      ? []
      : Array.from({ length: Math.max(...all) - Math.min(...all) + 1 }, (_, i) => Math.min(...all) + i);
  system.manualMin = Math.round(manualMs / MIN);
  return {
    team: {
      hours,
      arrivals: hours.map((h) => round1((arrivals.get(h) ?? 0) / dates)),
      rooms: hours.map((h) => round1((rooms.get(h) ?? 0) / dates)),
      breakMin: Math.round(breakMs / MIN),
    },
    system,
    slots,
  };
}
