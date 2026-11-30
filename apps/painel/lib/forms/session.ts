import { fromBands, instantToLocal, localToInstant, type ServiceMode, toBands } from "@fila-saude/domain";

export type Visibility = "public" | "private";

/** Data e hora digitadas no fuso da unidade → instante ISO (PD-26). */
export function timeForSending(data: string, hour: string, timeZone: string): string {
  return new Date(localToInstant(`${data}T${hour}`, timeZone)).toISOString();
}

export function timeForScreen(iso: string, timeZone: string): { data: string; hour: string } {
  const local = instantToLocal(Date.parse(iso), timeZone);
  return { data: local.slice(0, 10), hour: local.slice(11, 16) };
}

/** Uma faixa do horário como digitada ("08:00" às "12:00"). */
export type BandInput = { start: string; end: string };

const iso = (t: number) => new Date(t).toISOString();

/**
 * RN-SES-06 (HF1): as faixas digitadas no dia (em qualquer ordem) → as faixas em ordem, em ISO, como a API recebe.
 * Faixa incompleta, invertida ou sobreposta volta com o erro.
 */
export function bandsForSending(
  day: string,
  bands: BandInput[],
  timeZone: string,
): { ok: true; bands: { start: string; end: string }[] } | { ok: false; error: string } {
  if (bands.some((b) => !b.start || !b.end)) return { ok: false, error: "preencha o início e o fim de cada horário" };
  const at = (hour: string) => localToInstant(`${day}T${hour}`, timeZone);
  let typed: { start: number; end: number }[];
  try {
    typed = bands.map((b) => ({ start: at(b.start), end: at(b.end) }));
  } catch {
    // Hora fora de "HH:mm" (ex.: "08:00:00" de um navegador): o erro vai para o campo, não some no envio.
    return { ok: false, error: "horário inválido" };
  }
  const r = fromBands(typed);
  if (!r.ok) return r;
  return {
    ok: true,
    bands: toBands(r.start, r.end, r.breaks).map((b) => ({ start: iso(b.start), end: iso(b.end) })),
  };
}

/** As faixas da sessão para a lista: ["08:00–12:00", "13:00–17:00"]. */
export function bandsText(s: SavedTime, timeZone: string) {
  return bandsForScreen(s, timeZone).map((b) => `${b.start}–${b.end}`);
}

const HOUR = /^([01]\d|2[0-3]):([0-5]\d)$/;
const toMin = (h: string) => {
  const m = HOUR.exec(h);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const fromMin = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Mudar o início da faixa leva o fim junto, mantendo a duração (12:00–13:00 → 12:30–13:30); o fim para em 23:59. */
export function withStart(band: BandInput, start: string): BandInput {
  const before = toMin(band.start);
  const end = toMin(band.end);
  const after = toMin(start);
  if (before === null || end === null || after === null || end <= before) return { ...band, start };
  return { start, end: fromMin(Math.min(after + (end - before), 23 * 60 + 59)) };
}

type SavedTime = { start: string; end: string; breaks: { start: string; end: string }[] };

/** As faixas gravadas da sessão, em ISO e em ordem, como a API recebe. */
function savedBands(s: SavedTime) {
  const breaks = s.breaks.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }));
  return toBands(Date.parse(s.start), Date.parse(s.end), breaks).map((b) => ({ start: iso(b.start), end: iso(b.end) }));
}

/** HF3: as faixas da sessão gravada para o formulário de edição ("08:00" às "12:00"). */
export function bandsForScreen(s: SavedTime, timeZone: string): BandInput[] {
  return savedBands(s).map((b) => ({
    start: timeForScreen(b.start, timeZone).hour,
    end: timeForScreen(b.end, timeZone).hour,
  }));
}

/** HF3: as faixas do formulário são o horário já gravado, no minuto (sem mudança, não vai o horário). */
export function sameBands(bands: BandInput[], s: SavedTime, timeZone: string): boolean {
  return JSON.stringify(bands) === JSON.stringify(bandsForScreen(s, timeZone));
}

/** RN-PUB-03: privada perde a dispensa. */
export function adjustVisibility(
  current: { visibility: Visibility; waivesPreRegistration: boolean },
  to: Visibility,
): { visibility: Visibility; waivesPreRegistration: boolean } {
  return { visibility: to, waivesPreRegistration: to === "public" ? current.waivesPreRegistration : false };
}

/** Serviço regulado só tem sessão privada. */
export function allowedVisibilities(mode: ServiceMode): Visibility[] {
  return mode === "regulated" ? ["private"] : ["public", "private"];
}

export function serviceStations<E extends { services: string[] }>(stations: E[], serviceId: string): E[] {
  return stations.filter((e) => e.services.includes(serviceId));
}

/** Hoje (AAAA-MM-DD) no fuso da unidade. */
export function todayInTimeZone(timeZone: string, now = Date.now()): string {
  return instantToLocal(now, timeZone).slice(0, 10);
}

/** Intervalo [00:00 do dia, 00:00 do dia seguinte) no fuso, em ISO. */
function dayInterval(data: string, timeZone: string): { from: string; until: string } {
  const [a, m, d] = data.split("-").map(Number) as [number, number, number];
  const following = new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
  return { from: timeForSending(data, "00:00", timeZone), until: timeForSending(following, "00:00", timeZone) };
}

/** A lista de sessões da unidade no dia (no fuso dela). */
export function sessionsOfDayPath(unitId: string, day: string, timeZone: string): string {
  const { from, until } = dayInterval(day, timeZone);
  return `/v1/panel/units/${unitId}/sessions?from=${encodeURIComponent(from)}&until=${encodeURIComponent(until)}`;
}

/** Vagas digitadas: vazio = sem limite; senão inteiro ≥ 1 (antes "1,5" ou "dez" viravam sem limite). */
export function readSlots(text: string): { ok: true; slots: number | null } | { ok: false; error: string } {
  const t = text.trim();
  if (!t) return { ok: true, slots: null };
  if (!/^\d+$/.test(t) || Number(t) < 1)
    return { ok: false, error: "Use um número inteiro (1 ou mais), ou deixe vazio." };
  return { ok: true, slots: Number(t) };
}

/** AAAA-MM-DD de verdade: o campo de data do navegador aceita anos com 5 ou 6 dígitos. */
export function validDay(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`));
}
