import {
  type Action,
  can,
  instantToLocal,
  normalizePreRegistrationCode,
  type ScopedPermission,
  type SessionState,
} from "@fila-saude/domain";
import type { Relationship, TodayRoom } from "@fila-saude/schemas/queue";
import { accessInUnit } from "@/lib/navigation";

/** Botões de Atendimentos do dia pela matriz, só com as permissões que valem na unidade (PD-38); a API confere de novo. */
export function queueActions(access: ScopedPermission[], unitId: string, sessionState: SessionState) {
  const list = accessInUnit(access, unitId).map((p) => p.permission);
  const p = (a: Action) => can(list, a);
  return {
    open: sessionState === "planned" && p("open_cancel_close_session"),
    close: sessionState === "open" && p("open_cancel_close_session"),
    attendance: sessionState === "open" && p("verify_and_mark_attendance"),
  };
}

const LABELS: Record<string, string> = {
  remote: "A caminho",
  present: "Na unidade",
  called: "Chamado",
  done_in_queue: "Atendido",
  left_queue: "Saiu da fila",
  reassigned: "Remanejado",
};

const stateLabel = (state: string): string => LABELS[state] ?? state;

/** Tempo desde a chamada (a tolerância é só um contador, AD-006). */
export function stopwatch(since: string, now: number): string {
  const s = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const AND = new Intl.ListFormat("pt-BR");
const PENDING_CHECKS: Record<string, string> = {
  account: "a conta",
  attended_person: "a pessoa atendida",
  pre_registration: "o pré-cadastro",
  priority: "a prioridade",
};

/** O que comparar com o documento, cada dado com o seu rótulo: nascimento e CPF mascarado. */
export function documentFacts(d: { birthDate: string; cpf: string | null }): [string, string][] {
  const [y, m, day] = d.birthDate.split("-");
  return [
    ["Nascimento", `${day}/${m}/${y}`],
    ["CPF", d.cpf ?? "Não informado"],
  ];
}

type ItemWithState = { ticket: string; state: string; pendingChecks: string[] };

/**
 * Atendimentos do dia por situação, na ordem em que a equipe age: quem precisa da recepção, quem foi chamado,
 * quem está na unidade, quem está a caminho e, por último, quem já saiu. Dentro de cada grupo, pela senha.
 */
export function groupQueue<T extends ItemWithState>(items: T[]) {
  const byTicket = (l: T[]) => [...l].sort((a, b) => a.ticket.localeCompare(b.ticket));
  return {
    reception: byTicket(items.filter((i) => i.state === "remote" && i.pendingChecks.length > 0)),
    called: byTicket(items.filter((i) => i.state === "called")),
    inUnit: byTicket(items.filter((i) => i.state === "present")),
    onTheWay: byTicket(items.filter((i) => i.state === "remote" && i.pendingChecks.length === 0)),
    closed: byTicket(items.filter((i) => !["remote", "present", "called"].includes(i.state))),
  };
}

/** Onde a pessoa está, para o filtro da lista: as contagens somam "todos" sem quem já saiu. */
export type Place = "all" | "check" | "unit" | "home" | "gone";

/**
 * A lista por lugar. Na unidade, os chamados primeiro e, em cada parte, quem espera há mais tempo; não é a ordem da
 * chamada, que também olha prioridade e risco.
 */
export function queueByPlace<T extends ItemWithState & { since: string | null }>(items: T[]): Record<Place, T[]> {
  const g = groupQueue(items);
  // Sem hora (dia antigo), no fim; empate segue a senha.
  const longest = (l: T[]) => l.toSorted((a, b) => (a.since ?? "9").localeCompare(b.since ?? "9"));
  const unit = [...longest(g.called), ...longest(g.inUnit)];
  return {
    all: [...g.reception, ...unit, ...g.onTheWay],
    check: g.reception,
    unit,
    home: g.onTheWay,
    gone: g.closed,
  };
}

/** Os números do topo: quantos esperam na unidade, a espera média e a maior, em minutos (`null` sem ninguém). */
export function waitNumbers(items: { state: string; since: string | null }[], now: number) {
  const present = items.filter((i) => i.state === "present");
  const waits = present.flatMap((i) => (i.since ? [minutesSince(i.since, now)] : []));
  const total = waits.reduce((n, w) => n + w, 0);
  return {
    waiting: present.length,
    average: waits.length ? Math.round(total / waits.length) : null,
    longest: waits.length ? Math.max(...waits) : null,
  };
}

/** A pílula da situação: a palavra, a sala de quem foi chamado e a cor, que só reforça. */
export function situation(i: { state: string; pendingChecks: string[]; room: string | null }) {
  if (i.state === "called") return { label: "Chamado", detail: i.room, tone: "success" as const };
  if (i.state === "present") return { label: "Esperando", detail: null, tone: "neutral" as const };
  if (i.state === "remote" && i.pendingChecks.length > 0)
    return { label: "Para conferir", detail: null, tone: "warning" as const };
  return { label: i.state === "remote" ? "Em casa" : stateLabel(i.state), detail: null, tone: "outline" as const };
}

/** O ID do pré-cadastro que a recepção ainda vai conferir quando a pessoa chegar (AD-111); `null` se não falta. */
export const preRegistrationToCheck = (i: {
  state: string;
  preRegistration: { code: string; state: string } | null;
}): string | null => (i.state === "remote" && i.preRegistration?.state === "sent" ? i.preRegistration.code : null);

/** Já está na unidade, ou já foi atendida, e o documento ainda não foi conferido (AD-112). */
export const documentToCheck = (i: {
  state: string;
  preRegistration: { code: string; state: string } | null;
}): string | null => (i.state !== "remote" && i.preRegistration?.state === "sent" ? i.preRegistration.code : null);

/**
 * Quem está na fila com esse ID e falta conferir, numa sessão aberta: a recepção confere ali, e a presença já fica
 * marcada. Só pelo pré-cadastro, a pessoa continuaria "em casa" e não seria chamada.
 */
export function entryByCode<
  T extends { state: string; sessionId: string; preRegistration: { code: string; state: string } | null },
>(items: T[], sessions: { id: string; state: string }[], text: string): T | null {
  const code = normalizePreRegistrationCode(text);
  const open = new Set(sessions.filter((s) => s.state === "open").map((s) => s.id));
  return (code && items.find((i) => open.has(i.sessionId) && preRegistrationToCheck(i) === code)) || null;
}

/** O que cada sala faz agora, para a recepção: a senha, nunca o nome. */
export function roomText(r: Pick<TodayRoom, "state" | "ticket" | "until">, timeZone: string) {
  if (r.state === "serving") return { text: `Com ${r.ticket}`, tone: "success" as const };
  if (r.state === "ready") return { text: "Livre para chamar", tone: "success" as const };
  if (r.state === "empty") return { text: "Vazia", tone: "neutral" as const };
  const until = r.until && instantToLocal(Date.parse(r.until), timeZone).slice(11, 16);
  return { text: until ? `Pausa até ${until}` : "Em pausa", tone: "warning" as const };
}

// ---------------------------------------------------------------------------------------------
// Atendimentos do dia, caminho C (design system): a unidade inteira, com busca e pílulas por serviço.

const withoutAccents = (t: string) =>
  t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const onlyLettersAndNumbers = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
const LOOKS_LIKE_PASSWORD = /^[a-z]{1,3}-?\d+$/i;

/**
 * Busca do balcão, na hora e sem ir à API: nome (sem acento nem maiúscula), senha (com ou sem hífen)
 * e CPF — com os 11 dígitos do documento, compara os 6 do meio, que é o que o CPF mascarado mostra.
 */
export function searchQueue<T extends { name: string; ticket: string; document: { cpf: string | null } | null }>(
  items: T[],
  term: string,
): T[] {
  const t = term.trim();
  if (!t) return items;
  const digits = t.replace(/\D/g, "");
  if (digits.length === 11) {
    const middle = digits.slice(3, 9);
    return items.filter((i) => (i.document?.cpf ?? "").replace(/\D/g, "") === middle);
  }
  if (LOOKS_LIKE_PASSWORD.test(t)) {
    const ticket = onlyLettersAndNumbers(t);
    return items.filter((i) => onlyLettersAndNumbers(i.ticket).includes(ticket));
  }
  const name = withoutAccents(t);
  return items.filter((i) => withoutAccents(i.name).includes(name));
}

/** Minutos inteiros desde `iso` (para baixo; nunca negativo, se o relógio do servidor estiver adiantado). */
export function minutesSince(iso: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
}

export type RowContext = { text: string; time: string | null; tone: "neutral" | "alert" | "called" };

/**
 * O que a linha diz da pessoa, em partes separadas (sem "Info · Info · Info"): a situação, há quanto
 * tempo (quando se sabe) e o tom. O serviço a linha mostra à parte.
 */
export function rowContext(
  i: { state: string; stage: string; pendingChecks: string[]; since: string | null; room: string | null },
  now: number,
): RowContext {
  const minutes = i.since ? minutesSince(i.since, now) : null;
  const time = minutes === null ? null : minutes === 0 ? "agora" : `há ${minutes} min`;
  if (i.state === "called") return { text: i.room ? `chamado para ${i.room}` : "chamado", time, tone: "called" };
  if (i.state === "present")
    return { text: i.stage === "triage" ? "esperando a triagem" : "esperando o atendimento", time, tone: "neutral" };
  if (i.state === "remote" && i.pendingChecks.length > 0)
    return {
      text: `conferir ${AND.format(i.pendingChecks.map((p) => PENDING_CHECKS[p] ?? p))}`,
      time: null,
      tone: "alert",
    };
  if (i.state === "remote") return { text: "em casa", time: null, tone: "neutral" };
  return { text: stateLabel(i.state).toLowerCase(), time: null, tone: "neutral" };
}

/** A pílula de uma sessão de hoje: o serviço e, ao lado, quantos na fila ou quando abre. */
export function sessionPill(
  s: { queue: string; state: string; start: string; counts: { inQueue: number } },
  timeZone: string,
): { label: string; detail: string; disabled: boolean } {
  const detail =
    s.state === "planned"
      ? `abre às ${instantToLocal(Date.parse(s.start), timeZone).slice(11, 16)}`
      : s.state === "closed"
        ? "encerrada"
        : s.state === "cancelled"
          ? "cancelada"
          : String(s.counts.inQueue);
  return { label: s.queue, detail, disabled: s.state === "cancelled" };
}

/** O filtro guardado no navegador só vale se a sessão ainda está entre as de hoje; senão, "todas". */
export function validFilter(stored: string | null, sessions: { id: string }[]): string {
  return stored && sessions.some((s) => s.id === stored) ? stored : "todas";
}

/**
 * O que Atendimentos do dia diz quando não há ninguém: antes de abrir, quando abre e quantos já se
 * inscreveram (e, para quem abre a sessão, como abrir); aberta, que ainda não chegou ninguém.
 */
export function emptyQueue(
  sessions: { state: string; taken: number; start: string }[],
  timeZone: string,
  canOpen: boolean,
): string {
  // Só sessões que não recebem mais ninguém: o vazio não convida a se inscrever.
  if (sessions.length > 0 && sessions.every((s) => s.state === "cancelled")) return "Sessão cancelada.";
  if (sessions.length > 0 && sessions.every((s) => s.state === "closed" || s.state === "cancelled"))
    return "Sessão encerrada. Ninguém ficou na fila.";
  const planned = sessions.filter((s) => s.state === "planned");
  if (planned.length === 0 || planned.length < sessions.filter((s) => s.state !== "cancelled").length)
    return "Ninguém na fila ainda. Quem se inscrever pelo app aparece aqui.";
  const first = [...planned].sort((a, b) => a.start.localeCompare(b.start))[0] as (typeof planned)[number];
  const hour = instantToLocal(Date.parse(first.start), timeZone).slice(11, 16);
  const signedUp = planned.reduce((n, s) => n + s.taken, 0);
  const howToOpen = canOpen ? " Escolha o serviço acima para abrir a sessão." : "";
  return `A fila abre às ${hour}. Inscritos até agora: ${signedUp}.${howToOpen}`;
}

const RELATIONSHIP: Record<Relationship, string> = {
  legal_guardian: "responsável legal",
  caregiver: "cuida no dia a dia",
  family_or_friend: "família ou amigo",
};

/** Quem inscreveu outra pessoa (2026-11-16): a pílula da linha, sem gênero ("por Bruno (responsável legal)"). */
export function guardianText(r: { name: string; relationship: Relationship | null } | null) {
  if (!r) return null;
  if (!r.relationship) return { text: `por ${r.name}`, label: `inscrição feita por ${r.name}` };
  return {
    text: `por ${r.name} (${RELATIONSHIP[r.relationship]})`,
    label: `inscrição feita por ${r.name}, ${RELATIONSHIP[r.relationship]}`,
  };
}
