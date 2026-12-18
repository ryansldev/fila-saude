import type { MyEntry, ReferredOutside } from "@fila-saude/schemas/queue";
import { ApiError } from "./api";
import { hour, isToday, shortDay } from "./dates";

/** Estado de uma entrada na tela "minha fila", na mesma divisão das telas do design do app. */
export type Situation =
  | { kind: "turn"; ticket: string; room: string | null }
  /** RN-FILA-05: passe na recepção; `until`, a hora para chegar se o "venha agora" já saiu (AD-080). */
  | { kind: "reception"; until?: string; overdue?: true }
  /**
   * AD-080: o "venha agora" saiu; `until`, a hora para chegar (sem ela, o app ainda espera a varredura).
   * `overdue`: o prazo passou, mas a vez ainda não chegou (UN3): segue com o lugar.
   */
  /** `last` (AD-100): a última chamada; sem vir no prazo, a pessoa sai da fila de hoje. */
  | { kind: "come"; until?: string; overdue?: true; last?: true }
  | {
      kind: "position";
      position: number;
      minutes: number;
      present: boolean;
      /** RN-EST-06: a pausa da etapa em curso; sem hora de volta (`noReturn`), o tempo não vale. */
      pause?: StagePause;
      /** PM2: uma pausa à frente atrasa a vez, mas o app não a mostra antes de começar (o tempo já a soma). */
      pauseAhead?: true;
    }
  /** AD-100: perdeu o 1º prazo e foi para o fim da fila, ainda em casa; espera a última chamada. */
  | { kind: "lost" }
  /** Sessão ainda planejada e antes do horário. */
  | { kind: "waiting" }
  /** Fila aberta, mas sem previsão (nenhuma estação aberta, modo manual, fora da ordem): nunca "vai começar". */
  | { kind: "no_estimate"; present: boolean; manual?: true }
  | { kind: "confirmed" }
  /** Passou do horário de início e a unidade ainda não abriu a fila (abertura por botão na v0.1). */
  | { kind: "late" }
  | { kind: "allocated" }
  | { kind: "reserve" }
  | { kind: "list" }
  | { kind: "completed" }
  /** A triagem encaminhou à emergência (H2): não é atendimento concluído. */
  | { kind: "referred" }
  /** RN-CHAM-04 (AD-088): o médico encaminhou para fora da unidade; saiu da fila. */
  | { kind: "referred_outside"; outside: ReferredOutside }
  | { kind: "reassigned" }
  /** `lastCall` (AD-100): saiu por não ter vindo na última chamada; sem ele, pelos 2 "não compareceu". */
  | { kind: "left"; lastCall?: true }
  | { kind: "cancelled" };

/** A pausa em curso como o app mostra: o título (com a hora de volta, no fuso da unidade) e se tem hora de volta. */
export type StagePause = {
  title: string;
  noReturn: boolean;
  /** A volta, "13h32"; nulo sem hora de volta. */
  back: string | null;
  /** Opção C: a pessoa chegou no prazo e a estação pausou antes de chamá-la (recebeu a justificativa). */
  beforeTurn?: true;
  /** Opção C: só ela está segurada pela pausa na etapa; a vez dela vem logo na volta (OC8, OC10). */
  alone?: true;
};

type EstimatePause = { from: number; until: number | null; beforeTurn?: true; alone?: true; pending?: true };

/**
 * PM2: só a pausa em curso aparece; a que ainda vai começar só atrasa o tempo, que já a soma. Sem hora de volta, o
 * tempo vai até ela começar (RV-PM2).
 */
function pauseOf(p: EstimatePause | undefined, minutes: number, now: number, timeZone: string) {
  if (!p) return { minutes };
  // A que ainda vai começar, ou que espera a sala terminar o atendimento (`pending`), não aparece.
  // A pausa antes da vez (opção C, com a justificativa) aparece sempre: a pessoa já foi avisada.
  if (p.from > now || (p.pending && !p.beforeTurn)) {
    // Pendente (a sala ainda atende), a pausa começa quando o atendimento acabar: o tempo não é cortado em zero.
    // Sem hora de volta, o tempo é o até a pausa começar (RV-PM2), nunca menos de 1 min.
    const untilPause = Math.max(1, Math.ceil((p.from - now) / 60_000));
    const cut = p.until === null && p.from > now;
    return { minutes: cut ? untilPause : minutes, pauseAhead: true as const };
  }
  return { minutes, pause: queuePause(p, timeZone) };
}

