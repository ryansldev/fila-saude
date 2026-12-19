import { MOTION } from "@fila-saude/design";
import { LiveClient, type LiveSocket } from "@fila-saude/schemas/live";
import type { MyEntry } from "@fila-saude/schemas/queue";
import { router, useFocusEffect } from "expo-router";
import {
  BellOff,
  Building2,
  ChevronRight,
  CircleCheck,
  CreditCard,
  Ellipsis,
  FileText,
  Hourglass,
  House,
  IdCard,
  type LucideIcon,
  QrCode,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { Alert, AppState, Text, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Appear,
  type AppTab,
  Avatar,
  Badge,
  Banner,
  BellButton,
  Button,
  CallButton,
  Card,
  COLOR,
  DateBlock,
  FONT,
  Loading,
  Logo,
  Sheet,
  Small,
  SoftText,
  Tabs,
  TappableArea,
  Title,
  type Tone,
  Track,
} from "@/components/ui";
import { properName } from "@/lib/account";
import { liveUrl } from "@/lib/api";
import { arrivedPill } from "@/lib/check-in";
import { API_URL, QUERY_INTERVAL_MS } from "@/lib/config";
import { dayParts, isToday, sessionHours, shortDay } from "@/lib/dates";
import { queueHighlight, ticketBand, waitFigure } from "@/lib/queue";
import { useSession } from "@/lib/session";
import { canRedo, SIGN_UP_PATH } from "@/lib/sign-ups";
import {
  canCheckIn,
  cancellationNotice,
  cancellationText,
  entrySituation,
  entrySummary,
  errorMessage,
  errorNotice,
  nextStep,
  refusalNotice,
  type Situation,
  WORSENED_GUIDANCE,
} from "@/lib/texts";
import { rowFor, tabCount, ticketCardFor } from "@/lib/today";

// "hoje" só quando a sessão é hoje no fuso da unidade; senão, o dia.
export const when = (en: MyEntry) =>
  en.session
    ? isToday(en.session.start, Date.now(), en.timeZone)
      ? " · hoje"
      : ` · ${shortDay(en.session.start, en.timeZone)}`
    : "";
export const context = (en: MyEntry) =>
  `${en.unit} · ${en.queue.toLowerCase()}${when(en)}${en.forMe ? "" : ` · para ${properName(en.person)}`}`;
/** Com pausa (`paused`), o tempo já a soma e vale mesmo no 1º lugar (ninguém chama até a volta). */
export const missing = (position: number, minutes: number, paused = false) =>
  !paused && (minutes <= 0 || position <= 1) ? "você é o próximo" : `cerca de ${minutes} min para a sua vez`;

// "é a sua vez" dispensado não volta ao trocar de aba (a tela remonta); vale enquanto o app está aberto.
export const SEEN_TURNS = new Set<string>();

/** Confirmação do "não vou poder ir" (tela 10): diz o efeito antes; o botão de perigo é o principal. */
export function ConfirmCancellation({
  target,
  close,
  confirm,
}: {
  target: { en: MyEntry; sit: Situation; ctx: string } | null;
  close: () => void;
  confirm: (entryId: string) => Promise<void>;
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Enquanto envia, a gaveta não fecha (o pedido terminaria sem ninguém ver o resultado). Ao fechar, o
  // erro some: a próxima abertura começa limpa.
  const closeSheet = () => {
    if (sending) return;
    setError(null);
    close();
  };
  return (
    <Sheet open={target !== null} close={closeSheet} locked={sending}>
      {target ? (
        <>
          <Title>{cancellationText(target.sit).button}?</Title>
          <Text style={{ fontFamily: FONT.extra, fontSize: 20, lineHeight: 28, color: COLOR.dangerInk }}>
            {cancellationText(target.sit).effect}
          </Text>
          <Small>{target.ctx}</Small>
          {cancellationText(target.sit).hint ? <SoftText>{cancellationText(target.sit).hint}</SoftText> : null}
          {error ? <Banner kind="danger" title="não deu certo" text={error} /> : null}
          <Button
            text={cancellationText(target.sit).button}
            variant="danger"
            loading={sending}
            onPress={async () => {
              setSending(true);
              setError(null);
              try {
                await confirm(target.en.entryId);
              } catch (err) {
                setError(errorMessage(err));
              } finally {
                setSending(false);
              }
            }}
          />
          <Button text="voltar, eu vou" variant="secondary" onPress={closeSheet} disabled={sending} />
        </>
      ) : null}
    </Sheet>
  );
}

/** "é a sua vez!": tela cheia verde, como no design. */
export function YourTurn({ ticket, room, close }: { ticket: string; room: string | null; close: () => void }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLOR.call }}>
      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}
        accessibilityLiveRegion="assertive"
      >
        <Appear style={{ alignItems: "center", gap: 16 }}>
          <Logo size={56} color="#ffffff" core={COLOR.call} />
          <Text style={{ fontFamily: FONT.extra, fontSize: 40, lineHeight: 44, color: "#ffffff" }}>é a sua vez!</Text>
        </Appear>
        <Appear delay={MOTION.stagger} style={{ alignItems: "center", gap: 16 }}>
          <Text style={{ fontFamily: FONT.bold, fontSize: 18, color: "#ffffff" }}>senha</Text>
          <Text style={{ fontFamily: FONT.extra, fontSize: 88, lineHeight: 92, color: "#ffffff", letterSpacing: 2 }}>
            {ticket}
          </Text>
          <Text style={{ fontFamily: FONT.extra, fontSize: 28, lineHeight: 34, color: "#ffffff" }}>
            {room ? room.toLowerCase() : "veja a sala na TV"}
          </Text>
        </Appear>
        <View style={{ alignSelf: "stretch", marginTop: 24 }}>
          <Button text="estou indo" variant="white" onPress={close} />
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Senha e posição, quando a pessoa já está na fila: o maior texto do cartão. */
function InQueue({ en, sit }: { en: MyEntry; sit: Situation }) {
  switch (sit.kind) {
    case "position":
      // RN-EST-06: sem hora de volta, o tempo não vale; a pausa é o que se sabe.
      return (
        <Position
          ticket={en.ticket}
          position={sit.position}
          detail={
            sit.pause?.noReturn
              ? sit.pause.title
              : missing(sit.position, sit.minutes, sit.pause !== undefined || sit.pauseAhead === true)
          }
        />
      );
    case "no_estimate":
      return (
        <Position
          ticket={en.ticket}
          detail={sit.manual ? "sem previsão: a unidade está em modo manual" : "sem previsão de tempo agora"}
        />
      );
    case "come":
      return (
        <Position
          ticket={en.ticket}
          detail={sit.overdue ? "venha o quanto antes" : sit.until ? `chegue até ${sit.until}` : "você é o próximo"}
        />
      );
    case "lost":
      return <Position ticket={en.ticket} detail="você foi para o fim da fila" />;
    case "reception":
      return (
        <Position
          ticket={en.ticket}
          detail={
            sit.overdue
              ? "venha o quanto antes e mostre esta senha na recepção"
              : sit.until
                ? `chegue até ${sit.until} e mostre esta senha na recepção`
                : "mostre esta senha na recepção"
          }
        />
      );
    default:
      return null;
  }
}

