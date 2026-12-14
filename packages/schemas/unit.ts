import z from "zod";
import { configInputSchema } from "./config.ts";

const validTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: timeZone });
    return true;
  } catch {
    return false;
  }
};

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const intervalSchema = z
  .object({ opens: hhmm, closes: hhmm })
  .refine((h) => h.closes > h.opens, { message: "fecha deve ser depois de abre", path: ["closes"] });

/** B6-a: até 4 intervalos por dia (o almoço são dois, 9b-a). */
export const MAX_INTERVALS_PER_DAY = 4;

/** Intervalos de um dia, sem sobreposição (encostados valem: 07:00–13:00 e 13:00–17:00). Vazio = fechado. */
const dayIntervals = z
  .array(intervalSchema)
  .max(MAX_INTERVALS_PER_DAY, "até 4 intervalos por dia")
  .superRefine((list, ctx) => {
    const sorted = [...list].sort((a, b) => a.opens.localeCompare(b.opens));
    for (let i = 1; i < sorted.length; i++) {
      if ((sorted[i]?.opens ?? "") < (sorted[i - 1]?.closes ?? "")) {
        ctx.addIssue({ code: "custom", message: "intervalos sobrepostos no mesmo dia" });
        return;
      }
    }
  });

/** Chaves "0" (domingo) a "6" (sábado); cada dia pode ter vários intervalos. */
export const timeSchema = z.partialRecord(z.enum(["0", "1", "2", "3", "4", "5", "6"]), dayIntervals);

// Data e hora locais no fuso da unidade, sem fuso no texto (como a série de sessões).
const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, "Use AAAA-MM-DDTHH:mm")
  .refine((t) => validDate(t.slice(0, 10)), "Data inexistente");
const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use AAAA-MM-DD")
  .refine(validDate, "Data inexistente");

