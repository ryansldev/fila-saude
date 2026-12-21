import {
  fromBands,
  instantToLocal,
  isInternal,
  localToInstant,
  type QueueMode,
  type QueueSetup,
  sessionPath,
  toBands,
} from "@fila-saude/domain";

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

const LAST = 23 * 60 + 59;

/**
 * Editar uma hora da faixa leva junto o que vem depois, como o Google Agenda em cadeia: o início leva o fim da
 * faixa (mesma duração), e o fim leva as faixas seguintes (o intervalo entre elas e a duração se mantêm). Ex.:
 * 08:00–12:00 e 13:00–17:00 com o fim da manhã em 12:30 vira 08:00–12:30 e 13:30–17:30. Faixa incompleta ou
 * invertida: muda só o campo editado. Se a cadeia não cabe no dia, o digitado vale e as outras ficam (o fim da
 * própria faixa para em 23:59); `bandsProblem` avisa na hora se sobrepôs. O digitado nunca é reescrito. A conta
 * parte sempre de `bands` como estavam antes da edição: o campo de hora avisa a cada tecla ("01:00", "14:00").
 */
export function editBand(bands: BandInput[], i: number, part: keyof BandInput, hour: string): BandInput[] {
  const only = bands.map((b, k) => (k === i ? { ...b, [part]: hour } : b));
  const band = bands[i];
  const start = band ? toMin(band.start) : null;
  const end = band ? toMin(band.end) : null;
  const typed = toMin(hour);
  if (start === null || end === null || typed === null || end <= start) return only;
  // Esta faixa invertida pelo que foi digitado (ex.: o "01:00" no meio da digitação): só o campo, como está.
  if (part === "end" && typed <= start) return only;
  // As faixas que vêm depois desta andam o mesmo tanto (as anteriores e as incompletas ficam).
  const delta = typed - (part === "start" ? start : end);
  const own = part === "start" ? { start: typed, end: end + delta } : { start, end: typed };
  const after = new Map(
    bands.flatMap((b, k) => {
      const s = toMin(b.start);
      const e = toMin(b.end);
      return k !== i && s !== null && e !== null && s >= end
        ? [[k, { start: s + delta, end: e + delta }] as const]
        : [];
    }),
  );
  const all = [own, ...after.values()];
  if (all.some((m) => m.start < 0 || m.end > LAST)) {
    // Não cabe no dia: o digitado vale e nada mais anda (o aviso das faixas mostra se sobrepôs). O início ainda
    // leva o fim da própria faixa, que para em 23:59.
    if (part === "end") return only;
    return bands.map((b, k) => (k === i ? { start: hour, end: fromMin(Math.min(own.end, LAST)) } : b));
  }
  return bands.map((b, k) => {
    const m = k === i ? own : after.get(k);
    return m ? { start: fromMin(m.start), end: fromMin(m.end) } : b;
  });
}

/** O aviso na hora, abaixo das faixas: invertida ou sobreposta (encostadas também); a incompleta ainda não avisa. */
export function bandsProblem(bands: BandInput[]): string | null {
  const typed = bands.flatMap((b) => {
    const s = toMin(b.start);
    const e = toMin(b.end);
    return s !== null && e !== null ? [{ start: s, end: e }] : [];
  });
  if (typed.some((b) => b.end <= b.start)) return "fim deve ser depois do início";
  const sorted = [...typed].sort((a, b) => a.start - b.start);
  return sorted.some((b, k) => k > 0 && b.start <= (sorted[k - 1] as { end: number }).end)
    ? "as faixas não podem se sobrepor"
    : null;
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
export function allowedVisibilities(mode: QueueMode): Visibility[] {
  return mode === "regulated" ? ["private"] : ["public", "private"];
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

const WEEKDAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const utc = (day: string) => new Date(`${day}T00:00:00Z`);

/** O dia `n` dias depois (ou antes, com `n` negativo). */
export const addDays = (day: string, n: number) => new Date(utc(day).getTime() + n * 864e5).toISOString().slice(0, 10);

/** O título do dia na lista de sessões: "Segunda-feira, 21 de dezembro de 2026". */
export function dayTitle(day: string): string {
  const d = utc(day);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** As vagas da sessão para a lista: "12 de 12" (lotada) ou "2 inscritos" (sem limite). */
export function slotsForList(s: { taken: number; slots: number | null }): { text: string; full: boolean } {
  if (s.slots === null) return { text: `${s.taken} ${s.taken === 1 ? "inscrito" : "inscritos"}`, full: false };
  return { text: `${s.taken} de ${s.slots}`, full: s.taken >= s.slots };
}

/** AAAA-MM-DD de verdade: o campo de data do navegador aceita anos com 5 ou 6 dígitos. */
export function validDay(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`));
}

/** As filas que uma sala da sessão pode chamar: a de entrada e as internas para onde ela manda. */
export function pathChoices(
  entryId: string,
  all: (QueueSetup & { active?: boolean })[],
): { id: string; label: string }[] {
  // Como na API: só as ativas entram no caminho (a de entrada vale sempre).
  const queues = all.filter((q) => q.active !== false || q.id === entryId);
  if (!queues.some((q) => q.id === entryId && !isInternal(q))) return [];
  return sessionPath(entryId, queues).map((p) => ({ id: p.id, label: queues.find((q) => q.id === p.id)?.name ?? "" }));
}
