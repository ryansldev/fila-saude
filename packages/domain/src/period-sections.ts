import { tally } from "./day-metrics.ts";
import type { Risk } from "./order.ts";
import type { PeriodDay } from "./period-stats.ts";
import { OUTSIDE_KINDS, type OutsideKind } from "./queue.ts";
import { instantToLocal } from "./time.ts";

export const AGE_BANDS = ["0–11", "12–17", "18–39", "40–59", "60+"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

/** As seções dos Indicadores abaixo dos cartões (IND-07 a IND-10), do mesmo período. */
export type PeriodSections = {
  /**
   * IND-07: chegadas à unidade (a 1ª chegada de cada pessoa) por dia da semana (0 = domingo) e hora local, na média
   * por dia: o total daquela célula dividido por quantas vezes o dia da semana aparece no período (num dia só, o
   * total de cada hora).
   */
  demand: {
    hours: number[];
    cells: { weekday: number; hour: number; perDay: number }[];
    peak: { weekday: number; hour: number; perDay: number } | null;
  };
  /** IND-08: por fila de entrada (o serviço), da mais procurada; espera média de quem foi chamado. */
  services: { queueId: string; entered: number; attended: number; waitMin: number | null }[];
  /**
   * IND-09: o risco de cada pessoa (o vigente), quem tem prioridade legal, quem teve a urgência confirmada, a idade
   * no dia (de quem tem cadastro, `withPerson`) e quem voltou no período (a mesma pessoa em mais de um dia).
   */
  who: {
    risk: Record<Risk, number>;
    legalPriority: number;
    urgencyConfirmed: number;
    withPerson: number;
    ages: Record<AgeBand, number>;
    returning: number;
  };
  /** RN-CHAM-04: quem o médico encaminhou para fora da unidade, por tipo (estão entre os atendidos). */
  referredOutside: Record<OutsideKind, number>;
  /** IND-10: com quanto tempo se inscreveram antes do dia da sessão (data local). */
  advance: { sameDay: number; oneDay: number; twoToThree: number; fourOrMore: number };
};

const DAY_MS = 86_400_000;
const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);
const weekdayOf = (date: string) => new Date(toUtc(date)).getUTCDay();
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Anos completos na data `on` de quem nasceu em `birth` (as duas `AAAA-MM-DD`). */
function age(birth: string, on: string): number {
  const years = Number(on.slice(0, 4)) - Number(birth.slice(0, 4));
  return on.slice(5) < birth.slice(5) ? years - 1 : years;
}

function band(years: number): AgeBand {
  if (years < 12) return "0–11";
  if (years < 18) return "12–17";
  if (years < 40) return "18–39";
  if (years < 60) return "40–59";
  return "60+";
}

/**
 * As seções do período (AD-096), dos dias de sessão já gravados. `enteredAt`: a hora de cada inscrição (o id da
 * entrada); `people`: a pessoa de cada inscrição e o nascimento, para idade e retorno.
 */
export function periodSections(input: {
  from: string;
  to: string;
  timeZone: string;
  days: PeriodDay[];
  enteredAt: ReadonlyMap<string, number>;
  people: ReadonlyMap<string, { personId: string; birthDate: string | null }>;
}): PeriodSections {
  const { from, to, timeZone, enteredAt, people } = input;
  const days = input.days.filter((d) => d.date >= from && d.date <= to);
  const none = new Set<string>();

  const arrivals = new Map<string, { weekday: number; hour: number; n: number }>();
  const services = new Map<string, ReturnType<typeof tally>>();
  const risk: Record<Risk, number> = { emergency: 0, very_urgent: 0, urgent: 0, attention: 0, routine: 0 };
  const ages = Object.fromEntries(AGE_BANDS.map((b) => [b, 0])) as Record<AgeBand, number>;
  const referredOutside = Object.fromEntries(OUTSIDE_KINDS.map((k) => [k, 0])) as Record<OutsideKind, number>;
  const advance = { sameDay: 0, oneDay: 0, twoToThree: 0, fourOrMore: 0 };
  const datesOf = new Map<string, Set<string>>();
  let legalPriority = 0;
  let urgencyConfirmed = 0;
  let withPerson = 0;

  for (const { date, day } of days) {
    const service = services.get(day.sessionQueueId) ?? tally();
    services.set(day.sessionQueueId, service);
    for (const x of day.items) {
      service.add(day, x, none);
      risk[x.risk]++;
      if (x.priority.groups.length > 0) legalPriority++;
      if (x.confirmedUrgency) urgencyConfirmed++;
      if (x.referredOutside) referredOutside[x.referredOutside.kind]++;

      const first = x.arrivals?.[0]?.at;
      if (first !== undefined) {
        const local = instantToLocal(first, timeZone);
        const weekday = weekdayOf(local.slice(0, 10));
        const hour = Number(local.slice(11, 13));
        const cell = arrivals.get(`${weekday}:${hour}`) ?? { weekday, hour, n: 0 };
        cell.n++;
        arrivals.set(`${weekday}:${hour}`, cell);
      }

      const signed = enteredAt.get(x.entryId);
      if (signed !== undefined) {
        const before = Math.round((toUtc(date) - toUtc(instantToLocal(signed, timeZone).slice(0, 10))) / DAY_MS);
        if (before <= 0) advance.sameDay++;
        else if (before === 1) advance.oneDay++;
        else if (before <= 3) advance.twoToThree++;
        else advance.fourOrMore++;
      }

      const person = people.get(x.entryId);
      if (person) {
        withPerson++;
        if (person.birthDate) ages[band(age(person.birthDate, date))]++;
        const seen = datesOf.get(person.personId) ?? new Set<string>();
        seen.add(date);
        datesOf.set(person.personId, seen);
      }
    }
  }

  // Quantas vezes cada dia da semana aparece no período (o divisor da média por dia).
  const weekdays = new Map<number, number>();
  for (let t = toUtc(from); t <= toUtc(to); t += DAY_MS) {
    const w = new Date(t).getUTCDay();
    weekdays.set(w, (weekdays.get(w) ?? 0) + 1);
  }
  const cells = [...arrivals.values()].map(({ weekday, hour, n }) => ({
    weekday,
    hour,
    perDay: round1(n / (weekdays.get(weekday) ?? 1)),
  }));
  const hourList = cells.map((c) => c.hour);
  const peak = cells.reduce<(typeof cells)[number] | null>((m, c) => (m === null || c.perDay > m.perDay ? c : m), null);

  return {
    demand: {
      hours:
        hourList.length === 0
          ? []
          : Array.from(
              { length: Math.max(...hourList) - Math.min(...hourList) + 1 },
              (_, i) => Math.min(...hourList) + i,
            ),
      cells: cells.sort((a, b) => a.weekday - b.weekday || a.hour - b.hour),
      peak,
    },
    services: [...services]
      .map(([queueId, t]) => {
        const r = t.result();
        return { queueId, entered: r.people.entered, attended: r.people.attended, waitMin: r.wait.averageMin };
      })
      .sort((a, b) => b.entered - a.entered),
    who: {
      risk,
      legalPriority,
      urgencyConfirmed,
      withPerson,
      ages,
      returning: [...datesOf.values()].filter((d) => d.size > 1).length,
    },
    referredOutside,
    advance,
  };
}
