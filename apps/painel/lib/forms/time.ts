import { defaultHours, SPECIAL_DATES_LIMIT, type SpecialDate, visibleSpecialDates } from "@fila-saude/domain";
import { MAX_INTERVALS_PER_DAY, type UnitKind } from "@fila-saude/schemas/unit";

export type Interval = { opens: string; closes: string };
export type DayKey = "0" | "1" | "2" | "3" | "4" | "5" | "6";
export type Time = Partial<Record<DayKey, Interval[]>>;

/** Dias na ordem da semana de trabalho (segunda primeiro); a chave é a da API (0 = domingo). */
export const DAYS: { key: DayKey; name: string; short: string }[] = [
  { key: "1", name: "Segunda", short: "seg" },
  { key: "2", name: "Terça", short: "ter" },
  { key: "3", name: "Quarta", short: "qua" },
  { key: "4", name: "Quinta", short: "qui" },
  { key: "5", name: "Sexta", short: "sex" },
  { key: "6", name: "Sábado", short: "sáb" },
  { key: "0", name: "Domingo", short: "dom" },
];

/** O horário da unidade: a grade fica guardada mesmo com "Aberta 24 horas" marcada (B4-a). */
export type Hours = { alwaysOpen: boolean; time: Time };

/**
 * 9a (2026-12-10), como em qualquer formulário: o horário salvo nunca vira um padrão (edição); no cadastro, o padrão
 * do tipo só preenche o horário enquanto ninguém mexeu nele.
 */
export function hoursForKind(hours: Hours, to: UnitKind, state: { saved: boolean; touched: boolean }): Hours {
  return state.saved || state.touched ? hours : defaultHours(to);
}

/** B4-a (2026-12-10): marcar ou desmarcar 24 h não mexe na grade, que fica guardada e volta como estava. */
export const setAlwaysOpen = (hours: Hours, alwaysOpen: boolean): Hours => ({ ...hours, alwaysOpen });

/**
 * B4-a: com 24 h, a grade fica guardada mas escondida; o que estiver inválido nela (hora vazia, fim antes do início,
 * sobreposto) sai do envio, porque um campo escondido não pode travar o salvar. Sem 24 h, vai como está.
 */
export function hoursForSending(hours: Hours): Hours {
  if (!hours.alwaysOpen) return hours;
  const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
  const problems = timeProblems(hours.time);
  const time = Object.fromEntries(
    Object.entries(hours.time).map(([day, list]) => [
      day,
      (list ?? []).filter((iv, i) => HHMM.test(iv.opens) && HHMM.test(iv.closes) && !problems[intervalKey(day, i)]),
    ]),
  );
  return { ...hours, time };
}

/** B6-a: até 4 intervalos por dia. */
export const canAddInterval = (h: Time, day: DayKey) => (h[day]?.length ?? 0) < MAX_INTERVALS_PER_DAY;

const minutes = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Novo intervalo: 1 h depois do fim do último (até 4 h de duração); no dia vazio, 07:00–12:00. */
export function addInterval(h: Time, day: DayKey): Time {
  const current = h[day] ?? [];
  const last = current.at(-1);
  if (!last) return { ...h, [day]: [{ opens: "07:00", closes: "12:00" }] };
  const start = Math.min(minutes(last.closes) + 60, 23 * 60);
  const end = Math.min(start + 4 * 60, 23 * 60 + 59);
  return { ...h, [day]: [...current, { opens: hhmm(start), closes: hhmm(end) }] };
}

/** Chave do erro de um intervalo: o caminho do campo no schema da unidade (`time.<dia>.<índice>`). */
export const intervalKey = (day: string, index: number) => `time.${day}.${index}`;

/** Erros por intervalo (`intervalKey`), os mesmos que a API recusaria. */
export function timeProblems(h: Time): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [day, list] of Object.entries(h)) {
    (list ?? []).forEach((iv, i) => {
      if (iv.closes <= iv.opens) errors[intervalKey(day, i)] = "O fim deve ser depois do início.";
    });
    (list ?? []).forEach((iv, i) => {
      if (errors[intervalKey(day, i)]) return;
      const overrides = (list ?? []).some((other, j) => j < i && iv.opens < other.closes && other.opens < iv.closes);
      if (overrides) errors[intervalKey(day, i)] = "Sobrepõe outro intervalo do dia.";
    });
  }
  return errors;
}

