import {
  type HoursLine,
  hoursNow,
  instantToLocal,
  nextSevenDays,
  type Period,
  type UnitHours,
} from "@fila-saude/domain";

const DAY_MS = 86_400_000;
const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "2026-12-28" → "seg, 28" (tela 7). */
const dayName = (day: string) => `${WEEKDAY[new Date(`${day}T00:00Z`).getUTCDay()]}, ${day.slice(8, 10)}`;
const local = (instant: number, timeZone: string) => {
  const t = instantToLocal(instant, timeZone);
  return { day: t.slice(0, 10), hour: t.slice(11, 16) };
};
/** "às 12:00" no mesmo dia; "seg, 11, às 17:00" em outro. */
const when = (instant: number, today: string, timeZone: string) => {
  const { day, hour } = local(instant, timeZone);
  return day === today ? `às ${hour}` : `${dayName(day)}, às ${hour}`;
};
const periods = (list: Period[], timeZone: string) => {
  const parts = list.map((p) => `${local(p.start, timeZone).hour} às ${local(p.end, timeZone).hour}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}` : (parts[0] ?? "");
};

/**
 * 21, 3c e textos 4 e 7: o cartão da página da unidade. Aberta: quando fecha ("fecha às 12:00", ou o dia, se for
 * outro); a 24 h diz "aberta 24 horas", a não ser que feche nas próximas 24 horas (2026-12-10). Fechada: quando abre, ou "não abre nos
 * próximos 7 dias".
 */
export function hoursCard(
  unit: UnitHours,
  now: number,
): { openNow: boolean; status: "aberta agora" | "fechada agora"; detail: string | null } {
  const today = local(now, unit.timeZone).day;
  const h = hoursNow(unit, now);
  if (h.openNow) {
    // 2026-12-10: a 24 h diz quando fecha se fecha nas próximas 24 horas.
    const closesSoon = h.closesAt !== null && h.closesAt - now <= DAY_MS;
    const open = { openNow: true, status: "aberta agora" } as const;
    if (unit.alwaysOpen && !closesSoon) return { ...open, detail: "aberta 24 horas" };
    return { ...open, detail: h.closesAt === null ? null : `fecha ${when(h.closesAt, today, unit.timeZone)}` };
  }
  const closed = { openNow: false, status: "fechada agora" } as const;
  if (h.opensAt === null) return { ...closed, detail: "não abre nos próximos 7 dias" };
  return { ...closed, detail: `abre ${when(h.opensAt, today, unit.timeZone)}` };
}

/** Uma linha dos 7 dias: o dia ("hoje", "sex, 25"; nulo no plantão), o horário e o nome da data que muda o dia. */
export type HoursRow = { label: string | null; hours: string; note: string | null; today: boolean; different: boolean };

/**
 * 21, decisão 3, 3b e texto 8: as linhas dos próximos 7 dias. O plantão que vira a noite é uma linha só ("de sex, 08,
 * às 19:00 até seg, 11, às 07:00"; já começado, só "até…"). Na 24 h, o dia diz "aberta o dia todo" ou "fechada das…";
 * nas outras, os horários abertos, ou "fechada" (também na 24 h com o dia inteiro fechado, 2026-12-10).
 */
export function hoursLines(unit: UnitHours, now: number): HoursRow[] {
  const today = local(now, unit.timeZone).day;
  return nextSevenDays(unit, now).map((line: HoursLine): HoursRow => {
    if (line.kind === "period") {
      const end = `${dayName(local(line.end, unit.timeZone).day)}, às ${local(line.end, unit.timeZone).hour}`;
      const start = `${dayName(local(line.start, unit.timeZone).day)}, às ${local(line.start, unit.timeZone).hour}`;
      return {
        label: null,
        hours: line.started ? `até ${end}` : `de ${start} até ${end}`,
        note: line.name,
        today: line.started,
        different: true,
      };
    }
    const hours =
      unit.alwaysOpen && line.closed.length === 0
        ? "aberta o dia todo"
        : unit.alwaysOpen && line.open.length > 0
          ? `fechada das ${line.closed.map((p) => periods([p], unit.timeZone)).join(" e das ")}`
          : line.open.length > 0
            ? periods(line.open, unit.timeZone)
            : "fechada";
    const note = line.names.length > 0 ? line.names.join(", ") : null;
    const isToday = line.day === today;
    return { label: isToday ? "hoje" : dayName(line.day), hours, note, today: isToday, different: note !== null };
  });
}
