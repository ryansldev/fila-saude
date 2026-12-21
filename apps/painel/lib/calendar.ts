import { instantToLocal } from "@fila-saude/domain";
import { dayInterval } from "@/lib/forms/session";

// A agenda de Sessões (como o Google Agenda): a semana de domingo a sábado, com cada faixa da sessão como um bloco.

const MONTHS = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const WEEKDAYS = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];

const parse = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
};

/** O dia `n` dias depois (ou antes, com `n` negativo). */
export const addDays = (day: string, n: number) =>
  new Date(parse(day).getTime() + n * 864e5).toISOString().slice(0, 10);

/** Os 7 dias da semana do dia, de domingo a sábado. */
export function weekOf(day: string): string[] {
  const sunday = addDays(day, -parse(day).getUTCDay());
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
}

/** O cabeçalho de cada coluna: "seg." e o dia do mês. */
export const dayLabel = (day: string) => ({
  weekday: WEEKDAYS[parse(day).getUTCDay()] ?? "",
  date: parse(day).getUTCDate(),
});

/** O título da semana: "21 – 27 de dez. de 2026"; virando o mês ou o ano, cada ponta com o seu. */
export function weekTitle(days: string[]): string {
  const a = parse(days[0] ?? ""),
    b = parse(days.at(-1) ?? "");
  const month = (d: Date) => MONTHS[d.getUTCMonth()];
  if (a.getUTCFullYear() !== b.getUTCFullYear())
    return `${a.getUTCDate()} de ${month(a)} de ${a.getUTCFullYear()} – ${b.getUTCDate()} de ${month(b)} de ${b.getUTCFullYear()}`;
  if (a.getUTCMonth() !== b.getUTCMonth())
    return `${a.getUTCDate()} de ${month(a)} – ${b.getUTCDate()} de ${month(b)} de ${b.getUTCFullYear()}`;
  return `${a.getUTCDate()} – ${b.getUTCDate()} de ${month(b)} de ${b.getUTCFullYear()}`;
}

/** As sessões da unidade na semana inteira (no fuso dela). */
export function sessionsOfWeekPath(unitId: string, days: string[], timeZone: string): string {
  const from = dayInterval(days[0] ?? "", timeZone).from;
  const until = dayInterval(days.at(-1) ?? "", timeZone).until;
  return `/v1/panel/units/${unitId}/sessions?from=${encodeURIComponent(from)}&until=${encodeURIComponent(until)}`;
}

export type Block = { id: string; start: number; end: number; lane: number; lanes: number };

const minutes = (local: string) => Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));

/** Agora, em minutos desde a meia-noite no fuso da unidade (a linha de "agora" na agenda). */
export const nowMinutes = (timeZone: string, now = Date.now()) => minutes(instantToLocal(now, timeZone));

/**
 * Os blocos de cada dia, em minutos desde a meia-noite no fuso: uma faixa da sessão vira um bloco (o almoço fica
 * vazio). Blocos que se cruzam dividem a largura do dia, lado a lado, como no Google Agenda.
 */
export function calendarBlocks(
  sessions: { id: string; bands: { start: string; end: string }[] }[],
  days: string[],
  timeZone: string,
): Map<string, Block[]> {
  const byDay = new Map<string, Omit<Block, "lane" | "lanes">[]>(days.map((d) => [d, []]));
  for (const s of sessions)
    for (const b of s.bands) {
      const start = instantToLocal(Date.parse(b.start), timeZone);
      const end = instantToLocal(Date.parse(b.end), timeZone);
      const day = start.slice(0, 10);
      // A faixa que passa da meia-noite termina no fim do dia na agenda.
      const endMin = end.slice(0, 10) === day ? minutes(end) : 24 * 60;
      byDay.get(day)?.push({ id: s.id, start: minutes(start), end: endMin });
    }
  const out = new Map<string, Block[]>();
  for (const [day, list] of byDay) {
    const sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end);
    const placed: Block[] = [];
    // Um grupo é uma sequência de blocos que se cruzam; cada um vai na primeira raia livre do grupo.
    let group: Block[] = [];
    let groupEnd = -1;
    const close = () => {
      const lanes = Math.max(0, ...group.map((g) => g.lane)) + 1;
      for (const g of group) g.lanes = lanes;
      placed.push(...group);
      group = [];
    };
    for (const b of sorted) {
      if (b.start >= groupEnd && group.length > 0) close();
      const busy = new Set(group.filter((g) => g.end > b.start).map((g) => g.lane));
      let lane = 0;
      while (busy.has(lane)) lane++;
      group.push({ ...b, lane, lanes: 1 });
      groupEnd = Math.max(groupEnd, b.end);
    }
    if (group.length > 0) close();
    out.set(day, placed);
  }
  return out;
}

/** As horas que a agenda mostra: das 7h às 19h, ou mais, se alguma sessão sai disso. */
export function hourRange(blocks: Map<string, Block[]>): { first: number; last: number } {
  const all = [...blocks.values()].flat();
  const first = Math.min(7, ...all.map((b) => Math.floor(b.start / 60)));
  const last = Math.max(19, ...all.map((b) => Math.ceil(b.end / 60)));
  return { first, last };
}