/** Senha e posição, o maior texto do cartão. */
export function Position({ ticket, position, detail }: { ticket: string | null; position?: number; detail: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        padding: 16,
        borderRadius: 18,
        backgroundColor: COLOR.primary50,
      }}
    >
      {position !== undefined ? (
        <View style={{ alignItems: "center", minWidth: 72 }}>
          <Text style={{ fontFamily: FONT.extra, fontSize: 48, lineHeight: 52, color: COLOR.action }}>{position}º</Text>
          <Small>da fila</Small>
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        {ticket ? (
          <Text style={{ fontFamily: FONT.extra, fontSize: 22, lineHeight: 28, color: COLOR.ink, letterSpacing: 1 }}>
            senha {ticket}
          </Text>
        ) : null}
        <Text style={{ fontFamily: FONT.bold, fontSize: 17, lineHeight: 24, color: COLOR.actionPressed }}>
          {detail}
        </Text>
      </View>
    </View>
  );
}

/**
 * Um atendimento (revisão de 2026-11-14): o que é, quando (dia e faixa de horário), onde, para quem,
 * a senha quando já está na fila, uma frase com o próximo passo e uma ação principal.
 */
export function CareCard({
  en,
  sit,
  leaving,
  onCancel,
  answer = null,
  redo = null,
  onOpen,
  variant = "highlight",
}: {
  en: MyEntry;
  sit: Situation;
  leaving: (() => void) | null;
  onCancel: (() => void) | null;
  /** RN-CONF-01: alocada, à espera da resposta; `null` enquanto envia ou fora disso. */
  answer?: ((r: "confirm" | "refuse") => void) | null;
  /** RN-RISCO-03 / AD-060: refazer o questionário na lista ou em casa na fila do dia. */
  redo?: (() => void) | null;
  /** Abre a tela da fila deste atendimento (senha grande e progresso). */
  onOpen?: () => void;
  /** "destaque": o de hoje, como o acompanhamento de um pedido; "lista": compacto, com o dia à esquerda. */
  variant?: "highlight" | "list";
}) {
  const now = Date.now();
  const r = entrySummary(en, sit, now);
  const [worsened, setWorsened] = useState(false);
  if (variant === "list") return <CardInList en={en} sit={sit} onCancel={onCancel} onOpen={onOpen} answer={answer} />;
  const checkIn = canCheckIn(sit, en.itemState);
  const present = (sit.kind === "position" || sit.kind === "no_estimate") && sit.present;
  const showsTrack = r.stage !== null && r.stage < 4;
  return (
    <Card style={{ gap: 0, padding: 0 }}>
      <Tappable onOpen={onOpen} en={en} style={{ padding: 14 }}>
        <CareHeader en={en} sit={sit} onOpen={onOpen} />
      </Tappable>
      <View style={{ gap: 16, padding: 16, borderTopWidth: 2, borderTopColor: COLOR.surfaceMuted }}>
        <Text style={{ fontFamily: FONT.extra, fontSize: 19, lineHeight: 26, color: COLOR.ink }}>
          {nextStep(en, sit, now)}
        </Text>
        {showsTrack ? <Track stage={r.stage ?? 0} pending={!r.inQueue} /> : null}
        <InQueue en={en} sit={sit} />
        {sit.kind === "reception" ? (
          <Button text="ler o QR de novo" variant="secondary" onPress={() => router.push("/check-in")} />
        ) : null}
        {checkIn ? <Button text="cheguei na unidade" onPress={() => router.push("/check-in")} /> : null}
        {present ? (
          leaving ? (
            <Button text="vou sair um pouco" variant="secondary" onPress={leaving} />
          ) : (
            <Loading />
          )
        ) : null}
        {present && !worsened ? (
          <Button variant="dangerText" text="meus sintomas pioraram" onPress={() => setWorsened(true)} />
        ) : null}
        {present && worsened ? (
          <View style={{ gap: 10 }}>
            <Banner kind="danger" title="seus sintomas pioraram?" text={WORSENED_GUIDANCE} />
            <CallButton text="ligar para o SAMU (192)" number="192" variant="secondary" />
          </View>
        ) : null}
        {sit.kind === "allocated" ? (
          answer ? (
            <>
              <Button text="vou, confirmar" onPress={() => answer("confirm")} />
              <Button text="não posso nesta data" variant="secondary" onPress={() => answer("refuse")} />
            </>
          ) : (
            <Loading />
          )
        ) : null}
        {redo ? <Button variant="text" text="minha situação mudou: responder de novo" onPress={redo} /> : null}
        {onCancel ? <Button variant="dangerText" text={cancellationText(sit).button} onPress={onCancel} /> : null}
      </View>
    </Card>
  );
}