/** RN-EST-06: "pausa, volta às 13h32" ou "pausa por tempo indeterminado". */
function queuePause(p: EstimatePause, timeZone: string): StagePause {
  const back = p.until === null ? null : hour(new Date(p.until).toISOString(), timeZone);
  return {
    title: back === null ? "pausa por tempo indeterminado" : `pausa, volta às ${back}`,
    noReturn: back === null,
    back,
    ...(p.beforeTurn ? { beforeTurn: true as const } : {}),
    ...(p.alone ? { alone: true as const } : {}),
  };
}

/** O botão "cheguei na unidade": em casa e na fila, também em modo manual (a unidade sem TV ainda tem QR, QP5). */
export function canCheckIn(sit: Situation, itemState: string | null): boolean {
  const kinds: Situation["kind"][] = ["position", "come", "no_estimate", "lost"];
  return itemState === "remote" && kinds.includes(sit.kind);
}

/** T3.4 / RN-ETA / RN-FILA-05: o que a tela mostra para cada entrada, olhando o estado e o relógio. */
export function entrySituation(e: MyEntry, now: number): Situation {
  // Fim da entrada primeiro: cancelada ou arquivada nunca é "não compareceu".
  if (e.state === "cancelled" || e.state === "archived") return { kind: "cancelled" };
  if (e.itemState === "called" && e.ticket) {
    return { kind: "turn", ticket: e.ticket, room: e.call?.room ?? null };
  }
  if (e.referred) return { kind: "referred" };
  if (e.referredOutside) return { kind: "referred_outside", outside: e.referredOutside };
  if (e.state === "completed" || e.itemState === "done_in_queue") return { kind: "completed" };
  // Remanejada antes: a queda que estendia o prazo anula a falta da última chamada.
  if (e.state === "reassigned") return { kind: "reassigned" };
  // AD-100: o prazo da última chamada vencido já conta, antes de a varredura tirar a pessoa da fila.
  if (e.callRound === "missed") return { kind: "left", lastCall: true };
  if (e.state === "closed_without_care" || e.itemState === "left_queue") return { kind: "left" };
  if (e.state === "in_reserve") return { kind: "reserve" };
  const beforeStart = !e.session || now < Date.parse(e.session.start);
  if (e.state === "confirmed") {
    if (e.session?.state === "planned" && !beforeStart) return { kind: "late" };
    return { kind: "confirmed" };
  }
  if (e.state === "allocated" && e.session) return { kind: "allocated" };
  if (e.state === "waiting" || e.state === "allocated" || e.state === "awaiting_referral") return { kind: "list" };
  // Em modo manual o prazo para (RN-SES-05): a tela não mostra hora para chegar.
  const coming = e.arrivalDeadline && e.estimate?.kind !== "manual_mode" ? e.arrivalDeadline : null;
  // No fim da fila vem antes de tudo o que é de quem está em casa: sendo a próxima, a estimativa diz "venha agora",
  // mas o aviso que vale é a última chamada (AD-100).
  if (e.itemState === "remote" && e.callRound === "moved_to_end") return { kind: "lost" };
  const last = e.callRound === "last" ? { last: true as const } : {};
  if (e.itemState === "remote" && e.pendingChecks.length > 0)
    // Com o prazo já passado e a vez ainda por vir (UN3): venha o quanto antes, sem a hora velha.
    return !coming
      ? { kind: "reception" }
      : Date.parse(coming) <= now
        ? { kind: "reception", overdue: true }
        : { kind: "reception", until: hour(coming, e.timeZone) };
  const est = e.estimate;
  // AD-080: o "venha agora" não tem volta: a caminho, a tela diz até quando chegar (em modo manual, a recepção).
  if (e.itemState === "remote" && coming)
    return Date.parse(coming) <= now
      ? { kind: "come", until: hour(coming, e.timeZone), overdue: true, ...last }
      : { kind: "come", until: hour(coming, e.timeZone), ...last };
  if (est?.kind === "come_now") return { kind: "come" };
  if (est?.kind === "position") {
    const present = e.itemState === "present";
    return {
      kind: "position",
      position: est.position,
      present,
      ...pauseOf(est.pause, est.minutes, now, e.timeZone),
    };
  }
  if (e.session?.state === "planned") return beforeStart ? { kind: "waiting" } : { kind: "late" };
  const present = e.itemState === "present";
  // RN-SES-05: a unidade sem sinal (modo manual) chama pela lista em papel: procure a recepção.
  return est?.kind === "manual_mode"
    ? { kind: "no_estimate", present, manual: true }
    : { kind: "no_estimate", present };
}

