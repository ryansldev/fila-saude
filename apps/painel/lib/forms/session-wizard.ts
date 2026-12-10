import {
  type Channel,
  instantToLocal,
  localToInstant,
  type QueueSetup,
  sessionFit,
  sessionMode,
  type UnitHours,
} from "@fila-saude/domain";
import type { Session, SessionInput } from "@fila-saude/schemas/session";
import { type BandInput, bandsForScreen, bandsForSending, bandsProblem, pathChoices, type Visibility } from "./session";

export type SessionStep = "queue" | "when" | "rooms" | "slots" | "access" | "summary";

export const SESSION_STEP_LABEL: Record<SessionStep, string> = {
  queue: "Qual fila abre?",
  when: "Quando?",
  rooms: "Quais salas chamam?",
  slots: "Quantas pessoas esta sessão atende?",
  access: "Como se consegue vaga pelo app?",
  summary: "Tudo certo?",
};

/** As respostas de "abrir a sessão" (painel-sessao.md), antes de virar o corpo da API. */
export type SessionDraft = {
  queueId: string;
  bands: BandInput[];
  /** As salas de cada fila do caminho. */
  rooms: Record<string, string[]>;
  /** As vagas de cada caminho de chegada. */
  slots: Partial<Record<Channel, number>>;
  /** Pública: inscrição direta pelo app; privada: lista de espera (o agendador encaixa). */
  visibility: Visibility;
  waivesPreRegistration: boolean;
};

export const EMPTY_SESSION: SessionDraft = {
  queueId: "",
  bands: [{ start: "08:00", end: "12:00" }],
  rooms: {},
  slots: {},
  visibility: "public",
  waivesPreRegistration: false,
};

const takesApp = (queue: QueueSetup | undefined) => queue !== undefined && sessionMode(queue.channels) !== "regulated";

/** As perguntas, na ordem: a vaga pelo app só quando o app é caminho da fila. */
export function sessionSteps(queue: QueueSetup | undefined): SessionStep[] {
  return ["queue", "when", "rooms", "slots", ...(takesApp(queue) ? (["access"] as const) : []), "summary"];
}

/** Os caminhos com vagas nesta sessão: quem vem encaminhado já tem a vaga da fila de onde veio. */
export const slotChannels = (queue: QueueSetup): Channel[] =>
  queue.channels.map((c) => c.channel).filter((c) => c !== "forward");

export const totalSlots = (d: SessionDraft): number => Object.values(d.slots).reduce((n, v) => n + (v ?? 0), 0);

/** A última sessão da fila que já começou (sem as canceladas): o resumo começa por ela. */
export function lastSessionOf(queueId: string, sessions: Session[], now: number): Session | undefined {
  return sessions
    .filter((s) => s.queueId === queueId && s.state !== "cancelled" && Date.parse(s.start) <= now)
    .sort((a, b) => Date.parse(b.start) - Date.parse(a.start))[0];
}

/**
 * A sessão gravada como respostas: o mesmo horário, as mesmas salas por fila, as vagas e o app. Só o que ainda vale:
 * as filas do caminho de hoje, as salas ativas e os caminhos de chegada que a fila tem (o resto não teria onde mudar).
 */
export function draftFromSession(
  s: Session,
  timeZone: string,
  now: { queues: QueueSetup[]; roomIds: string[] },
): SessionDraft {
  const inPath = new Set(pathChoices(s.queueId, now.queues).map((p) => p.id));
  const rooms: Record<string, string[]> = {};
  for (const r of s.rooms)
    if (inPath.has(r.queueId) && now.roomIds.includes(r.roomId))
      rooms[r.queueId] = [...(rooms[r.queueId] ?? []), r.roomId];
  const queue = now.queues.find((q) => q.id === s.queueId);
  const channels = queue ? slotChannels(queue) : [];
  const bySlot = Object.keys(s.channelSlots).length > 0;
  const first = channels[0];
  // Sessão antiga sem vagas por caminho: o total fica no primeiro caminho (ajusta-se na pergunta das vagas).
  const slots: SessionDraft["slots"] = bySlot
    ? Object.fromEntries(Object.entries(s.channelSlots).filter(([c]) => channels.includes(c as Channel)))
    : s.slots !== null && first
      ? { [first]: s.slots }
      : {};
  return {
    queueId: s.queueId,
    bands: bandsForScreen(s, timeZone),
    rooms,
    slots,
    visibility: s.visibility,
    waivesPreRegistration: s.waivesPreRegistration,
  };
}

/** A sala apagada e o porquê: já noutra fila do caminho, ou ocupada noutra sessão no mesmo horário. */
export function roomStatus(
  roomId: string,
  queueId: string,
  d: SessionDraft,
  busy: string[],
  names: Map<string, string>,
): { free: true } | { free: false; why: string } {
  const elsewhere = Object.entries(d.rooms).find(([q, ids]) => q !== queueId && ids.includes(roomId));
  if (elsewhere) return { free: false, why: `na ${names.get(elsewhere[0]) ?? "outra fila"}` };
  if (busy.includes(roomId)) return { free: false, why: "ocupada" };
  return { free: true };
}

/**
 * As salas das sessões do dia (não canceladas) que cruzam o horário, de ponta a ponta como a API confere
 * (o intervalo conta, SL10). `except`: a própria sessão, na edição.
 */