/** A linha de cima de todo cartão de atendimento: o dia num bloco à esquerda, o que é, a hora, onde e a situação. */
/** Área que abre a tela da fila; sem `onOpen`, é só uma caixa. */
function Tappable({
  onOpen,
  en,
  style,
  children,
}: {
  onOpen: (() => void) | undefined;
  en: MyEntry;
  style?: ViewStyle;
  children: React.ReactNode;
}) {
  if (!onOpen) return <View style={style}>{children}</View>;
  return (
    <TappableArea
      label={`ver a fila de ${en.queue.toLowerCase()}`}
      onPress={onOpen}
      style={(pressed) => ({ ...style, ...(pressed ? { opacity: 0.6 } : {}) })}
    >
      {children}
    </TappableArea>
  );
}

function CareHeader({ en, sit, onOpen }: { en: MyEntry; sit: Situation; onOpen?: (() => void) | undefined }) {
  const now = Date.now();
  const r = entrySummary(en, sit, now);
  const closed = r.group === "closed";
  return (
    <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
      {en.session ? (
        <DateBlock {...dayParts(en.session.start, now, en.timeZone)} tone={closed ? "gray" : r.tone} />
      ) : (
        <Avatar Icon={Hourglass} tone={r.tone} />
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={{ fontFamily: FONT.extra, fontSize: 20, lineHeight: 26, color: closed ? COLOR.inkMuted : COLOR.ink }}
        >
          {en.queue.toLowerCase()}
        </Text>
        <Small>
          {en.session ? `${sessionHours(en.session, en.timeZone)} · ` : ""}
          {en.unit}
          {en.forMe ? "" : ` · para ${properName(en.person)}`}
        </Small>
        <Badge text={r.badge} tone={r.tone} />
      </View>
      {onOpen ? <ChevronRight size={26} color={COLOR.inkMuted} strokeWidth={2.5} /> : null}
    </View>
  );
}

/** Versão compacta, para a lista de atendimentos: só a linha de cima, o próximo passo e o cancelar. */
function CardInList({
  en,
  sit,
  onCancel,
  onOpen,
  answer,
}: {
  en: MyEntry;
  sit: Situation;
  onCancel: (() => void) | null;
  onOpen?: (() => void) | undefined;
  /** RN-CONF-01/04: alocada responde aqui também; sem isso, só sobraria sair da lista. */
  answer: ((r: "confirm" | "refuse") => void) | null;
}) {
  const now = Date.now();
  const closed = entrySummary(en, sit, now).group === "closed";
  return (
    <Card style={{ gap: 12, padding: 14 }}>
      <Tappable onOpen={onOpen} en={en} style={{ gap: 12 }}>
        <CareHeader en={en} sit={sit} onOpen={onOpen} />
        {closed ? null : (
          <Text style={{ fontFamily: FONT.semi, fontSize: 16, lineHeight: 22, color: COLOR.ink }}>
            {nextStep(en, sit, now)}
          </Text>
        )}
      </Tappable>
      {sit.kind === "allocated" && answer ? (
        <View style={{ gap: 10 }}>
          <Button text="vou, confirmar" onPress={() => answer("confirm")} />
          <Button text="não posso nesta data" variant="secondary" onPress={() => answer("refuse")} />
        </View>
      ) : null}
      {onCancel ? (
        <View style={{ borderTopWidth: 2, borderTopColor: COLOR.surfaceMuted, marginTop: -2 }}>
          <Button variant="dangerText" text={cancellationText(sit).button} onPress={onCancel} />
        </View>
      ) : null}
    </Card>
  );
}

export const SECTIONS: { id: "today" | "upcoming" | "no_date" | "closed"; title: string }[] = [
  { id: "today", title: "hoje" },
  { id: "upcoming", title: "próximos" },
  { id: "no_date", title: "sem data marcada" },
  { id: "closed", title: "encerrados" },
];

/**
 * A fila da conta no município: ao vivo pelo canal `/v1/live` e, sem ele, consulta a cada ~3 s enquanto a tela
 * está na frente (PD-33),
 * com "vou sair", "não vou poder ir" e o "é a sua vez" já dispensado. Usado por "hoje" e "atendimentos".
 */
export function useMyQueue() {
  const s = useSession();
  const [entries, setEntries] = useState<MyEntry[] | null>(null);
  const [error, setError] = useState<{ title: string; text: string } | null>(null);
  const [seen, setSeen] = useState<string[]>(() => [...SEEN_TURNS]);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [answering, setAnswering] = useState<string | null>(null);
  const [cancel, setCancel] = useState<{ en: MyEntry; sit: Situation; ctx: string } | null>(null);
  const [cancelled, setCancelled] = useState<string | null>(null);
  const [trying, setTrying] = useState(false);
  const fetchNow = useRef<(() => Promise<void>) | null>(null);

  // Cada consulta e cada ação mudam o número: resposta de uma consulta que saiu antes não sobrescreve o
  // que veio depois (nem desfaz o "vou sair" ou o "não vou poder ir" que acabou de ser feito).
  const generation = useRef(0);
  const listKey = useRef<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!s.municipality) return;
      let active = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      // Trocou de município ou de conta: nada da lista anterior fica na tela (voltar à aba não apaga).
      const key = `${s.municipality}:${s.token ?? ""}`;
      if (listKey.current !== key) {
        listKey.current = key;
        setEntries(null);
      }
      const fetch = async () => {
        const mine = ++generation.current;
        try {
          const l = await s.api.get<MyEntry[]>(`/v1/municipalities/${s.municipality}/mine`);
          if (!active || mine !== generation.current) return;
          setEntries(l);
          setError(null);
        } catch (err) {
          if (active && mine === generation.current) setError(errorNotice(err));
        }
      };
      // Ao vivo (plano do WebSocket): com a conta, a fila vem pelo canal; conectado, a consulta espera e volta
      // sozinha quando ele cai. Ao voltar para o primeiro plano, reconecta na hora.
      let connected = false;
      const live = s.token
        ? new LiveClient({
            url: liveUrl(API_URL),
            path: `/v1/municipalities/${s.municipality}/mine`,
            token: s.token,
            socket: (url) => new WebSocket(url) as unknown as LiveSocket,
            onView: (body) => {
              if (!active) return;
              ++generation.current;
              setEntries(body as MyEntry[]);
              setError(null);
            },
            onConnected: (c) => {
              connected = c;
            },
          })
        : null;
      live?.start();
      const foreground = AppState.addEventListener("change", (state) => {
        if (state === "active") live?.reconnectNow();
      });
      // A próxima consulta sai só depois da resposta desta (rede lenta não empilha consultas).
      const loop = async () => {
        if (!connected) await fetch();
        if (active) timer = setTimeout(loop, QUERY_INTERVAL_MS);
      };
      fetchNow.current = fetch;
      void loop();
      return () => {
        active = false;
        fetchNow.current = null;
        if (timer) clearTimeout(timer);
        foreground.remove();
        live?.stop();
      };
    }, [s.api, s.municipality, s.token]),
  );
  /** Atualização otimista depois de uma ação: invalida as consultas que já estavam no ar. */
  const update: typeof setEntries = (f) => {
    generation.current++;
    setEntries(f);
  };

  const now = Date.now();
  const list = (entries ?? []).map((en) => {
    const sit = entrySituation(en, now);
    return { en, sit, summary: entrySummary(en, sit, now) };
  });
  const turn = list.find(
    (x): x is typeof x & { sit: Extract<Situation, { kind: "turn" }> } =>
      x.sit.kind === "turn" && !seen.includes(`${x.en.entryId}:${x.en.call?.at}`),
  );

  /** "não vou poder ir" e "vou sair" de uma entrada, iguais no cartão e na tela da fila. */
  /** RN-CONF-01/04: confirmar ou recusar a data que a unidade marcou. */
  const sendAnswer = (en: MyEntry, r: "confirm" | "refuse") => {
    setAnswering(en.entryId);
    s.api
      .post<{ state: string }>(`/v1/municipalities/${s.municipality}/entries/${en.entryId}/${r}`)
      .then((res) => {
        update((l) =>
          (l ?? []).map((x) =>
            x.entryId === en.entryId
              ? { ...x, state: res.state, confirmationDeadline: null, ...(r === "refuse" ? { session: null } : {}) }
              : x,
          ),
        );
        if (r === "refuse") Alert.alert("tudo certo", refusalNotice(res.state));
        void fetchNow.current?.();
      })
      .catch((err) => Alert.alert("não deu certo", errorMessage(err)))
      .finally(() => setAnswering(null));
  };

  const actionsOf = (en: MyEntry, sit: Situation) => ({
    answer:
      sit.kind !== "allocated" || answering === en.entryId
        ? null
        : (r: "confirm" | "refuse") =>
            r === "confirm"
              ? sendAnswer(en, r)
              : Alert.alert(
                  "não pode nesta data?",
                  en.refusalEnds
                    ? "a vaga fica para outra pessoa e, como esta já é a segunda data recusada, o pedido é encerrado."
                    : "a vaga fica para outra pessoa. você continua na lista, com a mesma data de entrada.",
                  [
                    { text: "voltar", style: "cancel" },
                    { text: "não posso", style: "destructive", onPress: () => sendAnswer(en, "refuse") },
                  ],
                ),
    redo: canRedo(en)
      ? () =>
          router.push({
            pathname: "/inscricao/[sessionId]",
            params: {
              sessionId: SIGN_UP_PATH.redo,
              entryId: en.entryId,
              queueId: en.queueId,
              queue: en.queue,
              unit: en.unit,
              forMe: en.forMe ? "1" : "0",
            },
          })
      : null,
    // RN-CANC-01: a API diz quando o "não vou poder ir" vale.
    onCancel: en.canCancel
      ? () => {
          setCancelled(null);
          setCancel({ en, sit, ctx: context(en) });
        }
      : null,
    leaving:
      leaving === en.entryId
        ? null
        : () => {
            // RN-PRES-02: volta a remoto mantendo a posição; um toque por vez.
            setLeaving(en.entryId);
            s.api
              .post(`/v1/municipalities/${s.municipality}/entries/${en.entryId}/leaving`)
              .then(() => {
                update((l) => (l ?? []).map((x) => (x.entryId === en.entryId ? { ...x, itemState: "remote" } : x)));
                void fetchNow.current?.();
              })
              .catch((err) => Alert.alert("não deu certo", errorMessage(err)))
              .finally(() => setLeaving(null));
          },
  });

  return {
    entries,
    list,
    error,
    trying,
    cancelled,
    turn: turn
      ? {
          entryId: turn.en.entryId,
          ticket: turn.sit.ticket,
          room: turn.sit.room,
          dismiss: () => {
            const key = `${turn.en.entryId}:${turn.en.call?.at}`;
            SEEN_TURNS.add(key);
            setSeen((v) => [...v, key]);
          },
        }
      : null,
    tryAgain: async () => {
      setTrying(true);
      await fetchNow.current?.();
      setTrying(false);
    },
    actionsOf,
    /** Os cartões de uma lista, com as ações certas de cada um; tocar abre a tela da fila. */
    cards: (items: typeof list, variant: "highlight" | "list" = "highlight") =>
      items.map(({ en, sit }) => (
        <CareCard
          key={en.entryId}
          en={en}
          sit={sit}
          variant={variant}
          {...actionsOf(en, sit)}
          onOpen={() => router.push({ pathname: "/fila/[entryId]", params: { entryId: en.entryId } })}
        />
      )),
    /** A gaveta do "não vou poder ir"; vai uma vez na tela. */
    sheet: (
      <ConfirmCancellation
        target={cancel}
        close={() => setCancel(null)}
        confirm={async (entryId) => {
          await s.api.post(`/v1/municipalities/${s.municipality}/entries/${entryId}/cancel`);
          const notice = cancel ? cancellationNotice(cancel.sit) : cancellationNotice({ kind: "confirmed" });
          update((l) => (l ?? []).filter((x) => x.entryId !== entryId));
          setCancel(null);
          setCancelled(notice);
          void fetchNow.current?.();
        }}
      />
    ),
  };
}

