import type { UnitMetrics } from "@fila-saude/schemas/unit";

type People = UnitMetrics["people"];
type Key = Exclude<keyof People, "entered" | "viaApp">;
export type Outcome = { key: Key; count: number; label: string };

/** A ordem da legenda e da barra empilhada: [campo, singular, plural]. */
const OUTCOMES: [Key, string, string][] = [
  ["attended", "atendido", "atendidos"],
  ["inQueue", "na fila", "na fila"],
  ["noShows", "falta", "faltas"],
  ["cancelled", "desistência", "desistências"],
  ["reassigned", "remanejado", "remanejados"],
  ["otherExits", "outra saída", "outras saídas"],
];

/** RNF-MET-02: cada pessoa num desfecho só; só os que aconteceram. A soma fecha com `entered`. */
export function outcomes(p: People): Outcome[] {
  return OUTCOMES.filter(([k]) => p[k] > 0).map(([key, one, many]) => ({
    key,
    count: p[key],
    label: p[key] === 1 ? one : many,
  }));
}

/** A parte que entrou pelo app, em % inteiros; sem ninguém, nada. */
export function appShare(p: People): number | null {
  return p.entered === 0 ? null : Math.round((p.viaApp / p.entered) * 100);
}

const utc = (date: string) => new Date(`${date}T12:00:00Z`);

/** Um dia (`AAAA-MM-DD`) andando `n` dias. */
export function shiftDay(date: string, n: number): string {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "hoje, 14 de dezembro", "ontem, …" ou o dia da semana; o ano só quando não é o de hoje. */
export function dayLabel(date: string, today: string): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  const day = utc(date).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
  const prefix =
    date === today
      ? "hoje"
      : date === shiftDay(today, -1)
        ? "ontem"
        : utc(date).toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" });
  return `${prefix}, ${day}`;
}

/** No dia aberto: quantos esperam na unidade e há quanto tempo a mais antiga. */
export function waitingNowText(w: UnitMetrics["waitingNow"]): string {
  if (w.count === 0) return "ninguém esperando agora";
  const since =
    w.oldestMin === null ? "" : w.count === 1 ? `, há ${w.oldestMin} min` : `, a mais antiga há ${w.oldestMin} min`;
  return `${w.count} esperando agora${since}`;
}
