import type { QueueItem, SessionDay } from "./queue.ts";

const MIN = 60_000;

/** Cada pessoa num desfecho só: a soma dos desfechos e de `inQueue` é `entered`. */
export type People = {
  entered: number;
  attended: number;
  /** Falta no encerramento ou por pulos. */
  noShows: number;
  cancelled: number;
  reassigned: number;
  /** Identidade que não conferiu ou lançamento removido. */
  otherExits: number;
  /** Ainda na fila (em casa, na unidade ou chamada). */
  inQueue: number;
  /** Entradas feitas pelo app (responsável com conta). */
  viaApp: number;
};

const minutes = (ms: number) => Math.round(ms / MIN);
const mean = (xs: number[]) => (xs.length === 0 ? null : minutes(xs.reduce((a, b) => a + b, 0) / xs.length));

/**
 * A espera de X em cada fila em que foi chamado: da última chegada nela até a última chamada nela (rechamar não é
 * chamada nova). `null` na fila em que foi chamado sem ter chegado (ainda em casa). Sem `arrivals` (dia gravado
 * antes do campo), nada se mede.
 */
function waitsOf(day: SessionDay, x: QueueItem): Map<string, number | null> | null {
  if (x.arrivals === undefined) return null;
  const lastCall = new Map<string, number>();
  for (const c of day.calls) if (c.itemId === x.id) lastCall.set(c.queueId, c.at);
  const waits = new Map<string, number | null>();
  for (const [queueId, at] of lastCall) {
    const arrival = x.arrivals.findLast((a) => a.queueId === queueId && a.at <= at);
    waits.set(queueId, arrival === undefined ? null : at - arrival.at);
  }
  return waits;
}

function outcome(x: QueueItem): keyof Omit<People, "entered" | "viaApp"> {
  if (x.state === "done_in_queue") return "attended";
  if (x.state === "reassigned") return "reassigned";
  if (x.state !== "left_queue") return "inQueue";
  if (x.exitReason === "no_show" || x.exitReason === "skips" || x.exitReason === "last_call") return "noShows";
  if (x.exitReason === "cancelled") return "cancelled";
  return "otherExits";
}

/**
 * As pessoas e a espera de um conjunto de entradas, a regra única dos Indicadores (AD-029: espera dentro da unidade).
 * `averageMin`: média por pessoa da espera (a soma das filas dela), nula sem medida; `calledFromHome`: chamados ainda
 * em casa (sem chegada antes da chamada), fora da média.
 */
export type Tally = { people: People; wait: { averageMin: number | null; calledFromHome: number } };

/** Acumulador de `Tally`; `add` devolve as esperas por fila da pessoa (ou `null` sem medida). */
export function tally() {
  const people: People = {
    entered: 0,
    attended: 0,
    noShows: 0,
    cancelled: 0,
    reassigned: 0,
    otherExits: 0,
    inQueue: 0,
    viaApp: 0,
  };
  const perPerson: number[] = [];
  let calledFromHome = 0;
  return {
    add(day: SessionDay, x: QueueItem, viaApp: ReadonlySet<string>): Map<string, number | null> | null {
      people.entered++;
      people[outcome(x)]++;
      if (viaApp.has(x.entryId)) people.viaApp++;
      const waits = waitsOf(day, x);
      if (waits === null || waits.size === 0) return waits;
      const measured = [...waits.values()];
      if (measured.includes(null)) calledFromHome++;
      else perPerson.push((measured as number[]).reduce((a, b) => a + b, 0));
      return waits;
    },
    result: (): Tally => ({ people: { ...people }, wait: { averageMin: mean(perPerson), calledFromHome } }),
  };
}