/**
 * As abas de baixo do paciente, com o número em "atendimentos" em todas as telas. Quem já tem a lista
 * (hoje, atendimentos) passa `lista`; as outras abas buscam uma vez ao entrar na tela, sem repetir.
 */
export function PatientTabs({ current, list }: { current: AppTab; list?: { summary: { group: string } }[] }) {
  const s = useSession();
  const [fetched, setFetched] = useState<{ summary: { group: string } }[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (list || !s.municipality) return;
      let active = true;
      const now = Date.now();
      s.api
        .get<MyEntry[]>(`/v1/municipalities/${s.municipality}/mine`)
        .then((l) => {
          if (active) setFetched(l.map((en) => ({ summary: entrySummary(en, entrySituation(en, now), now) })));
        })
        // Sem rede, a aba só fica sem o número; a tela segue normal.
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }, [list, s.api, s.municipality]),
  );
  return <Tabs current={current} count={tabCount(list ?? fetched ?? [])} />;
}

/** O sininho do topo, em todas as telas com conta: abre a tela dos avisos, que mostra como eles estão. */
export function NoticeBell() {
  const s = useSession();
  if (!s.token || !s.notices) return null;
  return <BellButton off={s.notices.kind !== "on"} onPress={() => router.push("/avisos")} />;
}