export function busyRoomsAt(
  sessions: Session[],
  day: string,
  bands: BandInput[],
  timeZone: string,
  except: string | null,
): string[] {
  const valid = bands.filter((b) => b.start && b.end);
  if (valid.length === 0) return [];
  let start: number;
  let end: number;
  try {
    start = Math.min(...valid.map((b) => localToInstant(`${day}T${b.start}`, timeZone)));
    end = Math.max(...valid.map((b) => localToInstant(`${day}T${b.end}`, timeZone)));
  } catch {
    return [];
  }
  const ids = sessions
    .filter((s) => s.id !== except && s.state !== "cancelled" && s.state !== "closed")
    .filter((s) => Date.parse(s.start) < end && Date.parse(s.end) > start)
    .flatMap((s) => s.rooms.map((r) => r.roomId));
  return [...new Set(ids)];
}

/** O que falta para continuar nesta pergunta (`null`: pode seguir). */
export function sessionStepProblem(
  step: SessionStep,
  d: SessionDraft,
  path: { id: string; label: string }[],
): string | null {
  if (step === "queue" && !d.queueId) return "escolha a fila";
  if (step === "when") {
    if (d.bands.length === 0 || d.bands.some((b) => !b.start || !b.end)) return "preencha o início e o fim";
    return bandsProblem(d.bands);
  }
  if (step === "rooms") {
    const missing = path.find((p) => (d.rooms[p.id] ?? []).length === 0);
    if (missing) return `inclua uma sala de ${missing.label}`;
  }
  if (step === "slots" && totalSlots(d) < 1) return "ao menos 1 pessoa";
  return null;
}

/** O corpo da API: as faixas no fuso da unidade, uma linha por sala, o total e as vagas de cada caminho. */
export function sessionBody(
  d: SessionDraft,
  day: string,
  timeZone: string,
  queues: QueueSetup[],
): { ok: true; body: SessionInput } | { ok: false; error: string } {
  const time = bandsForSending(day, d.bands, timeZone);
  if (!time.ok) return time;
  const queue = queues.find((q) => q.id === d.queueId);
  const app = takesApp(queue);
  const visibility: Visibility = app ? d.visibility : "private";
  const channelSlots = Object.fromEntries(Object.entries(d.slots).filter(([, n]) => (n ?? 0) > 0));
  return {
    ok: true,
    body: {
      queueId: d.queueId,
      bands: time.bands,
      slots: totalSlots(d),
      visibility,
      waivesPreRegistration: visibility === "public" && d.waivesPreRegistration,
      professional: null,
      rooms: Object.entries(d.rooms).flatMap(([queueId, ids]) => ids.map((roomId) => ({ roomId, queueId }))),
      channelSlots,
    },
  };
}

/** "seg, 30/11": o dia da sessão no fuso da unidade, para a última sessão e o resumo. */
export function shortDay(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday").replace(".", "")}, ${get("day")}/${get("month")}`;
}

/**
 * O dia da sessão preenchida: o próximo com o mesmo dia da semana da última, a partir de `today` (AAAA-MM-DD); hoje
 * só se o horário dela ainda não acabou agora.
 */
export function nextDayLike(
  last: { start: string; end: string },
  today: string,
  timeZone: string,
  now: number,
): string {
  const weekday = (iso: string) =>
    new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(new Date(iso));
  const want = weekday(last.start);
  // Quanto a sessão durou: o fim de hoje é o início de hoje mais isso (vale para a que passa da meia-noite).
  const startHour = instantToLocal(Date.parse(last.start), timeZone).slice(11, 16);
  const length = Date.parse(last.end) - Date.parse(last.start);
  const base = Date.parse(`${today}T15:00:00.000Z`);
  for (let i = 0; i < 14; i++) {
    const day = new Date(base + i * 864e5).toISOString().slice(0, 10);
    if (weekday(`${day}T15:00:00.000Z`) !== want) continue;
    if (day === today && localToInstant(`${day}T${startHour}`, timeZone) + length <= now) continue;
    return day;
  }
  return today;
}

/**
 * Decisão 1 (textos 1 e 2, e o começo antes de abrir, 2026-12-10): o aviso do resumo quando a sessão fica fora do
 * horário da unidade. Nulo dentro do horário, sem a unidade ou com as horas incompletas. Só avisa: nada bloqueia.
 */
export function sessionWarning(unit: UnitHours | null, day: string, bands: BandInput[]): string | null {
  if (!unit) return null;
  const time = bandsForSending(day, bands, unit.timeZone);
  if (!time.ok) return null;
  const fit = sessionFit(
    unit,
    time.bands.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })),
  );
  const hour = (instant: number) => instantToLocal(instant, unit.timeZone).slice(11, 16);
  if (fit.fit === "outside")
    return "A unidade está fechada nesse horário. A sessão pode ser aberta mesmo assim, e os pacientes conseguem se inscrever.";
  if (fit.fit === "inside") return null;
  if (fit.closesAt !== null)
    return `A unidade fecha às ${hour(fit.closesAt)}, antes do fim da sessão. A sessão pode ser aberta mesmo assim.`;
  if (fit.opensAt !== null)
    return `A unidade abre às ${hour(fit.opensAt)}, depois do começo da sessão. A sessão pode ser aberta mesmo assim.`;
  return null;
}

/** Decisão 1: com o aviso, o botão do resumo vira "Abrir mesmo assim". */
export const summaryButton = (warning: string | null) => (warning ? "Abrir mesmo assim" : "Criar sessão");
