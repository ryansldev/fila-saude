import type { Entry, Event, SessionDay } from "@fila-saude/domain";
import { inArray } from "drizzle-orm";
import { notice } from "infra/database/municipal/schema/notice";
import { room } from "infra/database/municipal/schema/room";
import type { TenantTx } from "infra/database/tenants";

type Text = { kind: string; key: string; title: string; body: string };
type Context = {
  unit: string;
  ticket: string;
  room: (id: string | undefined) => string;
  /** A hora no fuso da unidade, como nas outras horas do app ("13h32"). */
  time: (at: number) => string;
};

const min = (s: string) => s.toLowerCase();

// A chave dos avisos de chamada e de tempo leva o item da fila; `noticeTarget` a lê de volta (AD-074).
const YOUR_TURN_KEY = "sua_vez";
const RECALL_KEY = "rechamada";
const COME_NOW_KEY = "venha_agora";
const TURN_LOST_KEY = "perdeu_a_vez";
const PAUSE_BEFORE_TURN_KEY = "pausa_antes";
const LAST_CALL_MISSED_KEY = "ultima_chamada";

export type NoticeTarget =
  | { kind: "call"; item: string }
  | { kind: "waiting"; item: string; queueId: string }
  | { kind: "present"; item: string; queueId: string };

/**
 * O que o aviso supõe da fila, pela chave: chamada ("sua vez", rechamada) supõe o item chamado; "venha
 * agora" e "perdeu a vez" supõem o item esperando em casa naquela etapa; a justificativa da pausa
 * (opção C), esperando na unidade. `null` nos outros.
 */
export function noticeTarget(key: string): NoticeTarget | null {
  const [prefix, item, queueId] = key.split(":");
  if (!item) return null;
  if (prefix === YOUR_TURN_KEY || prefix === RECALL_KEY) return { kind: "call", item };
  const waiting = prefix === COME_NOW_KEY || prefix === TURN_LOST_KEY;
  if (waiting && queueId) return { kind: "waiting", item, queueId };
  if (prefix === PAUSE_BEFORE_TURN_KEY && queueId) return { kind: "present", item, queueId };
  return null;
}

/**
 * T3.8 / RN-NOT-01: o que cada evento da fila diz ao paciente, só ação e local, nunca sintoma.
 * A chave identifica o evento: o mesmo evento nunca vira dois avisos.
 */