export function NoticeBanner() {
  const s = useSession();
  if (!s.notices || s.notices.kind === "on") return null;
  const withoutRequest = s.notices.kind === "off" && !s.notices.canRequest;
  return (
    <Banner
      kind="notice"
      title="os avisos estão desligados"
      text="sem eles, você só sabe a hora de sair com o app aberto."
      action={{ text: withoutRequest ? "abrir os ajustes" : "ligar os avisos", onPress: () => void s.turnOnNotices() }}
    />
  );
}

// --- Aba "hoje" (design de 2026-11-16): o bilhete, as linhas e as ações raras numa gaveta ---

const TODAY_BACKGROUND = "#f4f7f8";
const SHADOW: ViewStyle = {
  shadowColor: "#0c2e4e",
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 2,
};

export { TODAY_BACKGROUND };

/** O bilhete do atendimento que mais pede ação agora: a faixa, o que é, o picote, a senha enorme e o botão. */
export function DayTicketCard({
  en,
  sit,
  answer,
  onOpen,
  onMore,
}: {
  en: MyEntry;
  sit: Situation;
  answer: ((r: "confirm" | "refuse") => void) | null;
  onOpen: () => void;
  onMore: () => void;
}) {
  const b = ticketCardFor(en, sit);
  return (
    <View style={[{ backgroundColor: COLOR.surface, borderRadius: 22, overflow: "hidden" }, SHADOW]}>
      <TicketBandRow
        text={b.banner}
        background={b.done ? COLOR.call : COLOR.action}
        Icon={b.done ? CircleCheck : undefined}
        onMore={b.done ? undefined : onMore}
      />
      <Tappable onOpen={onOpen} en={en} style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, gap: 2 }}>
        <Text style={{ fontFamily: FONT.extra, fontSize: 21, lineHeight: 27, color: COLOR.ink }}>
          {en.queue.toLowerCase()}
        </Text>
        <SoftText style={{ fontSize: 16, lineHeight: 22 }}>
          {en.unit}
          {en.forMe ? "" : `, para ${properName(en.person)}`}
        </SoftText>
      </Tappable>
      <Perforation />
      <View style={{ alignItems: "center", gap: 10, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18 }}>
        {b.done ? (
          <>
            {b.done.split("\n").map((line, i) => (
              <Text
                key={line}
                style={{
                  fontFamily: i === 0 ? FONT.extra : FONT.bold,
                  fontSize: i === 0 ? 18 : 16,
                  color: i === 0 ? COLOR.successInk : COLOR.inkMuted,
                  textAlign: "center",
                }}
              >
                {line}
              </Text>
            ))}
            <Button
              text="ver no histórico"
              variant="text"
              onPress={() => router.push({ pathname: "/atendimentos", params: { aba: "historico" } })}
            />
          </>
        ) : b.ticket ? (
          <>
            <Text style={{ fontFamily: FONT.extra, fontSize: 13, letterSpacing: 1.2, color: COLOR.inkMuted }}>
              SUA SENHA
            </Text>
            <Text style={{ fontFamily: FONT.extra, fontSize: 56, lineHeight: 62, color: COLOR.primary900 }}>
              {b.ticket}
            </Text>
          </>
        ) : (
          <SoftText style={{ textAlign: "center" }}>
            {b.button === "confirm"
              ? `${en.session ? shortWindow(en.session, en.timeZone) : ""}`
              : "a senha sai quando a fila abrir."}
          </SoftText>
        )}
        {b.button === "qr" ? (
          <View style={{ alignSelf: "stretch" }}>
            <Button text="cheguei: ler o QR" icon={QrCode} onPress={() => router.push("/check-in")} />
          </View>
        ) : null}
        {b.button === "confirm" ? (
          <View style={{ alignSelf: "stretch" }}>
            {answer ? <Button text="vou, confirmar" onPress={() => answer("confirm")} /> : <Loading />}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const shortWindow = (s: { start: string; end: string; breaks: { start: string; end: string }[] }, timeZone: string) =>
  `${isToday(s.start, Date.now(), timeZone) ? "hoje" : shortDay(s.start, timeZone)}, das ${sessionHours(s, timeZone)}`;

/** A faixa do bilhete: o que fazer agora, com o "⋯" das ações raras. */
function TicketBandRow({
  text,
  background,
  Icon,
  onMore,
}: {
  text: string;
  background: string;
  Icon?: LucideIcon;
  /** Sem `onMore`, a faixa não tem o "⋯" (o bilhete do check-in). */
  onMore?: () => void;
}) {
  // Só a troca anima ("venha agora!" → "você está na unidade" → "atendido!"): a faixa que já estava na tela, não.
  const first = useRef(text).current;
  const still = text === first;
  return (
    <View
      style={{
        backgroundColor: background,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingLeft: 18,
        paddingRight: 8,
        paddingVertical: 6,
      }}
    >
      <Appear
        key={text}
        kind="rise"
        still={still}
        duration={MOTION.enter}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}
      >
        {Icon ? (
          <Appear still={still} from={0.9} duration={MOTION.enter}>
            <Icon size={20} color="#ffffff" strokeWidth={2.4} />
          </Appear>
        ) : null}
        <Text style={{ flex: 1, fontFamily: FONT.extra, fontSize: 18, lineHeight: 24, color: "#ffffff" }}>{text}</Text>
      </Appear>
      {onMore ? (
        <TappableArea
          label="mais opções"
          onPress={onMore}
          style={(pressed) => ({ padding: 10, borderRadius: 999, opacity: pressed ? 0.6 : 1 })}
        >
          <Ellipsis size={24} color="#ffffff" strokeWidth={2.6} />
        </TappableArea>
      ) : (
        <View style={{ height: 44 }} />
      )}
    </View>
  );
}

/** Cartão branco com borda e relevo, para não se misturar com o cinza-claro (resultados do check-in). */
export const RAISED: ViewStyle = {
  backgroundColor: COLOR.surface,
  borderRadius: 22,
  borderWidth: 2,
  borderBottomWidth: 5,
  borderColor: "#dbe3e6",
  overflow: "hidden",
};

/** O bilhete verde depois do QR: "você está na unidade", o serviço, o picote, a senha e a posição numa pílula. */
export function ArrivedTicket({ en, now }: { en: MyEntry; now: number }) {
  return (
    <View style={RAISED}>
      <TicketBandRow text="você está na unidade" background={COLOR.call} Icon={Building2} />
      <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, gap: 2 }}>
        <Text style={{ fontFamily: FONT.extra, fontSize: 20, lineHeight: 26, color: COLOR.ink }}>
          {en.queue.toLowerCase()}
        </Text>
        <SoftText style={{ fontSize: 16, lineHeight: 22 }}>
          {en.unit}
          {en.forMe ? "" : `, para ${properName(en.person)}`}
        </SoftText>
      </View>
      <Perforation />
      <View style={{ alignItems: "center", gap: 10, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18 }}>
        <Text style={{ fontFamily: FONT.extra, fontSize: 14, letterSpacing: 1.2, color: COLOR.inkMuted }}>
          SUA SENHA
        </Text>
        <Text style={{ fontFamily: FONT.extra, fontSize: 56, lineHeight: 62, color: COLOR.primary900 }}>
          {en.ticket}
        </Text>
        <View
          style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: COLOR.successBg }}
        >
          <Text style={{ fontFamily: FONT.extra, fontSize: 16, lineHeight: 22, color: COLOR.successInk }}>
            {arrivedPill(en, now)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const BAND_BACKGROUND: Record<Tone, string> = {
  blue: COLOR.action,
  green: COLOR.call,
  yellow: COLOR.warningInk,
  red: COLOR.dangerInk,
  gray: COLOR.inkMuted,
};

/**
 * O bilhete da tela da fila (A + C): a faixa da situação com o "⋯", "SUA SENHA", a senha enorme e, na fila, a
 * posição e o tempo em dois quadros. O serviço e a unidade ficam no topo da tela, não aqui.
 */
export function QueueTicket({ en, sit, onMore }: { en: MyEntry; sit: Situation; onMore: () => void }) {
  const band = ticketBand(en, sit);
  const h = queueHighlight(en, sit);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[{ backgroundColor: COLOR.surface, borderRadius: 22, overflow: "hidden" }, SHADOW]}
    >
      <TicketBandRow
        text={band.text}
        background={BAND_BACKGROUND[band.tone]}
        Icon={band.icon === "unit" ? Building2 : House}
        onMore={onMore}
      />
      <View style={{ alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 }}>
        {h.ticket ? (
          <>
            <Text style={{ fontFamily: FONT.extra, fontSize: 14, letterSpacing: 1.2, color: COLOR.inkMuted }}>
              SUA SENHA
            </Text>
            <Text
              accessibilityLabel={`senha ${h.ticket}`}
              adjustsFontSizeToFit
              numberOfLines={1}
              style={{
                fontFamily: FONT.extra,
                fontSize: 52,
                lineHeight: 60,
                color: h.struck ? COLOR.inkMuted : COLOR.primary900,
                textDecorationLine: h.struck ? "line-through" : "none",
              }}
            >
              {h.ticket}
            </Text>
          </>
        ) : (
          <SoftText style={{ textAlign: "center" }}>a senha sai quando a fila abrir.</SoftText>
        )}
        {h.position !== undefined ? (
          <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
            <TicketFigure value={`${h.position}º`} legend="na fila" />
            <TicketFigure {...waitFigure(h)} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

function TicketFigure({ value, legend }: { value: string; legend: string }) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderRadius: 16,
        backgroundColor: COLOR.primary50,
      }}
    >
      <Text style={{ fontFamily: FONT.extra, fontSize: 24, lineHeight: 30, color: COLOR.actionPressed }}>{value}</Text>
      <Text
        style={{ fontFamily: FONT.bold, fontSize: 13, lineHeight: 17, color: COLOR.actionPressed, textAlign: "center" }}
      >
        {legend}
      </Text>
    </View>
  );
}