const MESSAGES: Record<string, string> = {
  no_connection: "sem internet. confira a conexão e tente de novo.",
  not_authenticated: "sua sessão expirou. entre de novo.",
  no_permission: "o servidor recusou o pedido. feche o app, abra de novo e tente outra vez.",
  too_many_attempts: "muitas tentativas seguidas. espere um minuto e tente de novo.",
  credentials: "CPF ou senha incorretos.",
  duplicate: "essa pessoa já está inscrita neste atendimento.",
  emergency: "isso pode ser uma emergência. ligue 192.",
  private_session: "este atendimento é só por agendamento da unidade.",
  session_closed: "este atendimento já foi encerrado.",
  entry_closed:
    "a triagem deste atendimento fechou e ninguém novo entra por enquanto. tente de novo mais tarde ou escolha outro atendimento.",
  regulated_queue: "este atendimento é marcado pela regulação.",
  referral_pending: "este atendimento pede requisição médica.",
  invalid_cpf: "CPF inválido.",
  invalid_input: "confira os dados preenchidos.",
  invalid_qr: "QR vencido. leia de novo o QR da unidade.",
};

/** Primeira letra minúscula (o app escreve assim); siglas como "QR" e "CPF" ficam como estão. */
const appStyle = (t: string) => (/^[A-ZÀ-Ú][a-zà-ú]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

/** O texto do app para o código vem primeiro; sem ele, o da API, no estilo do app (minúsculas). */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const text = MESSAGES[e.error] ?? e.userMessage;
    return text
      ? appStyle(text).replace(/\. ([A-ZÀ-Ú][a-zà-ú])/g, (_, c: string) => `. ${c.toLowerCase()}`)
      : "não deu certo. tente de novo.";
  }
  return "não deu certo. tente de novo.";
}

/** Faixa de erro de uma tela: "sem internet" só quando a rede falhou; o resto diz o motivo. */
export function errorNotice(
  e: unknown,
  offline = "a sua posição volta a aparecer quando a conexão voltar.",
): { title: string; text: string } {
  if (e instanceof ApiError && e.error === "no_connection") return { title: "sem internet", text: offline };
  return { title: "não deu para atualizar", text: errorMessage(e) };
}

export type Tone = "blue" | "green" | "yellow" | "gray" | "red";

/**
 * O que a "minha fila" mostra no topo de cada atendimento, para não haver dúvida:
 * - `inQueue`: já tem senha na fila do dia (em casa ou na unidade). Lista de espera, reserva e
 *   inscrição para outro dia ainda NÃO são fila.
 * - `etapa`: posição na trilha inscrição (0) → fila (1) → unidade (2) → sala (3) → atendido (4);
 *   `null` quando terminou sem atendimento (cancelado, saiu, remanejado).
 * - `grupo`: seção da tela (hoje, próximos, sem data, encerrados).
 */
export function entrySummary(
  en: MyEntry,
  sit: Situation,
  now: number,
): {
  badge: string;
  tone: Tone;
  inQueue: boolean;
  stage: number | null;
  group: "today" | "upcoming" | "no_date" | "closed";
} {
  const base = (() => {
    switch (sit.kind) {
      case "list":
        return { badge: "lista de espera", tone: "gray" as Tone, inQueue: false, stage: 0 };
      case "reserve":
        return { badge: "na reserva", tone: "yellow" as Tone, inQueue: false, stage: 0 };
      case "allocated":
        return { badge: "data marcada", tone: "blue" as Tone, inQueue: false, stage: 0 };
      case "confirmed":
      case "waiting":
      case "late":
        return { badge: "inscrito", tone: "blue" as Tone, inQueue: false, stage: 1 };
      case "reception":
        return { badge: "recepção", tone: "yellow" as Tone, inQueue: true, stage: 1 };
      case "come":
        return {
          badge: sit.last ? "última chamada" : sit.overdue ? "venha o quanto antes" : "venha agora",
          tone: "yellow" as Tone,
          inQueue: true,
          stage: 1,
        };
      case "lost":
        return { badge: "fim da fila", tone: "red" as Tone, inQueue: true, stage: 1 };
      case "position":
        if (sit.present) return { badge: "na unidade", tone: "green" as Tone, inQueue: true, stage: 2 };
        if (sit.pause) return { badge: "em pausa", tone: "yellow" as Tone, inQueue: true, stage: 1 };
        return { badge: "na fila", tone: "blue" as Tone, inQueue: true, stage: 1 };
      case "no_estimate":
        return sit.present
          ? { badge: "na unidade", tone: "green" as Tone, inQueue: true, stage: 2 }
          : { badge: "na fila", tone: "blue" as Tone, inQueue: true, stage: 1 };
      case "turn":
        return { badge: "sua vez", tone: "green" as Tone, inQueue: true, stage: 3 };
      case "completed":
        return { badge: "atendido", tone: "green" as Tone, inQueue: false, stage: 4 };
      case "referred":
        return { badge: "emergência", tone: "red" as Tone, inQueue: false, stage: null };
      case "referred_outside":
        return { ...outsideBadge(sit.outside), inQueue: false, stage: null };
      case "reassigned":
        // Continua no serviço: a unidade marca outra data (não é encerrada).
        return { badge: "nova data", tone: "gray" as Tone, inQueue: false, stage: 0 };
      case "left":
        return { badge: "saiu", tone: "red" as Tone, inQueue: false, stage: null };
      case "cancelled":
        return { badge: "cancelado", tone: "gray" as Tone, inQueue: false, stage: null };
    }
  })();
  const finished = ["completed", "referred", "referred_outside", "left", "cancelled"].includes(sit.kind);
  const group = finished
    ? "closed"
    : !en.session || sit.kind === "reassigned"
      ? "no_date"
      : base.inQueue || isToday(en.session.start, now, en.timeZone)
        ? "today"
        : "upcoming";
  return { ...base, group };
}

