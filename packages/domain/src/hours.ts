/**
 * Horário da unidade (plano-horario): a grade da semana mais as datas especiais (plantão, campanha, feriado,
 * recesso), no padrão do Google Maps, com a repetição do iCalendar por baixo (`recurrence.ts`).
 */
import { expand, type Window } from "./recurrence.ts";
import { instantToLocal, localAsUtc, localToInstant, utcAsLocal } from "./time.ts";

/** D1-b: as 5 opções de "Repete". */
export type Repeat = "none" | "weekly" | "biweekly" | "monthly" | "yearly";

/** B1: um período com data e hora locais (fuso da unidade), aberto ou fechado, que pode repetir até `until`. */
export type SpecialDate = {
  name: string;
  start: string;
  end: string;
  open: boolean;
  repeat: Repeat;
  /** D2-a: o último dia em que a repetição começa (inclusive); ausente ou nulo, repete sempre. */
  until?: string | null;
};

/** Um período real (epoch ms), `[start, end)`. */
export type Period = { start: number; end: number };

/** B6-a: datas especiais ativas por unidade. */
export const SPECIAL_DATES_LIMIT = 50;

const MIN = 60_000;
const DAY = 86_400_000;
/** D3-a: o período mais longo; a janela olha esse tanto para trás para pegar o que já começou. */
const LONGEST_MS = 31 * DAY;
/** Toda repetição volta em menos de um ano e um dia. */
const YEAR_MS = 367 * DAY;

const RRULE: Record<Repeat, string> = {
  none: "FREQ=DAILY;COUNT=1",
  weekly: "FREQ=WEEKLY",
  biweekly: "FREQ=WEEKLY;INTERVAL=2",
  monthly: "FREQ=MONTHLY",
  yearly: "FREQ=YEARLY",
};

/** Hora local `AAAA-MM-DDTHH:mm` mais minutos de relógio. */
const plusClock = (local: string, minutes: number) => utcAsLocal(localAsUtc(local) + minutes * MIN);

/** Os inícios locais e a duração de relógio da data, em `[de, until)` de início (folga de um dia, como a série). */
function starts(date: SpecialDate, window: Window, timeZone: string): { keys: string[]; minutes: number } {
  const minutes = (localAsUtc(date.end) - localAsUtc(date.start)) / MIN;
  const until = date.repeat !== "none" && date.until ? `;UNTIL=${date.until.replaceAll("-", "")}` : "";
  const series = {
    dtstart: date.start,
    durationMin: minutes,
    rrule: RRULE[date.repeat] + until,
    exdate: [],
    rdate: [],
  };
  return { keys: expand({ ...series, timeZone }, window).map((o) => o.key), minutes };
}

/**
 * Os períodos da data que tocam `[de, until)`, no fuso da unidade: o começo e o fim seguem o relógio local
 * (o plantão de sex 19:00 a seg 07:00 termina às 07:00 mesmo na troca do horário de verão).
 */
export function expandSpecialDate(date: SpecialDate, window: Window, timeZone: string): Period[] {
  const { keys, minutes } = starts(date, { de: window.de - LONGEST_MS, until: window.until }, timeZone);
  return keys
    .map((key) => ({ start: localToInstant(key, timeZone), end: localToInstant(plusClock(key, minutes), timeZone) }))
    .filter((p) => p.end > window.de);
}

/** D4-a: a que não repete vence; entre duas que repetem (ou duas que não), a fechada. Menor vence. */
const rank = (d: SpecialDate) => (d.repeat === "none" ? 0 : 2) + (d.open ? 1 : 0);

/** D4-a: a data especial que decide o instante, ou nula se nenhuma o cobre. */
export function specialDateAt(dates: SpecialDate[], instant: number, timeZone: string): SpecialDate | null {
  const covering = dates.filter((d) =>
    expandSpecialDate(d, { de: instant, until: instant + 1 }, timeZone).some((p) => p.start <= instant),
  );
  return covering.reduce<SpecialDate | null>((best, d) => (best === null || rank(d) < rank(best) ? d : best), null);
}

/**
 * D4-b: as datas que a nova substitui, cada uma com o primeiro dia local em que se sobrepõem e a nova vence.
 * Olha um ano a partir do começo da nova, o bastante para toda repetição se encontrar.
 */
export function replacedSpecialDates(
  fresh: SpecialDate,
  others: SpecialDate[],
  timeZone: string,
): { date: SpecialDate; day: string }[] {
  const from = localToInstant(fresh.start, timeZone);
  const window = { de: from, until: from + YEAR_MS };
  const mine = expandSpecialDate(fresh, window, timeZone);
  return others.flatMap((date) => {
    if (rank(fresh) >= rank(date)) return [];
    const overlap = expandSpecialDate(date, window, timeZone)
      .flatMap((p) => mine.filter((m) => m.start < p.end && p.start < m.end).map((m) => Math.max(m.start, p.start)))
      .sort((a, b) => a - b)[0];
    if (overlap === undefined) return [];
    return [{ date, day: instantToLocal(overlap, timeZone).slice(0, 10) }];
  });
}

/**
 * P1-a e decisão 2: quando a data some da lista (e da conta das 50): a meia-noite local seguinte ao fim da última
 * ocorrência (a que termina às 00:00 some nessa mesma meia-noite). Nula para a que repete sempre.
 */
export function specialDateGoneAt(date: SpecialDate, timeZone: string): number | null {
  if (date.repeat !== "none" && !date.until) return null;
  const minutes = (localAsUtc(date.end) - localAsUtc(date.start)) / MIN;
  let last = date.start;
  if (date.repeat !== "none" && date.until) {
    // A última ocorrência começa no último ano antes do fim do "Até".
    const untilEnd = localToInstant(`${date.until}T00:00`, timeZone) + DAY;
    const { keys } = starts(date, { de: untilEnd - YEAR_MS, until: untilEnd }, timeZone);
    last = keys.at(-1) ?? date.start;
  }
  const end = plusClock(last, minutes);
  const day = end.endsWith("T00:00") ? end.slice(0, 10) : plusClock(`${end.slice(0, 10)}T00:00`, 24 * 60).slice(0, 10);
  return localToInstant(`${day}T00:00`, timeZone);
}

/** O começo da próxima ocorrência (a que ainda não acabou), ou da última, se todas acabaram. */
function nextStart(date: SpecialDate, now: number, timeZone: string): number {
  const start = Math.max(now, localToInstant(date.start, timeZone));
  const next = expandSpecialDate(date, { de: now, until: start + YEAR_MS }, timeZone)[0];
  if (next) return next.start;
  const past = expandSpecialDate(date, { de: now - YEAR_MS, until: now }, timeZone);
  return past.at(-1)?.start ?? start;
}

/**
 * P1-a, P2-a, P3-a e decisão 2: as datas que ainda aparecem (e contam para as 50), na ordem da próxima ocorrência.
 * As que sumiram continuam guardadas; só saem daqui.
 */
export function visibleSpecialDates(dates: SpecialDate[], now: number, timeZone: string): SpecialDate[] {
  return dates
    .filter((d) => {
      const gone = specialDateGoneAt(d, timeZone);
      return gone === null || now < gone;
    })
    .map((d) => ({ d, next: nextStart(d, now, timeZone) }))
    .sort((a, b) => a.next - b.next)
    .map((x) => x.d);
}