const TAKE_ALONG: [LucideIcon, string][] = [
  [FileText, "o papel do encaminhamento"],
  [IdCard, "um documento com foto"],
  [CreditCard, "o cartão do SUS"],
];

/** RN-CHAM-04 (protótipo do app, B): o que levar para o outro serviço. Na remoção pelo SAMU, quem leva é a equipe. */
export function TakeAlong() {
  return (
    <View
      accessibilityRole="list"
      accessibilityLabel="leve com você"
      style={{
        gap: 8,
        padding: 16,
        borderRadius: 20,
        borderWidth: 2,
        borderBottomWidth: 4,
        borderColor: COLOR.line,
        backgroundColor: COLOR.surface,
      }}
    >
      <Text style={{ fontFamily: FONT.extra, fontSize: 16, lineHeight: 22, color: COLOR.ink }}>leve com você</Text>
      {TAKE_ALONG.map(([Icon, text]) => (
        <View key={text} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: COLOR.primary50,
            }}
          >
            <Icon size={17} color={COLOR.action} strokeWidth={2.4} />
          </View>
          <Text style={{ fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: COLOR.ink }}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

/** Avisos desligados, na tela da fila: uma linha amarela curta com "ligar". */
export function NoticeLine() {
  const s = useSession();
  if (!s.notices || s.notices.kind === "on") return null;
  const settings = s.notices.kind === "off" && !s.notices.canRequest;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingLeft: 14,
        paddingRight: 4,
        borderRadius: 14,
        backgroundColor: COLOR.warningBg,
      }}
    >
      <BellOff size={18} color={COLOR.warningInk} strokeWidth={2.4} />
      <Text style={{ flex: 1, fontFamily: FONT.extra, fontSize: 15, lineHeight: 20, color: COLOR.warningInk }}>
        avisos desligados
      </Text>
      <Button
        variant="text"
        size="medium"
        text={settings ? "abrir os ajustes" : "ligar"}
        onPress={() => void s.turnOnNotices()}
      />
    </View>
  );
}