/** "07:00 às 12:00 e 13:00 às 17:00": os intervalos do dia em ordem; vazio = fechado. */
const dayHours = (list: Interval[] | undefined) => {
  const parts = [...(list ?? [])]
    .sort((a, b) => a.opens.localeCompare(b.opens))
    .map((iv) => `${iv.opens} às ${iv.closes}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}` : (parts[0] ?? "");
};

/** "seg", "sáb e dom" ou "seg a sex": dias seguidos de `DAYS`, do índice `i` ao `j`. */
const daysName = (i: number, j: number) => {
  const first = DAYS[i]?.short;
  const last = DAYS[j]?.short;
  return j === i ? first : `${first} ${j === i + 1 ? "e" : "a"} ${last}`;
};

/**
 * Tela 2 (P5-a): a semana em grupos de dias seguidos com o mesmo horário, segunda primeiro; o dia sem intervalo diz
 * "fechada". Na 24 h (Q4), os 7 dias, um por linha, cada um "aberta o dia todo".
 */
export function weekRows(h: Time, alwaysOpen: boolean): { days: string; hours: string }[] {
  if (alwaysOpen) return DAYS.map((d) => ({ days: d.short, hours: "aberta o dia todo" }));
  const rows: { days: string; hours: string }[] = [];
  let i = 0;
  while (i < DAYS.length) {
    const text = dayHours(h[DAYS[i]?.key as DayKey]);
    let j = i;
    while (j + 1 < DAYS.length && dayHours(h[DAYS[j + 1]?.key as DayKey]) === text) j++;
    rows.push({ days: daysName(i, j), hours: text || "fechada" });
    i = j + 1;
  }
  return rows;
}

/** P5-a e texto 7: "seg a sex, 07:00 às 12:00 e 13:00 às 17:00; sáb, 08:00 às 12:00" (sem os dias fechados). */
export function timeSummary(h: Time, alwaysOpen = false): string {
  if (alwaysOpen) return "aberta 24 horas";
  const parts = weekRows(h, false)
    .filter((r) => r.hours !== "fechada")
    .map((r) => `${r.days}, ${r.hours}`);
  return parts.length > 0 ? parts.join("; ") : "Sem horário definido";
}

const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const weekday = (date: string) => WEEKDAY[new Date(`${date}T00:00Z`).getUTCDay()];
const dmy = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
const dm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/**
 * P4-a, Q1 a Q3: o horário da data especial escrito na linha, sem "aberta" ou "fechada" (a pílula mostra). O dia
 * inteiro não leva hora; o período dentro de um dia leva "das… às…"; o que vira o dia leva o começo e o fim. O "Até"
 * vai no fim ("até 31/03/2027").
 */
export function specialDateLine(d: SpecialDate): string {
  const [startDay, startHour] = [d.start.slice(0, 10), d.start.slice(11)];
  const [endDay, endHour] = [d.end.slice(0, 10), d.end.slice(11)];
  const wholeDay = startHour === "00:00" && endHour === "00:00" && endDay === nextDay(startDay);
  const oneDay = wholeDay || endDay === startDay || (endHour === "00:00" && endDay === nextDay(startDay));
  const hours = oneDay && !wholeDay ? `, das ${startHour} às ${endHour}` : "";
  const until = d.repeat !== "none" && d.until ? `, até ${dmy(d.until)}` : "";
  const body = (() => {
    switch (d.repeat) {
      case "none":
        return oneDay
          ? `${weekday(startDay)}, ${dmy(startDay)}${hours}`
          : `de ${weekday(startDay)}, ${dmy(startDay)}, ${startHour} a ${weekday(endDay)}, ${dmy(endDay)}, ${endHour}`;
      case "weekly":
      case "biweekly": {
        const every = d.repeat === "weekly" ? "toda semana" : "a cada 2 semanas";
        return oneDay
          ? `${every}, ${weekday(startDay)}${hours}`
          : `${every}, de ${weekday(startDay)} ${startHour} a ${weekday(endDay)} ${endHour}`;
      }
      case "monthly":
        return oneDay
          ? `todo mês, no dia ${Number(startDay.slice(8))}${hours}`
          : `todo mês, do dia ${Number(startDay.slice(8))} ${startHour} ao dia ${Number(endDay.slice(8))} ${endHour}`;
      case "yearly":
        return oneDay
          ? `${dm(startDay)}, todo ano${hours}`
          : `todo ano, de ${dm(startDay)} ${startHour} a ${dm(endDay)} ${endHour}`;
    }
  })();
  return body + until;
}

/**
 * Telas 2 e 4 (P1-a, P3-a): as datas que ainda aparecem, na ordem da próxima vez, com a linha escrita e o estado.
 * `index` é a posição na lista guardada (P2-a: as que sumiram continuam nela).
 */
export function specialDateRows(
  dates: SpecialDate[],
  now: number,
  timeZone: string,
): { index: number; name: string; line: string; open: boolean }[] {
  return visibleSpecialDates(dates, now, timeZone).map((d) => ({
    index: dates.indexOf(d),
    name: d.name,
    line: specialDateLine(d),
    open: d.open,
  }));
}

/**
 * Tela 4 (B6-a, decisão 2): "N de 50", contando só as que aparecem, ao lado do título; sem nenhuma, só o botão
 * (`text` nulo). `full` desliga o botão de adicionar.
 */
export function specialDatesCount(dates: SpecialDate[], now: number, timeZone: string) {
  const n = visibleSpecialDates(dates, now, timeZone).length;
  const full = n >= SPECIAL_DATES_LIMIT;
  return {
    text: n === 0 ? null : `${n} de ${SPECIAL_DATES_LIMIT}`,
    full,
    // Texto 5: o motivo do botão desligado.
    limit: full ? "Chegou ao limite de 50 datas. Remova uma para cadastrar outra." : null,
  };
}

/** Tela 2 ("Ver horários"): a semana, as datas especiais e, sem nenhuma, "Nenhuma data especial." (texto 3). */
export function hoursView(
  unit: Hours & { specialDates: SpecialDate[]; timeZone: string },
  now: number,
): { week: { days: string; hours: string }[]; dates: ReturnType<typeof specialDateRows>; empty: string | null } {
  const dates = specialDateRows(unit.specialDates, now, unit.timeZone);
  return {
    week: weekRows(unit.time, unit.alwaysOpen),
    dates,
    empty: dates.length === 0 ? "Nenhuma data especial." : null,
  };
}