/** RN-CHAM-04: o selo de quem o médico encaminhou para fora: vermelho só na remoção pelo SAMU, que pede que fique. */
export const outsideBadge = (o: ReferredOutside): { badge: string; tone: Tone } =>
  o.kind === "samu" ? { badge: "remoção pelo samu", tone: "red" } : { badge: "encaminhado", tone: "yellow" };

const OUTSIDE_PLACE: Record<Exclude<ReferredOutside["kind"], "other" | "samu">, string> = {
  upa: "o pronto atendimento (UPA)",
  hospital: "o hospital (pronto-socorro)",
  maternity: "a maternidade",
  caps: "o CAPS (saúde mental)",
};

/** RN-CHAM-04 (protótipo do app, B): para onde o médico mandou, com o nome que ele escreveu, e que saiu da fila. */
export function outsideText(o: ReferredOutside, unit: string): string {
  const left = `você saiu da fila da ${unit}.`;
  if (o.kind === "samu")
    return `o médico pediu sua remoção pelo samu. fique na unidade: a equipe acompanha você até a ambulância. ${left}`;
  const where =
    o.kind === "other" ? (o.place ?? "outro serviço") : `${OUTSIDE_PLACE[o.kind]}${o.place ? `: ${o.place}` : ""}`;
  return `o médico encaminhou você para ${where}. ${left}`;
}

/** A faixa depois do "não vou poder ir" diz o que aconteceu, pelo tipo da inscrição. */
export function cancellationNotice(sit: Pick<Situation, "kind">): string {
  if (sit.kind === "reserve") return "você saiu da reserva.";
  if (sit.kind === "list") return "você saiu da lista de espera.";
  return "a vaga fica para outra pessoa.";
}

// RN-TRI-01/04: na unidade, o app diz em que etapa a pessoa está (a cor da triagem não aparece, H5).
/** Opção C (texto aprovado em 2026-11-24): a estação pausou antes de chamar quem chegou no prazo. */
function pauseBeforeTurn(back: string | null, first: boolean): string {
  // Com mais gente segurada pela pausa, não promete que vem logo (OC10); a prioridade da lei ainda vem antes (OC8).
  const turn = first ? "a sua vez vem logo" : "quem chegou no prazo é atendido primeiro";
  const law = first ? ", respeitando as prioridades da lei" : "";
  const when =
    back === null
      ? `${turn} quando o atendimento voltar${law}. avisamos por aqui quando for a hora.`
      : `${turn} na volta, às ${back}${law}. se precisar sair, esteja de volta até esse horário.`;
  return `a equipe precisou fazer uma pausa antes de chamar você. você não perdeu o lugar: ${when} obrigado pela paciência.`;
}

function inUnit(e: MyEntry): string {
  if (e.triaged) return "triagem feita. agora, o atendimento: fique de olho na TV.";
  if (e.stage === "triage") return "você está na unidade. primeiro, a triagem: fique de olho na TV.";
  return "você está na unidade. fique de olho na TV.";
}

/**
 * RN-PIORA-01 (H6): quem já está na unidade não muda o risco pelo app; avisa no local ou liga 192.
 */
export const WORSENED_GUIDANCE =
  "avise agora a recepção ou a enfermagem: eles reavaliam você na hora. se for uma emergência, ligue 192.";

