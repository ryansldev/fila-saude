"use client";

import { instantToLocal, OCCUPATIONS } from "@fila-saude/domain";
import type {
  ApiRiskLevel,
  EnteredRoom,
  RoomCommand,
  RoomOperation,
  StationRoom,
  StationRooms,
} from "@fila-saude/schemas/queue";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { notify } from "@fila-saude/ui/components/sonner";
import { ChevronDownIcon, ClockIcon, CoffeeIcon, DoorOpenIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { Notice, SidePanel } from "@/components/form";
import { PageHeader } from "@/components/page";
import { PausePanel } from "@/components/room/pause-panel";
import { RoomPanel } from "@/components/room/room-panel";
import { RoomPicker } from "@/components/room/room-picker";
import { ApiError } from "@/lib/api";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage } from "@/lib/forms/errors";
import { type Choice, defaultDestination, forwardBody, outcomeText, placeError } from "@/lib/forward";
import { closeBlocked, closeConfirm, closingFromError, noticeText } from "@/lib/room";
import { expelledFromRoom, needsConfirm, parseSaved, type SavedRoom, savedFor } from "@/lib/station-rooms";
import { levelColor } from "@/lib/triage";
import { useQuery } from "@/lib/use-query";

const KEY = "fila-painel:estacao";