/** O corte do bilhete: linha tracejada com dois meios-círculos na cor do fundo. */
function Perforation() {
  const hole: ViewStyle = {
    position: "absolute",
    top: -12,
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: TODAY_BACKGROUND,
  };
  return (
    <View style={{ height: 0 }}>
      <View style={{ marginHorizontal: 18, borderTopWidth: 2, borderStyle: "dashed", borderColor: COLOR.line }} />
      <View style={[hole, { left: -12 }]} />
      <View style={[hole, { right: -12 }]} />
    </View>
  );
}

/** Um atendimento de "também hoje": o quadro com a posição, o serviço e uma frase curta. */
export function DayRow({ en, sit, onOpen }: { en: MyEntry; sit: Situation; onOpen: () => void }) {
  const l = rowFor(sit);
  return (
    <TappableArea
      label={`${en.queue.toLowerCase()}, ${l.sentence}`}
      onPress={onOpen}
      style={(pressed) => ({
        ...SHADOW,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: 18,
        backgroundColor: pressed ? COLOR.primary50 : COLOR.surface,
      })}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: COLOR.primary50,
        }}
      >
        {l.box ? (
          <Text style={{ fontFamily: FONT.extra, fontSize: 19, color: COLOR.actionPressed }}>{l.box}</Text>
        ) : (
          <Hourglass size={22} color={COLOR.action} strokeWidth={2.4} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: FONT.extra, fontSize: 17, lineHeight: 23, color: COLOR.ink }}>
          {en.queue.toLowerCase()}
        </Text>
        <Small>{l.sentence}</Small>
      </View>
      <ChevronRight size={22} color="#9aa3a5" strokeWidth={2.5} />
    </TappableArea>
  );
}