/** O que fazer agora, numa frase curta (cartão do atendimento). O "quando" e o "onde" ficam no cartão. */
export function nextStep(e: MyEntry, sit: Situation, now: number): string {
  switch (sit.kind) {
    case "turn":
      return "é a sua vez! vá para a sala.";
    case "lost":
      return "quando a vez chegar de novo, mandamos a última chamada. já está vindo? ao ler o QR, você entra no fim da fila.";
    case "list":
      return "a unidade vai marcar a data e te avisar.";
    case "reserve":
      return "se alguém desistir, a vaga é sua. avisamos aqui.";
    case "allocated":
      return e.confirmationDeadline
        ? `confirme até ${shortDay(e.confirmationDeadline, e.timeZone)}, às ${hour(e.confirmationDeadline, e.timeZone)}.`
        : "a unidade marcou este horário para você.";
    case "confirmed":
    case "waiting": {
      if (!e.session) return "avisamos quando a fila abrir.";
      const opens = hour(e.session.start, e.timeZone);
      return isToday(e.session.start, now, e.timeZone)
        ? `a fila abre às ${opens}. até lá, pode esperar em casa.`
        : `no dia, a fila abre às ${opens}. avisamos quando abrir.`;
    }
    case "late":
      return "a unidade ainda não abriu a fila. avisamos quando abrir.";
    case "position":
      if (sit.present && sit.pause?.beforeTurn) return pauseBeforeTurn(sit.pause.back, sit.pause.alone === true);
      if (sit.present) return inUnit(e);
      // Sem hora de volta não há hora de sair.
      return sit.pause?.noReturn
        ? "sem hora de volta: avisamos quando a fila andar."
        : "pode esperar em casa. avisamos a hora de sair.";
    case "no_estimate":
      // RN-SES-05: em modo manual os avisos param e a unidade chama pela lista em papel.
      if (sit.manual) return "atendimento em modo manual. procure a recepção.";
      return sit.present ? inUnit(e) : "a fila já começou. avisamos quando estiver perto.";
    case "come":
      if (sit.last && sit.until)
        return `chegue até ${sit.until} e leia o QR da TV. se não vier, você sai da fila de hoje.`;
      if (sit.overdue) return "venha o quanto antes: o prazo passou, mas a sua vez ainda não chegou.";
      return sit.until
        ? `venha agora: chegue até ${sit.until} e leia o QR da TV.`
        : "venha agora. ao chegar, leia o QR da TV.";
    case "reception":
      if (sit.overdue) return "venha o quanto antes e passe na recepção com um documento com foto.";
      return sit.until
        ? `venha agora: chegue até ${sit.until} e passe na recepção com um documento com foto.`
        : "passe na recepção com um documento com foto. só na primeira vez.";
    case "completed":
      return "atendimento concluído. cuide-se!";
    case "referred":
      return "a enfermagem encaminhou você para a emergência. siga a orientação da equipe.";
    case "referred_outside":
      return outsideText(sit.outside, e.unit);
    case "reassigned":
      return "a sua vez não chegou. a unidade vai marcar outra data.";
    case "left":
      if (sit.lastCall) return "o prazo da última chamada acabou. se estiver na unidade, fale com a recepção.";
      return "você foi chamado e não apareceu. fale com a recepção.";
    case "cancelled":
      return "inscrição cancelada.";
  }
}

/**
 * RN-CONF-04 / RN-REM-03: depois de "não posso nesta data". Volta para a lista, menos na 2ª recusa de
 * quem foi remanejado, que encerra o pedido; o texto segue o estado que a API devolveu.
 */
export const refusalNotice = (state: string): string =>
  state === "cancelled"
    ? "a vaga fica para outra pessoa. como já era a segunda data recusada, o pedido foi encerrado. se ainda precisar, fale com a unidade."
    : "a vaga fica para outra pessoa. você continua na lista de espera.";

/**
 * RN-CANC-01 / RN-CONF-04: o botão de sair e o que acontece. Quem está alocado e só não pode na data
 * recusa a data ("não posso nesta data") e continua na lista; sair da lista encerra o pedido.
 */
export function cancellationText(sit: Situation): { button: string; effect: string; hint: string } {
  if (sit.kind === "allocated")
    return {
      button: "sair da lista de espera",
      effect: "você sai da lista de espera.",
      hint: 'se só esta data não dá, toque em "não posso nesta data": você continua na lista.',
    };
  if (sit.kind === "list")
    return { button: "sair da lista de espera", effect: "você sai da lista de espera.", hint: "" };
  if (sit.kind === "reserve")
    return {
      button: "não vou poder ir",
      effect: "você sai da reserva.",
      hint: "para outro dia, faça uma nova inscrição.",
    };
  return {
    button: "não vou poder ir",
    effect: "você perde esta vaga.",
    hint: "para outro dia, faça uma nova inscrição.",
  };
}
