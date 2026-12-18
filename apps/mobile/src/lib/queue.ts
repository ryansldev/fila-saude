import type { MyEntry } from "@fila-saude/schemas/queue";
import type { Tone } from "@/components/ui";
import { canCheckIn, outsideBadge, type Situation } from "./texts";
import { ticketCardFor } from "./today";

export type DayPath = { done: string[]; next: { title: string; detail: string }[] };

const WITHOUT_PATH: Situation["kind"][] = ["cancelled", "left", "referred", "referred_outside", "reassigned"];
const ON_TV = "quando chamarem a senha na TV";

/**
 * O caminho do dia na tela da fila (A + C): as etapas feitas viram ✓ antes do bilhete e as próximas, uma frase
 * curta depois dele. A triagem só existe no serviço que tem triagem (RN-TRI-01); depois dela vem a consulta,
 * mesmo se a pessoa foi esperar em casa (RN-TRI-05). Quem terminou sem atendimento não tem caminho.
 */
export function dayPath(en: MyEntry, sit: Situation): DayPath {
  if (WITHOUT_PATH.includes(sit.kind)) return { done: [], next: [] };
  const hasTriage = en.stage === "triage" || en.triaged;
  const done = ["inscrição feita", ...(en.triaged ? ["triagem feita"] : [])];
  if (sit.kind === "completed") return { done: [...done, "atendimento feito"], next: [] };
  if (hasTriage && !en.triaged) return { done, next: [{ title: "consulta", detail: "depois da triagem" }] };
  if (sit.kind === "turn") return { done, next: [] };
  return { done, next: [{ title: hasTriage ? "consulta" : "atendimento", detail: ON_TV }] };
}

export type TicketBand = { text: string; tone: Tone; icon: "home" | "unit" };

/**
 * A faixa do bilhete na tela da fila: a mesma frase da aba "hoje", com a triagem dita quando é ela, verde na
 * unidade e na vez, e o fim de cada situação.
 */
export function ticketBand(en: MyEntry, sit: Situation): TicketBand {
  switch (sit.kind) {
    case "turn":
      return {
        text: sit.room ? `é a sua vez: ${sit.room.toLowerCase()}` : "é a sua vez!",
        tone: "green",
        icon: "unit",
      };
    case "completed":
      return { text: "atendimento concluído", tone: "green", icon: "unit" };
    case "referred_outside": {
      const b = outsideBadge(sit.outside);
      return { text: b.badge, tone: b.tone, icon: sit.outside.kind === "samu" ? "unit" : "home" };
    }
    case "referred":
    case "left":
    case "cancelled":
    case "reassigned":
      return { text: queueHighlight(en, sit).label, tone: "gray", icon: "home" };
    default: {
      const present = (sit.kind === "position" || sit.kind === "no_estimate") && sit.present;
      const card = ticketCardFor(en, sit);
      if (present) return { text: card.banner, tone: "green", icon: "unit" };
      if (card.banner === "você está na fila" && en.stage === "triage")
        return { text: "na fila da triagem", tone: "blue", icon: "home" };
      return { text: card.banner, tone: "blue", icon: "home" };
    }
  }
}

/**
 * O botão do rodapé da tela da fila: em casa, ler o QR; na recepção, ler de novo; com a data marcada, confirmar
 * (RN-CONF-01); na unidade, nenhum.
 */
export function queueFooter(en: MyEntry, sit: Situation): "qr" | "qr_again" | "confirm" | null {
  if (sit.kind === "reception") return "qr_again";
  if (sit.kind === "allocated") return "confirm";
  return canCheckIn(sit, en.itemState) ? "qr" : null;
}

export type QueueHighlight = {
  tone: Tone;
  label: string;
  ticket: string | null;
  position?: number;
  minutes?: number;
  room?: string;
  /** RN-EST-06: uma pausa atrasa a vez; o tempo já a soma (sem `minutes`, a pausa não tem hora de volta). */
  paused?: true;
  /** PM2: a pausa à frente atrasa a vez sem aparecer; o tempo já a soma. */
  ahead?: true;
  /** RN-CHAM-04: a senha riscada (saiu da fila desta unidade). */
  struck?: true;
};

/**
 * O número do tempo na tela da fila. Com pausa, o tempo vale mesmo no 1º lugar (ninguém chama até a volta), e sem
 * hora de volta não há previsão; sem pausa, o 1º lugar (ou tempo zero) é "já já".
 */
export function waitFigure(h: QueueHighlight): { value: string; legend: string } {
  const minutes = h.minutes ?? 0;
  if (h.ahead) return { value: `~${minutes} min`, legend: "para a sua vez" };
  if (h.paused) {
    if (h.minutes === undefined) return { value: "sem previsão", legend: "a pausa não tem hora de volta" };
    return { value: `~${minutes} min`, legend: "para a sua vez" };
  }
  const first = (h.position ?? 0) <= 1;
  return {
    value: first || minutes <= 0 ? "já já" : `~${minutes} min`,
    legend: first ? "você é o próximo" : "para a sua vez",
  };
}

/** O topo da tela da fila: a senha bem grande e, na fila, a posição e o tempo. */
export function queueHighlight(en: MyEntry, sit: Situation): QueueHighlight {
  const ticket = en.ticket;
  switch (sit.kind) {
    case "turn":
      return {
        tone: "green",
        label: "é a sua vez!",
        ticket: sit.ticket,
        room: sit.room?.toLowerCase() ?? "veja a sala na TV",
      };
    case "come":
      return {
        tone: "yellow",
        label: sit.last ? "última chamada!" : sit.overdue ? "venha o quanto antes" : "venha agora",
        ticket,
      };
    case "reception":
      return { tone: "yellow", label: "mostre na recepção", ticket };
    case "lost":
      return { tone: "red", label: "você foi para o fim da fila", ticket };
    case "position":
      // RN-EST-06: a pausa troca o rótulo; sem hora de volta, o tempo não vale e sai.
      if (sit.pause) {
        const { title, noReturn } = sit.pause;
        return noReturn
          ? { tone: "yellow", label: title, ticket, position: sit.position, paused: true }
          : { tone: "yellow", label: title, ticket, position: sit.position, minutes: sit.minutes, paused: true };
      }
      // PM2: a pausa à frente não aparece; o tempo já a soma (sem hora de volta, vai até ela começar, RV-PM2).
      if (sit.pauseAhead)
        return { tone: "blue", label: "sua senha", ticket, position: sit.position, minutes: sit.minutes, ahead: true };
      return { tone: "blue", label: "sua senha", ticket, position: sit.position, minutes: sit.minutes };
    case "no_estimate":
      return { tone: "blue", label: "sua senha", ticket };
    case "completed":
      return { tone: "green", label: "atendimento concluído", ticket };
    case "referred":
      return { tone: "red", label: "encaminhado à emergência", ticket };
    case "referred_outside": {
      // A senha fica riscada: saiu da fila desta unidade.
      const b = outsideBadge(sit.outside);
      return { tone: b.tone, label: b.badge, ticket, struck: true };
    }
    case "left":
      return { tone: "red", label: "você saiu da fila", ticket };
    case "cancelled":
      return { tone: "gray", label: "inscrição cancelada", ticket: null };
    case "reassigned":
      return { tone: "gray", label: "a unidade vai marcar outra data", ticket: null };
    default:
      return { tone: "gray", label: "a senha sai quando a fila abrir", ticket: null };
  }
}