/** "mais opções" do bilhete: só as ações que valem na situação. */
export function TicketCardOptions({
  target,
  close,
  actions,
  onQueueScreen = false,
}: {
  target: { en: MyEntry; sit: Situation } | null;
  close: () => void;
  /** Na própria tela da fila, sem "ver o caminho do dia". */
  onQueueScreen?: boolean;
  actions: (
    en: MyEntry,
    sit: Situation,
  ) => {
    answer: ((r: "confirm" | "refuse") => void) | null;
    redo: (() => void) | null;
    onCancel: (() => void) | null;
    leaving: (() => void) | null;
  };
}) {
  const [worsened, setWorsened] = useState(false);
  const a = target ? actions(target.en, target.sit) : null;
  const present =
    target && (target.sit.kind === "position" || target.sit.kind === "no_estimate") ? target.sit.present : false;
  const doIt = (f: (() => void) | null | undefined) => () => {
    close();
    f?.();
  };
  return (
    <Sheet
      open={target !== null}
      close={() => {
        setWorsened(false);
        close();
      }}
    >
      {target && a ? (
        <>
          <Text style={{ fontFamily: FONT.extra, fontSize: 20, lineHeight: 26, color: COLOR.ink }}>
            {target.en.queue.toLowerCase()}
          </Text>
          {onQueueScreen ? null : (
            <Button
              text="ver o caminho do dia"
              variant="secondary"
              onPress={doIt(() => router.push({ pathname: "/fila/[entryId]", params: { entryId: target.en.entryId } }))}
            />
          )}
          {present && a.leaving ? (
            <Button text="vou sair um pouco" variant="secondary" onPress={doIt(a.leaving)} />
          ) : null}
          {target.sit.kind === "allocated" && a.answer ? (
            <Button text="não posso nesta data" variant="secondary" onPress={doIt(() => a.answer?.("refuse"))} />
          ) : null}
          {a.redo ? (
            <Button variant="text" text="minha situação mudou: responder de novo" onPress={doIt(a.redo)} />
          ) : null}
          {present && !worsened ? (
            <Button variant="dangerText" text="meus sintomas pioraram" onPress={() => setWorsened(true)} />
          ) : null}
          {present && worsened ? (
            <View style={{ gap: 10 }}>
              <Banner kind="danger" title="seus sintomas pioraram?" text={WORSENED_GUIDANCE} />
              <CallButton text="ligar para o SAMU (192)" number="192" variant="secondary" />
            </View>
          ) : null}
          {a.onCancel ? (
            <Button variant="dangerText" text={cancellationText(target.sit).button} onPress={doIt(a.onCancel)} />
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}