export function noticeText(ev: Event, ctx: Context): Text | null {
  const d = ev.data ?? {};
  const item = ev.itemId ?? "";
  switch (ev.kind) {
    case "called":
      return {
        kind: "your_turn",
        key: `${YOUR_TURN_KEY}:${item}:${d.at}`,
        title: `é a sua vez! senha ${ctx.ticket}`,
        body: `vá para ${min(ctx.room(ev.roomId))} na ${ctx.unit}.`,
      };
    case "recalled":
      return {
        kind: "recalled",
        key: `${RECALL_KEY}:${item}:${d.at}`,
        title: `chamando você de novo! senha ${ctx.ticket}`,
        body: `vá para ${min(ctx.room(ev.roomId))} na ${ctx.unit}.`,
      };
    case "skipped": {
      const body =
        d.for === "left_queue"
          ? "você saiu da fila de hoje. se estiver na unidade, fale com a recepção."
          : "você continua na fila, logo depois dos próximos. fique de olho na TV.";
      return {
        kind: "skipped",
        key: `pulado:${item}:${d.skips}`,
        title: `chamamos a senha ${ctx.ticket} e você não apareceu`,
        body,
      };
    }
    case "ticket_issued":
      // Só a senha que nasce na abertura da sessão: quem entra depois já vê a senha no app.
      if (!d.onOpening) return null;
      return {
        kind: "queue_opened",
        key: `fila_aberta:${item}`,
        title: "a fila de hoje abriu",
        body: `você está na fila da ${ctx.unit}, senha ${ctx.ticket}. fique em casa: avisamos a hora de sair.`,
      };
    case "come_now": {
      // AD-080: o aviso único sai a menos do prazo de chegada da vez; sem ninguém à frente, "você é o próximo".
      const when =
        typeof d.minutes === "number" && d.minutes > 0
          ? `faltam cerca de ${d.minutes} min para a sua vez na ${ctx.unit}.`
          : `você é o próximo na ${ctx.unit}.`;
      // A hora para chegar, como o app mostra ("chegue até 10h30"): a hora do aviso mais o prazo da unidade.
      const until = `chegue até ${ctx.time(Number(d.at) + Number(d.deadlineMin) * 60_000)} e leia o QR da TV`;
      const key = `${COME_NOW_KEY}:${item}:${d.queueId}:${d.at}`; // "Vou sair" recomeça (AD-057)
      // AD-100: a última chamada, com o motivo (textos da opção A).
      const lastWhy: Record<string, string> = {
        again: `a sua vez chegou de novo na ${ctx.unit}.`,
        kept: `o prazo para chegar na ${ctx.unit} acabou, mas a sua vez está guardada.`,
        left: "você já perdeu um prazo hoje nesta etapa, então esta é a última chamada.",
      };
      const why = typeof d.last === "string" ? lastWhy[d.last] : undefined;
      if (why) {
        return {
          kind: "come_now",
          key,
          title: "última chamada",
          body: `${why} ${until}. se não vier, você sai da fila de hoje.`,
        };
      }
      const losesTurn = d.losesTurn === false ? "" : ", senão vai para o fim da fila";
      return { kind: "come_now", key, title: "venha agora", body: `${when} ${until}${losesTurn}.` };
    }
    case "turn_lost":
      return {
        kind: "turn_lost",
        key: `${TURN_LOST_KEY}:${item}:${d.queueId}:${d.comeNowAt}`, // um por "venha agora" (AD-076)
        title: "você perdeu a vez",
        body: `o prazo para chegar na ${ctx.unit} acabou e você foi para o fim da fila. quando a vez chegar de novo, mandamos a última chamada.`,
      };
    case "last_call_missed": {
      // AD-100: o texto do 2º "Não compareceu", sem falar em "falta". Não é um aviso de quem espera em casa: sai mesmo
      // com a pessoa fora da fila.
      const key = `${LAST_CALL_MISSED_KEY}:${item}:${d.comeNowAt}`;
      return {
        kind: "last_call_missed",
        key,
        title: "você saiu da fila de hoje",
        body: `o prazo da última chamada na ${ctx.unit} acabou. se estiver na unidade, fale com a recepção.`,
      };
    }
    case "turn_after_pause": {
      // Opção C (AD-077): a pausa começou antes de chamar quem chegou no prazo; texto aprovado em 2026-11-24.
      // Com mais gente na mesma situação, ninguém ouve que vem logo (OC10); quem ouve sabe que a prioridade da lei
      // ainda vem antes (OC8).
      const first = d.first !== false;
      const turn = first ? "a sua vez vem logo" : "você não perdeu o lugar: quem chegou no prazo é atendido primeiro";
      const law = first ? ", respeitando as prioridades da lei" : "";
      const back =
        typeof d.until === "number"
          ? `${turn} na volta, às ${ctx.time(d.until)}${law}. se precisar sair, esteja de volta até esse horário.`
          : `${turn} quando o atendimento voltar${law}. avisamos por aqui quando for a hora.`;
      return {
        kind: "turn_after_pause",
        key: `${PAUSE_BEFORE_TURN_KEY}:${item}:${d.queueId}:${ev.roomId}:${d.at}`,
        title: `${min(ctx.room(ev.roomId))} entrou em pausa`,
        body: `a equipe precisou pausar antes de chamar você. ${back} obrigado pela paciência.`,
      };
    }
    default:
      return null;
  }
}

