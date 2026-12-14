import type { QueueItem, SessionDay } from "./queue.ts";

const MIN = 60_000;

/** O resumo do dia de uma unidade para o gestor: as sessões do dia somadas. Tempos em minutos inteiros. */
export type DayMetrics = {
  /** Nenhuma pessoa entrou em sessão nenhuma neste dia. */
  empty: boolean;
  /** Alguma sessão do dia ainda está aberta: os números são "até agora". */
  open: boolean;
  wait: {
    /** Média por pessoa da espera dentro da unidade (soma das filas dela); nula sem medida. */
    averageMin: number | null;
    /** A maior espera numa fila só, e em qual. */
    longest: { queueId: string; min: number } | null;
    /** Chamados ainda em casa (sem chegada antes da chamada): fora da média. */
    calledFromHome: number;
  };
  /** Por fila do caminho, da maior média para a menor; sem medida no fim. */
  byQueue: { queueId: string; averageMin: number | null; longestMin: number | null }[];
  /** Cada pessoa num desfecho só: a soma dos desfechos e de `inQueue` é `entered`. */
  people: {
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
  /** Só no dia aberto: quantos estão na unidade sem chamada e há quanto tempo está o mais antigo. */
  waitingNow: { count: number; oldestMin: number | null };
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

function outcome(x: QueueItem): keyof Omit<DayMetrics["people"], "entered" | "viaApp"> {
  if (x.state === "done_in_queue") return "attended";
  if (x.state === "reassigned") return "reassigned";
  if (x.state !== "left_queue") return "inQueue";
  if (x.exitReason === "no_show" || x.exitReason === "skips") return "noShows";
  if (x.exitReason === "cancelled") return "cancelled";
  return "otherExits";
}

/** As pessoas e a espera de um conjunto de entradas: a regra única do Resumo do dia e dos Indicadores. */
export type Tally = { people: DayMetrics["people"]; wait: { averageMin: number | null; calledFromHome: number } };

/** Acumulador de `Tally`; `add` devolve as esperas por fila da pessoa (ou `null` sem medida). */
export function tally() {
  const people: DayMetrics["people"] = {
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

/**
 * O resumo do dia de uma unidade (AD-029: espera dentro da unidade), a partir dos dias das sessões que começaram
 * nessa data local. `viaApp`: as entradas feitas pelo app. `now` só vale para quem espera agora, no dia aberto.
 */
export function unitDayMetrics(days: SessionDay[], viaApp: ReadonlySet<string>, now: number): DayMetrics {
  const t = tally();
  const perQueue = new Map<string, number[]>();
  let longest: DayMetrics["wait"]["longest"] = null;
  const waitingSince: number[] = [];

  for (const day of days) {
    for (const q of day.path) if (!perQueue.has(q.id)) perQueue.set(q.id, []);
    for (const x of day.items) {
      if (day.state === "open" && x.state === "present" && x.presentSince != null) waitingSince.push(x.presentSince);
      const waits = t.add(day, x, viaApp);
      for (const [queueId, ms] of waits ?? []) {
        if (ms === null) continue;
        perQueue.set(queueId, [...(perQueue.get(queueId) ?? []), ms]);
        if (longest === null || minutes(ms) > longest.min) longest = { queueId, min: minutes(ms) };
      }
    }
  }

  const byQueue = [...perQueue].map(([queueId, ms]) => ({
    queueId,
    averageMin: mean(ms),
    longestMin: ms.length === 0 ? null : minutes(Math.max(...ms)),
  }));
  byQueue.sort((a, b) => (b.averageMin ?? -1) - (a.averageMin ?? -1));
  const oldest = waitingSince.length === 0 ? null : minutes(now - Math.min(...waitingSince));
  const { people, wait } = t.result();

  return {
    empty: people.entered === 0,
    open: days.some((d) => d.state === "open"),
    wait: { averageMin: wait.averageMin, longest, calledFromHome: wait.calledFromHome },
    byQueue,
    people,
    waitingNow: { count: waitingSince.length, oldestMin: oldest },
  };
}