function validDate(date: string): boolean {
  const t = Date.parse(`${date}T00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(date);
}

/** Minutos de relógio entre duas horas locais (a troca de horário de verão não conta). */
const clockMinutes = (from: string, to: string) => (Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 60_000;

/** D1-b: não repete, toda semana, a cada 2 semanas, todo mês (no dia do começo) e todo ano (no dia e mês). */
export const repeatSchema = z.enum(["none", "weekly", "biweekly", "monthly", "yearly"]);
export type Repeat = z.infer<typeof repeatSchema>;

export const SPECIAL_DATE_NAME_MAX = 40;
/**
 * Teto do total guardado, contando as datas que já passaram (P2-a guarda todas): só contra o abuso. As que aparecem
 * vão até 50 (B6-a), conferidas na API.
 */
export const SPECIAL_DATES_STORED_MAX = 1000;
/** D3-a: um período vai até 31 dias. */
export const SPECIAL_DATE_MAX_DAYS = 31;

/**
 * B1: plantão, campanha, feriado ou recesso. Um período que começa e termina com data e hora (locais, no fuso
 * da unidade), aberto ou fechado, e que pode repetir. `until` (D2-a): a última data em que a repetição começa;
 * ausente ou nulo, repete sempre.
 */
export const specialDateSchema = z
  .object({
    name: z.string().trim().min(1).max(SPECIAL_DATE_NAME_MAX),
    start: localDateTime,
    end: localDateTime,
    open: z.boolean(),
    repeat: repeatSchema,
    until: localDate.nullable().optional(),
  })
  .superRefine((d, ctx) => {
    const minutes = clockMinutes(d.start, d.end);
    if (minutes <= 0) ctx.addIssue({ code: "custom", path: ["end"], message: "O fim precisa ser depois do começo." });
    else if (minutes > SPECIAL_DATE_MAX_DAYS * 24 * 60)
      ctx.addIssue({ code: "custom", path: ["end"], message: "Um período vai até 31 dias." });
    if (d.repeat === "yearly" && d.start.slice(5, 10) === "02-29")
      ctx.addIssue({
        code: "custom",
        path: ["repeat"],
        message: "29/02 só existe em ano bissexto. Escolha 28/02 ou 01/03 para repetir todo ano.",
      });
    if (d.until && d.until < d.start.slice(0, 10))
      ctx.addIssue({ code: "custom", path: ["until"], message: 'O "Até" precisa ser depois do começo.' });
  });
export type SpecialDate = z.infer<typeof specialDateSchema>;

// Endereço da unidade; cidade e UF vêm do município.
export const addressSchema = z.object({
  postalCode: z
    .string()
    .transform((t) => t.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{8}$/, "CEP com 8 dígitos")),
  street: z.string().trim().min(1),
  number: z.string().trim().min(1).max(10),
  complement: z.string().trim().max(60).nullable().optional(),
  neighborhood: z.string().trim().min(1),
});

export const unitKindSchema = z.enum(["ubs", "polyclinic", "mixed", "upa"]);
export type UnitKind = z.infer<typeof unitKindSchema>;

export const unitInputSchema = z.object({
  name: z.string().trim().min(1),
  kind: unitKindSchema,
  // Código do estabelecimento no CNES (7 dígitos); opcional na v0.1.
  cnes: z
    .string()
    .regex(/^\d{7}$/, "CNES com 7 dígitos")
    .nullable()
    .optional(),
  address: addressSchema,
  // Coordenadas opcionais (mapa e distância, depois).
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  timeZone: z.string().refine(validTimeZone, "Fuso IANA inválido"),
  /** Sem o horário, a unidade nova nasce com o do tipo (9a, D6-a). */
  time: timeSchema.optional(),
  /** B1: aberta 24 horas; a grade (`time`) fica guardada e não vale enquanto for verdadeiro. */
  alwaysOpen: z.boolean().optional(),
  specialDates: z.array(specialDateSchema).max(SPECIAL_DATES_STORED_MAX).optional(),
  config: configInputSchema.optional(),
});

export type UnitInput = z.infer<typeof unitInputSchema>;
export type Address = z.infer<typeof addressSchema>;

// `null` num campo da config = voltar a herdar (PD-28).
export const unitEditSchema = unitInputSchema.partial();

export const unitSchema = unitInputSchema.extend({
  id: z.uuid(),
  time: timeSchema,
  alwaysOpen: z.boolean(),
  specialDates: z.array(specialDateSchema),
  config: configInputSchema,
});

export const effectiveConfigSchema = z.object({
  values: z.record(z.string(), z.unknown()),
  origin: z.record(z.string(), z.enum(["default", "municipality", "unit"])),
});

export type UnitEdit = z.infer<typeof unitEditSchema>;
export type Unit = z.infer<typeof unitSchema>;
export type EffectiveConfigOutput = z.infer<typeof effectiveConfigSchema>;

/** O que acontece hoje em cada unidade, para a troca de unidade no menu do painel. */
export const todaySummarySchema = z.object({
  unitId: z.uuid(),
  open: z.number().int().min(0),
  /** Início da primeira sessão de hoje ainda planejada; `null` sem nenhuma. */
  nextOpening: z.iso.datetime().nullable(),
});
export type TodaySummary = z.infer<typeof todaySummarySchema>;

/**
 * QP2: a TV ou a estação sem sinal na unidade, para a faixa do painel. `name`: o da estação ou o da TV (AS3;
 * nulo na TV pareada antes do nome, que o painel mostra como "TV"); `since`: desde quando está em silêncio.
 */
export const signalAlertSchema = z.object({
  kind: z.enum(["tv", "room"]),
  id: z.uuid(),
  name: z.string().nullable(),
  since: z.iso.datetime(),
});
export type SignalAlertOutput = z.infer<typeof signalAlertSchema>;

/** Resumo do dia (AD-095): `date` ausente abre em hoje ou, sem sessão hoje, no último dia com dados. */
export const unitMetricsQuerySchema = z.object({ date: localDate.optional() });

const minutes = z.number().int().nonnegative();
const count = z.number().int().nonnegative();
/** Cada pessoa num desfecho só: a soma dos desfechos e de `inQueue` é `entered`. */
const peopleSchema = z.object({
  entered: count,
  attended: count,
  noShows: count,
  cancelled: count,
  reassigned: count,
  otherExits: count,
  inQueue: count,
  viaApp: count,
});
/**
 * RNF-MET-02: o resumo do dia de uma unidade, só agregados. `date`: o dia mostrado; `fallback`: aberto no último dia
 * com dados porque hoje ninguém entrou; `hasHistory`: alguém já entrou numa fila da unidade. Tempos em minutos.
 */
export const unitMetricsSchema = z.object({
  date: localDate,
  today: localDate,
  fallback: z.boolean(),
  hasHistory: z.boolean(),
  now: z.iso.datetime(),
  empty: z.boolean(),
  open: z.boolean(),
  wait: z.object({
    averageMin: minutes.nullable(),
    longest: z.object({ queue: z.string(), min: minutes }).nullable(),
    calledFromHome: z.number().int().nonnegative(),
  }),
  byQueue: z.array(z.object({ queue: z.string(), averageMin: minutes.nullable(), longestMin: minutes.nullable() })),
  people: peopleSchema,
  waitingNow: z.object({ count: z.number().int().nonnegative(), oldestMin: minutes.nullable() }),
});
export type UnitMetrics = z.infer<typeof unitMetricsSchema>;

/** Maior período dos Indicadores, em dias (AD-096): protege o banco, que soma os dias na hora. */
export const MAX_PERIOD_DAYS = 366;
const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / 86_400_000 + 1;

/** Indicadores (AD-096): o período em datas locais da unidade, com as duas pontas. */
export const indicatorsQuerySchema = z
  .object({ from: localDate, to: localDate })
  .refine((q) => q.from <= q.to, { message: "O início vem depois do fim", path: ["to"] })
  .refine((q) => daysBetween(q.from, q.to) <= MAX_PERIOD_DAYS, {
    message: `Escolha até ${MAX_PERIOD_DAYS} dias`,
    path: ["to"],
  });

/** As pessoas e a espera de um período ou de uma faixa dele; `averageMin` nulo sem medida. */
const tallySchema = z.object({
  people: peopleSchema,
  wait: z.object({ averageMin: minutes.nullable(), calledFromHome: count }),
});

/**
 * Indicadores de uma unidade (ou da rede somada): o período, o anterior (mesmo dia da semana passada para um dia
 * só; senão os mesmos tantos dias logo antes) e a série por hora (`HH`), dia, semana (a segunda) ou mês (`AAAA-MM`).
 */
export const indicatorsSchema = z.object({
  from: localDate,
  to: localDate,
  previousFrom: localDate,
  previousTo: localDate,
  bucket: z.enum(["hour", "day", "week", "month"]),
  current: tallySchema,
  previous: tallySchema,
  series: z.array(tallySchema.extend({ key: z.string() })),
  /** IND-06: o que acontece agora na unidade; só com hoje no período e uma unidade (na rede, nulo). */
  now: z
    .object({
      waiting: count,
      oldestMin: minutes.nullable(),
      averageMin: minutes.nullable(),
      roomsCalling: count,
      roomsOpen: count,
      calledToday: count,
    })
    .nullable(),
  /** IND-11 a IND-13: equipe e salas, o sistema e as vagas e a agenda. */
  operations: z.object({
    team: z.object({
      hours: z.array(z.number().int()),
      arrivals: z.array(z.number()),
      rooms: z.array(z.number()),
      breakMin: count,
    }),
    system: z.object({
      comeNow: count,
      comeNowInTime: count,
      turnLost: count,
      recalls: count,
      skips: count,
      manualMin: count,
    }),
    slots: z.object({ offered: count, taken: count }),
    /** Quem saiu da lista de espera da agenda para uma vaga no período: dias até a vaga, por fila. */
    agenda: z.object({
      queues: z.array(z.object({ queueId: z.string(), name: z.string(), allocated: count, averageDays: z.number() })),
      refusals: count,
      askedStillNeed: count,
    }),
  }),
  /** IND-07 a IND-10: as seções abaixo dos cartões, do mesmo período. */
  sections: z.object({
    demand: z.object({
      hours: z.array(z.number().int()),
      cells: z.array(z.object({ weekday: z.number().int(), hour: z.number().int(), perDay: z.number() })),
      peak: z.object({ weekday: z.number().int(), hour: z.number().int(), perDay: z.number() }).nullable(),
    }),
    services: z.array(
      z.object({ queueId: z.string(), name: z.string(), entered: count, attended: count, waitMin: minutes.nullable() }),
    ),
    who: z.object({
      risk: z.object({ emergency: count, very_urgent: count, urgent: count, attention: count, routine: count }),
      legalPriority: count,
      urgencyConfirmed: count,
      withPerson: count,
      ages: z.object({ "0–11": count, "12–17": count, "18–39": count, "40–59": count, "60+": count }),
      returning: count,
    }),
    advance: z.object({ sameDay: count, oneDay: count, twoToThree: count, fourOrMore: count }),
  }),
});
export type Indicators = z.infer<typeof indicatorsSchema>;

/** A rede (só a gestão da SMS): os indicadores somados e o período de cada unidade, as sem ninguém também. */
export const networkIndicatorsSchema = indicatorsSchema.extend({
  units: z.array(z.object({ id: z.string(), name: z.string(), current: tallySchema })),
});
export type NetworkIndicators = z.infer<typeof networkIndicatorsSchema>;