/** "13h32" no fuso da unidade. */
export function hourText(at: number, timeZone: string): string {
  const f = new Intl.DateTimeFormat("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = f.formatToParts(new Date(at));
  const h = Number(p.find((x) => x.type === "hour")?.value ?? 0);
  const m = p.find((x) => x.type === "minute")?.value ?? "00";
  // Como o app (`hour` em apps/mobile/src/lib/dates.ts): na hora cheia, "10h".
  return m === "00" ? `${h}h` : `${h}h${m}`;
}

/** Onde e quando é a sessão do evento, para os avisos que não têm item na fila (o "confirme"). */
export type NoticeLocal = { unit: string; start: Date; timeZone: string };

const when = (start: Date, timeZone: string) => {
  const f = new Intl.DateTimeFormat("pt-BR", {
    timeZone: timeZone,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(start);
  const p = (t: string) => f.find((x) => x.type === t)?.value ?? "";
  return `${p("weekday")}, ${p("day")}/${p("month")} às ${p("hour")}:${p("minute")}`;
};

/** RN-CONF-01 / I8: o "confirme" da alocação; uma chave por alocação (o prazo muda a cada uma). */
export function allocationText(ev: Event, local: NoticeLocal): Text | null {
  if (ev.kind !== "allocated") return null;
  return {
    kind: "confirm",
    key: `confirme:${ev.entryId}:${ev.sessionId}:${ev.data?.deadline}`,
    title: "confirme sua consulta",
    // RN-NOT-01: só a ação e o local; o serviço apareceria na tela bloqueada (ex.: "Psiquiatria").
    body: `${local.unit}, ${when(local.start, local.timeZone)}. abra o app para confirmar.`,
  };
}

/** "8h", "12h30": a hora como o app mostra as faixas (HF6), no fuso da unidade. */
function bandHour(at: number, timeZone: string): string {
  return hourText(at, timeZone).replace(/h00$/, "h");
}

/**
 * HF3: o horário de uma sessão planejada mudou; uma chave por versão da sessão (cada edição avisa uma vez). Só a
 * unidade, o dia e as faixas: o serviço apareceria na tela bloqueada (RN-NOT-01).
 */
export function hoursChangedText(
  ids: { entryId: string; sessionId: string; version: number },
  local: { unit: string; timeZone: string },
  bands: { start: number; end: number }[],
): Text {
  const first = bands[0]?.start ?? 0;
  const f = new Intl.DateTimeFormat("pt-BR", {
    timeZone: local.timeZone,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  }).formatToParts(new Date(first));
  const p = (t: string) => f.find((x) => x.type === t)?.value ?? "";
  const hours = bands.map((b) => `${bandHour(b.start, local.timeZone)} às ${bandHour(b.end, local.timeZone)}`);
  return {
    kind: "hours_changed",
    key: `horario:${ids.entryId}:${ids.sessionId}:${ids.version}`,
    title: "o horário mudou",
    body: `${local.unit}, ${p("weekday")}, ${p("day")}/${p("month")}: das ${hours.join(" e ")}. abra o app para ver.`,
  };
}

// PD-49: grava os avisos dos eventos na transação da fila; quem não tem conta (balcão) não recebe push.
export async function saveNotices(
  tx: TenantTx,
  local: NoticeLocal,
  day: SessionDay | null,
  entries: Entry[],
  events: Event[],
): Promise<void> {
  if (events.length === 0) return;
  const ids = [...new Set(events.map((e) => e.roomId).filter((x): x is string => Boolean(x)))];
  const names = new Map(
    ids.length === 0
      ? []
      : (await tx.select({ id: room.id, name: room.name }).from(room).where(inArray(room.id, ids))).map((e) => [
          e.id,
          e.name,
        ]),
  );
  const rows: (typeof notice.$inferInsert)[] = [];
  for (const ev of events) {
    const entry = entries.find((e) => e.id === ev.entryId);
    if (!entry?.guardianId) continue;
    const allocation = allocationText(ev, local);
    if (allocation) {
      rows.push({ ...allocation, patientId: entry.guardianId, entryId: entry.id });
      continue;
    }
    const item = day?.items.find((i) => i.id === ev.itemId);
    if (!item) continue;
    const t = noticeText(ev, {
      unit: local.unit,
      ticket: item.ticket,
      room: (id) => names.get(id ?? "") ?? "",
      time: (at) => hourText(at, local.timeZone),
    });
    if (t) rows.push({ ...t, patientId: entry.guardianId, entryId: entry.id });
  }
  if (rows.length > 0) await tx.insert(notice).values(rows).onConflictDoNothing({ target: notice.key });
}
