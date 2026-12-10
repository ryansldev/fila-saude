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
  until?: string | null | undefined;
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
 * As outras datas que se sobrepõem à nova e passam em `wins`, cada uma com o primeiro dia local em que se encontram.
 * Olha um ano a partir de hoje ou do começo da mais nova das duas, o bastante para toda repetição se encontrar.
 */
function overlapping(
  fresh: SpecialDate,
  others: SpecialDate[],
  timeZone: string,
  now: number,
  wins: (other: SpecialDate) => boolean,
): { date: SpecialDate; day: string }[] {
  return others.flatMap((date) => {
    if (!wins(date)) return [];
    // A data que já sumiu da lista não avisa (P1-a); a busca começa hoje, ou no começo da mais nova das duas.
    const gone = specialDateGoneAt(date, timeZone);
    if (gone !== null && gone <= now) return [];
    const from = Math.max(now, localToInstant(fresh.start, timeZone), localToInstant(date.start, timeZone));
    const window = { de: from, until: from + YEAR_MS };
    const mine = expandSpecialDate(fresh, window, timeZone);
    const overlap = expandSpecialDate(date, window, timeZone)
      .flatMap((p) => mine.filter((m) => m.start < p.end && p.start < m.end).map((m) => Math.max(m.start, p.start)))
      .sort((a, b) => a - b)[0];
    if (overlap === undefined) return [];
    return [{ date, day: instantToLocal(overlap, timeZone).slice(0, 10) }];
  });
}

/** D4-b: as datas que a nova substitui, cada uma com o primeiro dia local em que se sobrepõem e a nova vence. */
export function replacedSpecialDates(
  fresh: SpecialDate,
  others: SpecialDate[],
  timeZone: string,
  now: number,
): { date: SpecialDate; day: string }[] {
  return overlapping(fresh, others, timeZone, now, (d) => rank(fresh) < rank(d));
}