function readSaved(): SavedRoom | null {
  try {
    return parseSaved(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

function writeSaved(v: SavedRoom | null) {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
  } catch {
    // vale só nesta página
  }
}

const occupationLabel = (o: string) => OCCUPATIONS[o as keyof typeof OCCUPATIONS]?.label.toLowerCase() ?? o;

const hourIn = (iso: string, timeZone: string) => instantToLocal(Date.parse(iso), timeZone).slice(11, 16);

/** O corpo de "pausar": a volta num horário, em minutos ou sem hora. */
type PauseBody = { at: string } | { inMin: number } | null;

/** Estação de chamada (T3.7): um paciente por vez; a tolerância só avisa (AD-006). */
export default function Room() {
  const api = useApi();
  const confirm = useConfirm();
  const { current } = useCurrentUnit(["operate_calls"]);
  // Sem o canal ao vivo (a lista não está nele): a cada 30 s e depois de entrar, sair ou assumir.
  const list = useQuery<StationRooms>(current ? `/v1/panel/units/${current}/station-rooms` : null, 30_000);
  const [roomId, setRoomId] = useState<string | null>(null);
  const roomIdRef = useRef(roomId);
  roomIdRef.current = roomId;
  const op = useQuery<RoomOperation>(roomId ? `/v1/panel/rooms/${roomId}/operation` : null, 3_000, {
    live: true,
  });
  // AD-087: o erro fica onde a pessoa agiu: `panel` embaixo dos botões da sala, `header` embaixo do cabeçalho (fechar,
  // pausar, computador novo), `occupant` na faixa de quem está na sala. Sucesso e informação vão para o toast.
  const [actionError, setActionError] = useState<{ where: "panel" | "header" | "occupant"; text: string } | null>(null);
  const errorAt = (where: "panel" | "header" | "occupant") => (actionError?.where === where ? actionError.text : null);
  const [sending, setSending] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Cor escolhida na triagem para quem está na sala; volta a nada a cada novo chamado e a cada mudança de
  // fase (desfazer o Compareceu, rechamar): uma cor de antes não pode ir junto sem ninguém escolher.
  const [color, setColor] = useState<ApiRiskLevel | null>(null);
  const inCall = op.detail?.called;
  const calledKey = inCall ? `${inCall.itemId}:${inCall.showedUpAt ?? ""}:${inCall.calledAt}` : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `calledKey` é o gatilho.
  useEffect(() => {
    setColor(null);
  }, [calledKey]);
  // AD-085: para onde vai quem está na sala; volta à mais comum a cada novo chamado (e a cada mudança de fase).
  const destinations = op.detail?.destinations ?? [];
  const [destination, setDestination] = useState<Choice | null>(null);
  // RN-CHAM-04: o nome do local de fora (só o médico) e o erro dele.
  const refersOutside = op.detail?.refersOutside ?? false;
  const [place, setPlace] = useState("");
  const [placeErr, setPlaceErr] = useState<string | null>(null);
  const destinationsKey = destinations.map((x) => x.queueId).join(",");
  // diff-guard-ok: a supressão já existia; só ganhou o gatilho `refersOutside` (o efeito reinicia a escolha a cada chamado).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `calledKey`, `destinationsKey` e `refersOutside` são os gatilhos.
  useEffect(() => {
    setDestination(defaultDestination(destinations, refersOutside));
    setPlace("");
    setPlaceErr(null);
  }, [calledKey, destinationsKey, refersOutside]);

  // AD-086 / estacao-sala.md: a sala é escolhida (entrar a ocupa). `pick`: a lista na página; `confirm`: "você está
  // na Triagem 1?" no primeiro acesso do dia; `in`: na sala. O painel lateral "trocar de sala" abre a mesma lista.
  const [mode, setMode] = useState<"loading" | "pick" | "confirm" | "in">("loading");
  const [switching, setSwitching] = useState(false);
  // Trocando de sala ou saindo ("computador novo"): a sala antiga liberada não é "tiraram você da sala".
  const [moving, setMoving] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const timeZone = list.detail?.timeZone ?? null;
  const today = timeZone ? instantToLocal(now, timeZone).slice(0, 10) : null;
  const rooms = list.detail?.rooms ?? [];
  const here = rooms.find((r) => r.id === roomId) ?? null;
  const saved = useMemo(() => (current ? readSaved() : null), [current]);
  const savedRoom = saved ? (rooms.find((r) => r.id === saved.roomId) ?? null) : null;

  // Trocou de unidade: larga a sala (e o aviso) da anterior na hora, sem esperar a lista nova.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `current` é o gatilho.
  useEffect(() => {
    setRoomId(null);
    setActionError(null);
    setMode("loading");
  }, [current]);

  async function enter(r: StationRoom, takeOver: boolean, auto = false): Promise<boolean> {
    if (takeOver) {
      const lock = r.occupancy.kind === "idle" ? r.occupancy : null;
      const ok = await confirm({
        title: `Assumir a ${r.name}?`,
        description: lock
          ? `A tela de ${lock.name} está parada há ${lock.idleMin} min. ${lock.name} sai da sala e vê quem assumiu, com “Não fui eu que saí” para avisar a coordenação.`
          : undefined,
        action: "Assumir a sala",
      });
      if (!ok) return false;
    }
    setSending(true);
    setMoving(true);
    setPickError(null);
    try {
      const res = await api.post<EnteredRoom>(`/v1/panel/rooms/${r.id}/enter`, { takeOver, auto });
      if (today) writeSaved(savedFor(r.id, today));
      setRoomId(r.id);
      setMode("in");
      setSwitching(false);
      setActionError(null);
      if (res.state === "took_over" && r.occupancy.kind === "idle")
        notify.ok(
          `Você assumiu a ${r.name} (${res.takeOversLastHour} de 3 na última hora). Na tela de ${r.occupancy.name} aparece quem assumiu, com “Não fui eu que saí”.`,
        );
      list.reload();
      return true;
    } catch (e) {
      // Entrando sozinha (a sala guardada) e recusada: a lista diz por quê, no cartão da sala.
      setPickError(
        auto && e instanceof ApiError && e.error === "room_occupied"
          ? `A ${r.name} está com outra pessoa agora. Escolha outra sala.`
          : errorMessage(e),
      );
      // Entrando sozinha ou pela pergunta do dia, a recusa leva à lista (lá estão "assumir" e as outras salas); já na
      // sala ("entrar na Triagem 1"), o aviso vai para a página.
      if (auto || mode === "confirm") setMode("pick");
      list.reload();
      return false;
    } finally {
      setSending(false);
      setMoving(false);
    }
  }

  // A primeira leitura da lista decide: sem sala guardada (ou ela sumiu), a lista; guardada e confirmada hoje, entra;
  // guardada de outro dia, pergunta.
  const autoEntering = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: decide uma vez por unidade, quando a lista chega.
  useEffect(() => {
    if (mode !== "loading" || !list.detail || !today || autoEntering.current) return;
    if (!saved || !savedRoom) return setMode("pick");
    if (needsConfirm(saved, today)) return setMode("confirm");
    // Uma vez só: a lista pode chegar de novo (a cada 30 s) enquanto o pedido de entrar não volta.
    autoEntering.current = true;
    void enter(savedRoom, false, true).finally(() => {
      autoEntering.current = false;
    });
  }, [mode, list.detail, today]);

  // A sala sumiu da lista (arquivada), na sala ou na pergunta do dia: volta à escolha, sem a sala guardada.
  useEffect(() => {
    if (mode === "confirm" && list.detail && !savedRoom) {
      writeSaved(null);
      setMode("pick");
      return;
    }
    if (mode !== "in" || !list.detail || !roomId || list.detail.rooms.some((r) => r.id === roomId)) return;
    writeSaved(null);
    setRoomId(null);
    setMode("pick");
    notify.info("A sala em que você estava foi removida. Escolha outra.");
  }, [mode, list.detail, roomId, savedRoom]);

  // Liberaram a sala (a gestão, ou a pessoa saiu em outra aba): a pessoa sai dela e volta à escolha, sem a sala guardada.
  const opRoom = op.detail?.room.id ?? null;
  const expelled = expelledFromRoom({ mode, roomId, opRoomId: opRoom, occupant: op.detail?.occupant, moving });
  useEffect(() => {
    if (!expelled) return;
    writeSaved(null);
    setRoomId(null);
    setSwitching(false);
    setMode("pick");
    setActionError(null);
    notify.info("Você não está mais nesta sala. Escolha a sala em que você está.");
    list.reload();
  }, [expelled, list.reload]);

  // A sala mudou de fila no dia: segue sozinha e avisa (a sala continua a mesma).
  const queueNow = here?.now ?? null;
  const lastQueue = useRef<{ room: string; id: string | null; name: string | null } | null>(null);
  useEffect(() => {
    if (!here) return;
    const before = lastQueue.current;
    lastQueue.current = { room: here.id, id: queueNow?.queueId ?? null, name: queueNow?.queue ?? null };
    if (!before || before.room !== here.id || !before.id || !queueNow || before.id === queueNow.queueId || !timeZone)
      return;
    notify.info(
      `Desde ${hourIn(queueNow.from, timeZone)} a ${here.name} chama da ${queueNow.queue} (antes: ${before.name}). A sala continua a mesma.`,
    );
  }, [here, queueNow, timeZone]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  /** "Computador novo": esquece a sala guardada e sai dela (se não houver ninguém chamado). */
  async function forget() {
    const left = roomId;
    if (left) {
      setMoving(true);
      try {
        await api.post(`/v1/panel/rooms/${left}/leave`, {});
      } catch (e) {
        setActionError({ where: "header", text: errorMessage(e) });
        return;
      } finally {
        setMoving(false);
      }
    }
    // Só depois de sair: com alguém chamado a API recusa, e a sala continua guardada aqui.
    writeSaved(null);
    setRoomId(null);
    setMode("pick");
    list.reload();
  }

  async function notMe() {
    if (!roomId) return;
    try {
      await api.post(`/v1/panel/rooms/${roomId}/not-me`, {});
      setActionError(null);
      notify.ok("Avisamos a coordenação. Escolha a sala em que você está.");
    } catch (e) {
      setActionError({ where: "occupant", text: errorMessage(e) });
    }
  }

  async function command(c: RoomCommand, refer = false, back: PauseBody = null) {
    // RN-EST-07: fechar é de verdade (a pausa é que é passageira), então confirma; a última aberta confirma o fim.
    const closing = op.detail?.room.closing ?? null;
    const blocked = c === "close" ? closeBlocked(closing, op.detail?.canCloseSession ?? false) : null;
    if (blocked) {
      setActionError({ where: "header", text: blocked });
      return;
    }
    if (
      c === "close" &&
      !(await confirm({ ...closeConfirm(op.detail?.room.name ?? "a estação", closing), danger: true }))
    )
      return;
    if (
      c === "no-show" &&
      !(await confirm({ title: "Marcar que o paciente não compareceu?", action: "Não compareceu", danger: true }))
    )
      return;
    // H3: na triagem, quem sai do chamado sai com a cor. Vermelho vai ao 1º lugar do atendimento;
    // encaminhar à emergência é a ação à parte, com confirmação (AD-059).
    const classifies = triage && Boolean(called) && (c === "call" || c === "finish");
    if (
      refer &&
      !(await confirm({
        title: "Encaminhar à emergência?",
        description: "A pessoa sai da fila de hoje desta unidade. Use quando ela precisa ir para outro serviço.",
        action: "Encaminhar",
        danger: true,
      }))
    )
      return;
    const endsCall = Boolean(called) && (c === "call" || c === "finish") && !refer;
    const missing = endsCall ? placeError(destination, place) : null;
    setPlaceErr(missing);
    if (missing) return;
    setSending(true);
    const asked = roomId;
    try {
      // AD-085: quem sai do chamado vai ao destino escolhido (encaminhar à emergência tira da fila, sem destino).
      const closesCall = Boolean(called) && (c === "call" || c === "finish");
      const forward = closesCall && !refer ? forwardBody(destinations, destination, place) : {};
      const body =
        classifies && color
          ? { confirmedRisk: color, ...(refer ? { refer: true } : {}), ...forward }
          : c === "close" && closing !== null
            ? { confirmed: true }
            : c === "pause"
              ? { back }
              : forward;
      const outcome =
        closesCall && !refer && called
          ? outcomeText({
              ticket: called.ticket,
              name: called.name,
              destinations,
              choice: destination,
              color: classifies && color ? levelColor(color).label : null,
              place,
            })
          : null;
      const r = await api.post<RoomOperation>(`/v1/panel/rooms/${asked}/${c}`, body);
      // Trocou de estação durante o pedido: a resposta é da anterior e não vai para a tela.
      if (roomIdRef.current !== asked) return;
      op.setDetail(r);
      if (c === "pause") setPausing(false);
      setActionError(null);
      if (outcome) notify.ok(outcome);
      // "Chamar o próximo" sem ninguém que esta estação possa chamar, ou a sessão que encerrou: diz o que houve.
      const after = noticeText(r.notice);
      if (after) notify.info(after);
    } catch (e) {
      // A recusa da pausa vai para dentro do painel lateral, que cobre o aviso da página.
      if (c === "pause") setPauseError(errorMessage(e));
      else setActionError({ where: c === "close" ? "header" : "panel", text: errorMessage(e) });
      // Outra estação fechou antes: o próximo toque já mostra a confirmação certa e manda `confirmed`.
      const now = closingFromError(e);
      const shown = op.detail;
      if (now !== null && shown && roomIdRef.current === asked) {
        op.setDetail({ ...shown, room: { ...shown.room, closing: now } });
      }
    } finally {
      setSending(false);
    }
  }

  const d = op.detail;
  // Diferença entre o relógio do servidor e o deste computador, medida na última resposta.
  const [deviation, setDeviation] = useState(0);
  useEffect(() => {
    if (d?.now) setDeviation(Date.parse(d.now) - Date.now());
  }, [d?.now]);
  const called = d?.called ?? null;
  // Deixou de dar para pausar (outra tela pausou, a unidade ficou sem sinal): o painel fecha e não volta sozinho.
  const canPause = Boolean(d?.room.pauseStartsAt);
  // A recusa que estava no painel vai para o aviso da página, para não sumir junto com ele.
  // Só com o painel aberto: uma recusa de antes (painel já fechado) não volta depois de outra ação.
  useEffect(() => {
    if (canPause) return;
    if (pausing && pauseError !== null) setActionError({ where: "header", text: pauseError });
    setPausing(false);
    setPauseError(null);
  }, [canPause, pausing, pauseError]);
  const triage = d?.room.stage === "triage";
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <PageHeader title="Estação" />
          {mode === "in" && d?.session && queueNow && timeZone ? (
            <span className="flex items-center gap-2">
              <Badge variant="info">{queueNow.queue}</Badge>
              <span className="text-sm font-bold text-muted-foreground">até {hourIn(queueNow.until, timeZone)}</span>
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {d?.session && d.servesQueue && d.occupant?.mine && d.room.closedAt === null && d.room.pause === null ? (
            <Button
              variant="secondary"
              size="compact"
              icon={CoffeeIcon}
              disabled={sending || called !== null || d.room.pauseStartsAt === null}
              title={called !== null ? "Finalize o atendimento antes." : undefined}
              onClick={() => {
                setPauseError(null);
                setPausing(true);
              }}
            >
              Pausar
            </Button>
          ) : null}
          {d?.session && d.servesQueue && d.occupant?.mine && d.room.closedAt === null ? (
            <Button
              variant="dangerText"
              size="compact"
              disabled={sending || called !== null}
              title={called !== null ? "Finalize o atendimento antes." : undefined}
              onClick={() => command("close")}
            >
              Fechar a estação
            </Button>
          ) : null}
          {mode === "in" && here ? (
            <>
              <Button
                variant="secondary"
                icon={DoorOpenIcon}
                aria-label={`Sala: ${here.name}. Trocar de sala`}
                onClick={() => setSwitching(true)}
              >
                {here.name}
                <ChevronDownIcon aria-hidden />
              </Button>
              <Button variant="text" size="compact" onClick={forget}>
                Computador novo
              </Button>
            </>
          ) : null}
        </div>
      </div>
      <Notice text={errorAt("header")} />
      <Notice text={(mode === "in" ? op.error : null) ?? list.error ?? null} />
      {mode === "pick" ? (
        <section className="flex flex-col gap-2 rounded-[18px] border border-border bg-card p-5 sm:p-7">
          <h2 className="text-xl font-semibold">Em qual sala você está?</h2>
          <p className="mb-4 max-w-[640px] text-neutral-600">
            Escolha a sala onde está este computador. Aparecem primeiro as que chamam agora uma fila que você atende.
            Ela fica guardada aqui.
          </p>
          <RoomPicker
            list={list.detail}
            error={pickError}
            current={null}
            sending={sending}
            onChoose={(r, takeOver) => void enter(r, takeOver)}
          />
        </section>
      ) : null}
      {mode === "confirm" && savedRoom ? (
        <section className="flex flex-col items-start gap-3 rounded-[18px] border border-border bg-card p-5 sm:p-7">
          <h2 className="text-xl font-semibold">Você está na {savedRoom.name}?</h2>
          <p className="max-w-[640px] text-neutral-600">
            É a sala guardada neste computador.
            {savedRoom.occupancy.kind !== "free" && savedRoom.occupancy.kind !== "mine"
              ? ` Agora ${savedRoom.occupancy.name} está nela.`
              : ""}{" "}
            Se você levou o computador para outra sala, toque em “Estou em outra sala”.
          </p>
          <Notice text={pickError} />
          <div className="flex flex-wrap gap-3">
            <Button disabled={sending} onClick={() => void enter(savedRoom, false)}>
              Sim, estou aqui
            </Button>
            <Button variant="secondary" disabled={sending} onClick={() => setMode("pick")}>
              Estou em outra sala
            </Button>
          </div>
        </section>
      ) : null}
      {mode === "in" && d?.occupant && !d.occupant.mine && d.occupant.tookOver ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-warning-border bg-warning-bg px-4 py-3">
          <p className="flex-1 font-bold text-warning-ink">
            {d.occupant.name} assumiu esta sala. Os comandos daqui não valem mais.
          </p>
          <Button variant="secondary" size="compact" onClick={notMe}>
            Não fui eu que saí
          </Button>
          <Button variant="secondary" size="compact" icon={DoorOpenIcon} onClick={() => setSwitching(true)}>
            Trocar de sala
          </Button>
          {errorAt("occupant") ? (
            <div className="basis-full">
              <Notice text={errorAt("occupant")} />
            </div>
          ) : null}
        </div>
      ) : null}
      {mode === "in" && d?.session && !d.servesQueue ? (
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-neutral-300 bg-card px-4 py-4">
          <p className="flex-1 font-semibold text-foreground">
            {queueNow
              ? `A ${queueNow.queue} é atendida por ${queueNow.occupations.map(occupationLabel).join(" ou ")}.`
              : "A fila desta sala agora é de outra ocupação."}{" "}
            {here?.later.find((s) => s.serves) && timeZone
              ? `Às ${hourIn((here.later.find((s) => s.serves) ?? here.later[0]).from, timeZone)} a sala chama uma fila sua; ela aparece aqui sozinha.`
              : ""}
          </p>
          <Button variant="secondary" size="compact" icon={DoorOpenIcon} onClick={() => setSwitching(true)}>
            Trocar de sala
          </Button>
        </div>
      ) : null}
      {mode === "in" && d && (d.session === null || d.servesQueue) ? (
        d.session === null ? (
          <div className="flex items-center gap-4 rounded-lg border border-dashed border-neutral-300 bg-card px-4 py-4">
            <span className="flex size-10 items-center justify-center rounded-lg bg-neutral-100 text-muted-foreground">
              <ClockIcon className="size-5" aria-hidden />
            </span>
            <div className="flex-1">
              {here?.later[0] && timeZone ? (
                <p className="font-semibold text-foreground">
                  Às {hourIn(here.later[0].from, timeZone)} a {here.name} chama da {here.later[0].queue}; a fila aparece
                  aqui sozinha.
                </p>
              ) : (
                <>
                  <p className="font-semibold text-foreground">Nada nesta sala agora</p>
                  <p className="text-sm text-neutral-600">Quando a recepção abrir uma sessão, a fila aparece aqui.</p>
                </>
              )}
            </div>
            <Button variant="secondary" size="compact" icon={DoorOpenIcon} onClick={() => setSwitching(true)}>
              Trocar de sala
            </Button>
          </div>
        ) : (
          <RoomPanel
            op={d}
            color={color}
            onChooseColor={setColor}
            destination={destination}
            onChooseDestination={(c) => {
              setDestination(c);
              setPlaceErr(null);
            }}
            place={place}
            onPlace={(v) => {
              setPlace(v);
              setPlaceErr(null);
            }}
            placeError={placeErr}
            onCommand={command}
            sending={sending}
            error={errorAt("panel")}
            now={now + deviation}
          />
        )
      ) : null}
      {d?.room.pauseStartsAt ? (
        <PausePanel
          open={pausing}
          error={pauseError}
          onClose={() => {
            setPausing(false);
            setPauseError(null);
          }}
          startsAt={d.room.pauseStartsAt}
          timeZone={d.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}
          now={now + deviation}
          sending={sending}
          onPause={(back) => command("pause", false, back)}
        />
      ) : null}
      <SidePanel open={switching} onClose={() => setSwitching(false)} title="Trocar de sala">
        <RoomPicker
          list={list.detail}
          error={pickError}
          current={roomId}
          sending={sending}
          onChoose={(r, takeOver) =>
            void (r.id === roomId && d?.occupant?.mine ? setSwitching(false) : enter(r, takeOver))
          }
        />
      </SidePanel>
    </div>
  );
}
