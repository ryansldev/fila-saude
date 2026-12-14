import { type Tally, tally } from "./day-metrics.ts";
import type { SessionDay } from "./queue.ts";
import { instantToLocal } from "./time.ts";

/** Maior período dos Indicadores, em dias (protege o banco; a API aceita até 400 com folga de borda). */
export const MAX_PERIOD_DAYS = 366;

export type PeriodBucket = "hour" | "day" | "week" | "month";

/** Um dia de sessão com a data local em que a sessão começou (`AAAA-MM-DD`). */
export type PeriodDay = { date: string; day: SessionDay };

/** Os Indicadores de um período (AD-096): o total, o do período anterior e a série por hora, dia, semana ou mês. */
export type PeriodStats = {
  bucket: PeriodBucket;
  current: Tally;
  previous: Tally;
  /** Todas as faixas do período, as vazias também. Chave: `HH`, `AAAA-MM-DD` (a segunda, na semana) ou `AAAA-MM`. */
  series: ({ key: string } & Tally)[];
};

const DAY_MS = 86_400_000;
const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const addDays = (date: string, n: number) => fromUtc(toUtc(date) + n * DAY_MS);
/** A segunda-feira da semana da data. */
const monday = (date: string) => addDays(date, -((new Date(toUtc(date)).getUTCDay() + 6) % 7));

/** Quantas datas há de `from` a `to`, com as duas pontas. */
export const periodDays = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS) + 1;

export function periodBucket(from: string, to: string): PeriodBucket {
  const n = periodDays(from, to);
  if (n === 1) return "hour";
  if (n <= 31) return "day";
  if (n <= 120) return "week";
  return "month";
}

/** O período de comparação: o mesmo dia da semana anterior para um dia só; senão os mesmos tantos dias logo antes. */
export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const n = periodDays(from, to);
  if (n === 1) return { from: addDays(from, -7), to: addDays(to, -7) };
  return { from: addDays(from, -n), to: addDays(from, -1) };
}

function bucketKeys(from: string, to: string, bucket: PeriodBucket): string[] {
  if (bucket === "hour") return Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));
  const keys = new Set<string>();
  for (let d = from; d <= to; d = addDays(d, 1)) keys.add(keyOfDate(d, bucket));
  return [...keys];
}

const keyOfDate = (date: string, bucket: PeriodBucket) =>
  bucket === "week" ? monday(date) : bucket === "month" ? date.slice(0, 7) : date;

function sum(days: PeriodDay[], viaApp: ReadonlySet<string>): Tally {
  const t = tally();
  for (const { day } of days) for (const x of day.items) t.add(day, x, viaApp);
  return t.result();
}

/**
 * Os Indicadores do período `from`..`to` (datas locais da unidade), pela mesma regra do Resumo do dia. `days`: os
 * dias de sessão do período (os de fora são ignorados); `previousDays`: os do `previousPeriod`. `enteredAt`: a hora
 * da inscrição de cada entrada; no agrupamento por hora, quem se inscreveu em outro dia ou sem hora conhecida
 * conta só no total.
 */
export function periodStats(input: {
  from: string;
  to: string;
  timeZone: string;
  days: PeriodDay[];
  previousDays: PeriodDay[];
  viaApp: ReadonlySet<string>;
  enteredAt: ReadonlyMap<string, number>;
}): PeriodStats {
  const { from, to, timeZone, viaApp, enteredAt } = input;
  const days = input.days.filter((d) => d.date >= from && d.date <= to);
  const bucket = periodBucket(from, to);
  const tallies = new Map(bucketKeys(from, to, bucket).map((k) => [k, tally()]));
  for (const { date, day } of days) {
    for (const x of day.items) {
      if (bucket !== "hour") {
        tallies.get(keyOfDate(date, bucket))?.add(day, x, viaApp);
        continue;
      }
      const t = enteredAt.get(x.entryId);
      const local = t === undefined ? null : instantToLocal(t, timeZone);
      if (local?.startsWith(date)) tallies.get(local.slice(11, 13))?.add(day, x, viaApp);
    }
  }
  return {
    bucket,
    current: sum(days, viaApp),
    previous: sum(input.previousDays, viaApp),
    series: [...tallies].map(([key, t]) => ({ key, ...t.result() })),
  };
}