/** D4-b, a nova que perde (2026-12-10): as datas que vencem a nova, cada uma com o primeiro dia em que vencem. */
export function replacingSpecialDates(
  fresh: SpecialDate,
  others: SpecialDate[],
  timeZone: string,
  now: number,
): { date: SpecialDate; day: string }[] {
  return overlapping(fresh, others, timeZone, now, (d) => rank(d) < rank(fresh));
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

/** A grade da semana: chaves "0" (domingo) a "6" (sábado), horas locais `HH:mm`. */
export type WeekTime = Partial<Record<"0" | "1" | "2" | "3" | "4" | "5" | "6", { opens: string; closes: string }[]>>;

/** O horário da unidade: a grade, a 24 h e as datas especiais, no fuso dela. */
export type UnitHours = { time: WeekTime; alwaysOpen: boolean; specialDates: SpecialDate[]; timeZone: string };

/** Uma ocorrência de data especial, com a data de onde veio. */
type Occurrence = Period & { date: SpecialDate };
/** Um trecho do tempo com o mesmo estado: aberto ou não, e a ocorrência que decide (nula: vale a grade). */
type Segment = Period & { open: boolean; source: Occurrence | null };

/** Os próximos 7 dias contam de hoje (21). */
const DAYS_AHEAD = 7;

const midnightOf = (day: string, timeZone: string) => localToInstant(`${day}T00:00`, timeZone);
const nextDay = (day: string) => plusClock(`${day}T00:00`, 24 * 60).slice(0, 10);
const dayOf = (instant: number, timeZone: string) => instantToLocal(instant, timeZone).slice(0, 10);

/** Os períodos da grade (ou o dia inteiro, na 24 h) nos dias locais que tocam `[from, until)`. */
function gridPeriods(unit: UnitHours, from: number, until: number): Period[] {
  const periods: Period[] = [];
  for (let day = dayOf(from, unit.timeZone); midnightOf(day, unit.timeZone) < until; day = nextDay(day)) {
    if (unit.alwaysOpen) {
      periods.push({ start: midnightOf(day, unit.timeZone), end: midnightOf(nextDay(day), unit.timeZone) });
      continue;
    }
    const weekday = String(new Date(`${day}T00:00Z`).getUTCDay()) as keyof WeekTime;
    for (const i of unit.time[weekday] ?? [])
      periods.push({
        start: localToInstant(`${day}T${i.opens}`, unit.timeZone),
        end: localToInstant(`${day}T${i.closes}`, unit.timeZone),
      });
  }
  return periods;
}

/**
 * Aberta soma, fechada tira: o tempo de `[from, until)` em trechos. Onde uma data especial cobre o instante, vale a
 * que vence (D4-a), aberta ou fechada; fora delas, a grade.
 */
function segments(unit: UnitHours, from: number, until: number): Segment[] {
  const occurrences: Occurrence[] = unit.specialDates.flatMap((date) =>
    expandSpecialDate(date, { de: from, until }, unit.timeZone).map((p) => ({ ...p, date })),
  );
  const grid = gridPeriods(unit, from, until);
  const cuts = [...new Set([from, until, ...[...occurrences, ...grid].flatMap((p) => [p.start, p.end])])]
    .filter((t) => t >= from && t <= until)
    .sort((a, b) => a - b);
  const result: Segment[] = [];
  for (let k = 1; k < cuts.length; k++) {
    const start = cuts[k - 1] as number;
    const end = cuts[k] as number;
    const source = occurrences
      .filter((o) => o.start <= start && start < o.end)
      .reduce<Occurrence | null>((best, o) => (best === null || rank(o.date) < rank(best.date) ? o : best), null);
    const open = source ? source.date.open : grid.some((g) => g.start <= start && start < g.end);
    result.push({ start, end, open, source });
  }
  return result;
}

/** Junta os períodos que se encostam (3c). */
function merge(periods: Period[]): Period[] {
  const merged: Period[] = [];
  for (const p of periods) {
    const last = merged.at(-1);
    if (last && last.end === p.start) last.end = p.end;
    else merged.push({ start: p.start, end: p.end });
  }
  return merged;
}

/** Hoje às 00:00 e o fim do 7º dia, no fuso da unidade. */
function sevenDays(unit: UnitHours, now: number): { today: string; from: number; until: number } {
  const today = dayOf(now, unit.timeZone);
  let last = today;
  for (let k = 0; k < DAYS_AHEAD; k++) last = nextDay(last);
  return { today, from: midnightOf(today, unit.timeZone), until: midnightOf(last, unit.timeZone) };
}

/**
 * 21 e 3c: se está aberta agora; aberta, quando a porta fecha de fato (juntando os períodos que se encostam; nulo se
 * passa de 31 dias depois dos 7); fechada, quando abre nos próximos 7 dias (nulo: não abre, texto 4).
 */
export function hoursNow(
  unit: UnitHours,
  now: number,
): { openNow: boolean; closesAt: number | null; opensAt: number | null } {
  const { until } = sevenDays(unit, now);
  const horizon = until + LONGEST_MS;
  const open = merge(segments(unit, now, horizon).filter((s) => s.open));
  const current = open.find((p) => p.start <= now && now < p.end);
  if (current) return { openNow: true, closesAt: current.end >= horizon ? null : current.end, opensAt: null };
  const next = open.find((p) => p.start > now && p.start < until);
  return { openNow: false, closesAt: null, opensAt: next?.start ?? null };
}

/**
 * Uma linha da lista dos 7 dias: um dia (o que fica aberto nele, o que fecha e os nomes das datas que o mudam) ou um
 * período aberto que vira a noite, inteiro numa linha só (decisão 3; `started`, 3b: já começou, só o fim).
 */
export type HoursLine =
  | { kind: "day"; day: string; open: Period[]; closed: Period[]; allDay: boolean; names: string[] }
  | { kind: "period"; start: number; end: number; started: boolean; name: string };

/**
 * 21, decisão 3 e 3b: os 7 dias a partir de hoje, em ordem. O período aberto que vira a noite vira uma linha só, e o
 * dia que ele cobre inteiro não ganha linha; o resto do dia segue a grade, e o que já acabou some da lista. Na 24 h o período não ganha linha (texto 8:
 * o dia diz "aberta o dia todo" ou o que fecha).
 */
export function nextSevenDays(unit: UnitHours, now: number): HoursLine[] {
  const { today, from, until } = sevenDays(unit, now);
  const all = segments(unit, from - LONGEST_MS, until + LONGEST_MS);
  // Os pedaços em que a data aberta vale de fato (uma data fechada mais forte a corta); o pedaço que vira a noite
  // ganha uma linha só (decisão 3), e o que cabe num dia fica na linha do dia.
  const occurrences = new Set<Occurrence>();
  for (const s of all) {
    const o = s.source;
    if (!unit.alwaysOpen && o?.date.open && o.end > from && o.start < until) occurrences.add(o);
  }
  const overnight = [...occurrences].flatMap((o) =>
    merge(all.filter((s) => s.source === o).map((s) => ({ start: s.start, end: s.end })))
      .filter((p) => dayOf(p.start, unit.timeZone) !== dayOf(p.end - 1, unit.timeZone))
      .map((p) => ({ ...p, name: o.date.name })),
  );
  // O que já acabou não ganha linha, mas continua fora da linha do dia (a segunda às 10:00 mostra só 07:00 às 17:00).
  const lines: (HoursLine & { at: number })[] = overnight
    .filter((p) => p.end > now)
    .map((p) => ({
      kind: "period",
      start: p.start,
      end: p.end,
      started: p.start <= now,
      name: p.name,
      at: p.start,
    }));
  for (let day = today; midnightOf(day, unit.timeZone) < until; day = nextDay(day)) {
    const start = midnightOf(day, unit.timeZone);
    const end = midnightOf(nextDay(day), unit.timeZone);
    const inDay = all
      .filter((s) => s.start < end && start < s.end)
      .map((s) => ({ ...s, start: Math.max(s.start, start), end: Math.min(s.end, end) }));
    const mine = inDay.filter((s) => !overnight.some((p) => p.start <= s.start && s.end <= p.end));
    if (mine.length === 0) continue;
    const open = merge(mine.filter((s) => s.open));
    const closed = merge(inDay.filter((s) => !s.open));
    const names = [...new Set(mine.flatMap((s) => (s.source ? [s.source.date.name] : [])))];
    lines.push({ kind: "day", day, open, closed, allDay: closed.length === 0, names, at: start });
  }
  return lines.sort((a, b) => a.at - b.at).map(({ at: _at, ...line }) => line as HoursLine);
}

/** Como a sessão cabe no horário da unidade: toda dentro, toda fora ou com parte fora. */
export type SessionFit =
  | { fit: "inside" }
  | { fit: "outside" }
  | { fit: "partial"; closesAt: number | null; opensAt: number | null };

/**
 * Decisão 1 (textos 1 e 2): as faixas da sessão contra o horário da unidade (grade, 24 h e datas especiais). Com parte
 * fora, `closesAt` é a primeira hora em que a unidade fecha durante uma faixa, e `opensAt` a hora em que ela abre
 * numa faixa que começou com ela fechada; cada uma é nula quando não acontece. Só informa: nada bloqueia nem é
 * cadastrado.
 */
export function sessionFit(unit: UnitHours, bands: Period[]): SessionFit {
  const pieces = bands.map((b) => segments(unit, b.start, b.end));
  const all = pieces.flat();
  if (all.every((s) => s.open)) return { fit: "inside" };
  if (all.every((s) => !s.open)) return { fit: "outside" };
  const closings = pieces.flatMap((list) =>
    list
      .slice(1)
      .filter((s, k) => !s.open && list[k]?.open)
      .map((s) => s.start),
  );
  // 2026-12-10: a faixa que começa com a unidade fechada diz quando ela abre (a volta do almoço não conta).
  const openings = pieces
    .flatMap((list) => (list[0]?.open ? [] : list.filter((p) => p.open).slice(0, 1)))
    .map((p) => p.start);
  // A faixa toda fora numa sessão com outra dentro: a hora real em que a unidade fecha depois da última faixa aberta
  // antes dela, ou, sem faixa aberta antes, a hora em que ela abre depois dela.
  const sessionStart = Math.min(...bands.map((b) => b.start));
  const sessionEnd = Math.max(...bands.map((b) => b.end));
  bands.forEach((b, k) => {
    if (pieces[k]?.some((s) => s.open)) return;
    const openBefore = bands.some((o, j) => o.start < b.start && pieces[j]?.some((s) => s.open));
    if (openBefore) {
      const lastOpen = segments(unit, sessionStart, b.end)
        .filter((s) => s.open)
        .at(-1);
      if (lastOpen) closings.push(lastOpen.end);
    } else {
      const firstOpen = segments(unit, b.start, sessionEnd).find((s) => s.open);
      if (firstOpen) openings.push(firstOpen.start);
    }
  });
  const first = (list: number[]) => (list.length > 0 ? Math.min(...list) : null);
  return { fit: "partial", closesAt: first(closings), opensAt: first(openings) };
}

const WEEKDAYS = ["1", "2", "3", "4", "5"] as const;
const weekdays = (intervals: { opens: string; closes: string }[]): WeekTime =>
  Object.fromEntries(WEEKDAYS.map((d) => [d, intervals.map((i) => ({ ...i }))]));

/**
 * 9a e 9b-a: o horário com que a unidade nasce. UBS e policlínica, seg a sex, das 07:00 às 12:00 e das 13:00 às 17:00
 * (o almoço são dois intervalos); a unidade mista e a UPA, abertas 24 h (a mista substitui a D6-a).
 */
export function defaultHours(kind: "ubs" | "polyclinic" | "mixed" | "upa"): { alwaysOpen: boolean; time: WeekTime } {
  if (kind === "upa" || kind === "mixed") return { alwaysOpen: true, time: {} };
  return {
    alwaysOpen: false,
    time: weekdays([
      { opens: "07:00", closes: "12:00" },
      { opens: "13:00", closes: "17:00" },
    ]),
  };
}
