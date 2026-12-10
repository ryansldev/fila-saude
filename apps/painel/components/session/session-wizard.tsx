"use client";

import { type Channel, isInternal, type QueueSetup, sessionMode, type UnitHours } from "@fila-saude/domain";
import type { Session, SessionInput } from "@fila-saude/schemas/session";
import {
  CalendarIcon,
  DoorOpenIcon,
  FileTextIcon,
  FlagIcon,
  LandmarkIcon,
  ListIcon,
  MinusIcon,
  PlusIcon,
  SmartphoneIcon,
  StoreIcon,
  TicketIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { FormField, Text } from "@/components/form";
import { Bands } from "@/components/session/bands";
import { Button } from "@/components/ui/button";
import { OptionCard, SummaryRow, TagToggle } from "@/components/ui/option-card";
import {
  Ask,
  BAR,
  beep,
  CHEER,
  confetti,
  Done,
  Pill,
  PRAISE,
  PraiseBar,
  SummaryGroups,
  useSound,
  WizardFrame,
} from "@/components/wizard/frame";
import { errorMessage, sendingErrors } from "@/lib/forms/errors";
import { bandsText, pathChoices, todayInTimeZone, validDay } from "@/lib/forms/session";
import {
  busyRoomsAt,
  draftFromSession,
  EMPTY_SESSION,
  lastSessionOf,
  nextDayLike,
  roomStatus,
  SESSION_STEP_LABEL,
  type SessionDraft,
  type SessionStep,
  sessionBody,
  sessionStepProblem,
  sessionSteps,
  sessionWarning,
  shortDay,
  slotChannels,
  totalSlots,
} from "@/lib/forms/session-wizard";

type Queue = QueueSetup & { active: boolean };
type Room = { id: string; name: string };

const CHANNEL: Record<Exclude<Channel, "forward">, { title: string; who: string; icon: typeof SmartphoneIcon }> = {
  app: { title: "pelo app", who: "quem escolhe o dia de casa", icon: SmartphoneIcon },
  app_referral: { title: "pelo app, com requisição", who: "quem manda a foto do papel", icon: FileTextIcon },
  desk: { title: "pelo balcão", who: "quem chega sem app", icon: StoreIcon },
  regulation: { title: "pela regulação", who: "a central marca a vaga", icon: LandmarkIcon },
};

const label = (c: Channel) => (c === "forward" ? "encaminhada" : CHANNEL[c].title);
const dayText = (day: string, timeZone: string) => shortDay(`${day}T15:00:00.000Z`, timeZone);

/**
 * Abrir uma sessão (painel-sessao.md, AD-085): a fila de entrada abre o caminho inteiro, com as salas de cada fila e
 * as vagas de cada caminho de chegada. Fila que já teve sessão começa pelo resumo da última.
 */
export function SessionWizard({
  queues,
  rooms,
  recent,
  daySessions,
  ready,
  loadError,
  day: initialDay,
  timeZone,
  hours,
  onDay,
  onClose,
  save,
}: {
  queues: Queue[];
  rooms: Room[];
  /** As sessões das últimas semanas: a última de cada fila preenche o resumo. */
  recent: Session[];
  /** As sessões do dia escolhido (as salas ocupadas no horário). */
  daySessions: Session[];
  /** As listas já chegaram: antes disso, a fila não se escolhe e a sessão não se cria (o resumo sairia errado). */
  ready: { recent: boolean; day: boolean };
  /** Uma das listas não carregou. */
  loadError: string | null;
  day: string;
  timeZone: string;
  /** O horário da unidade, para o aviso de sessão fora dele (decisão 1); nulo enquanto não chegou. */
  hours: UnitHours | null;
  /** O dia mudou: a página busca as sessões dele. */
  onDay: (day: string) => void;
  onClose: () => void;
  save: (body: SessionInput) => Promise<void>;
}) {
  const [d, setD] = useState<SessionDraft>(EMPTY_SESSION);
  const [day, setDay] = useState(initialDay);
  // O dia escolhido na página, de quando a tela abriu (a base do dia sugerido, troque a fila quantas vezes for).
  const pageDay = useRef(initialDay);
  const [step, setStep] = useState<SessionStep>("queue");
  const [single, setSingle] = useState<{ before: SessionDraft; day: string } | null>(null);
  const [fromLast, setFromLast] = useState<Session | null>(null);
  const [praise, setPraise] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [sound, toggleSound] = useSound();
  const frame = useRef<HTMLDivElement>(null);
  const praiseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(praiseTimer.current ?? undefined), []);

  const entries = queues.filter((q) => q.active && !isInternal(q));
  const queue = queues.find((q) => q.id === d.queueId);
  const names = useMemo(() => new Map(queues.map((q) => [q.id, q.name])), [queues]);
  const path = pathChoices(d.queueId, queues);
  const order = sessionSteps(queue);
  const index = Math.max(0, order.indexOf(step));
  const busy = busyRoomsAt(daySessions, day, d.bands, timeZone, null);
  // As salas da última sessão primeiro (painel-sessao.md).
  const lastRooms = new Set(fromLast?.rooms.map((r) => r.roomId) ?? []);
  const byLast = [...rooms].sort((a, b) => Number(lastRooms.has(b.id)) - Number(lastRooms.has(a.id)));
  const set = (p: Partial<SessionDraft>) => setD((x) => ({ ...x, ...p }));
  const changeDay = (to: string) => {
    setDay(to);
    onDay(to);
  };

  const missing = sessionStepProblem(step, d, path);
  // No resumo, o primeiro problema de qualquer pergunta (ex.: a sala da última sessão está ocupada hoje).
  // Decisão 1: fora do horário, só o aviso e o botão "Abrir mesmo assim"; nada bloqueia.
  const warning = sessionWarning(hours, day, d.bands);
  const blocking = !ready.day
    ? "Carregando as salas do dia…"
    : (order.map((s) => sessionStepProblem(s, d, path)).find((p) => p !== null) ??
      (Object.values(d.rooms)
        .flat()
        .some((id) => busy.includes(id))
        ? "uma das salas está ocupada nesse horário"
        : null));

  function go(to: SessionStep) {
    setError(null);
    setStep(to);
  }

  function next() {
    if (missing) return;
    if (single) {
      setSingle(null);
      return go("summary");
    }
    const to = order[index + 1];
    if (!to) return;
    if (sound) beep([660]);
    setPraise(PRAISE[index % PRAISE.length] ?? null);
    if (praiseTimer.current) clearTimeout(praiseTimer.current);
    praiseTimer.current = setTimeout(() => setPraise(null), 700);
    go(to);
  }

  function back() {
    if (single) {
      setD(single.before);
      changeDay(single.day);
      setSingle(null);
      return go("summary");
    }
    const to = order[index - 1];
    if (to) go(to);
  }

  function chooseQueue(id: string) {
    // A mesma fila de novo (pelo resumo): volta sem perder o que já mudou.
    if (id === d.queueId) {
      setSingle(null);
      return go(single || fromLast ? "summary" : "when");
    }
    setSingle(null);
    const last = lastSessionOf(id, recent, Date.now());
    const chosen = queues.find((q) => q.id === id);
    if (last) {
      setD(draftFromSession(last, timeZone, { queues, roomIds: rooms.map((r) => r.id) }));
      setFromLast(last);
      // O dia vem como o próximo do mesmo dia da semana (a partir do dia escolhido na página, se for adiante).
      const today = todayInTimeZone(timeZone);
      changeDay(nextDayLike(last, pageDay.current > today ? pageDay.current : today, timeZone, Date.now()));
      return go("summary");
    }
    setFromLast(null);
    const channels = chosen ? slotChannels(chosen) : [];
    setD({ ...EMPTY_SESSION, queueId: id, slots: Object.fromEntries(channels.map((c) => [c, 0])) });
    go("when");
  }

  async function finish() {
    const body = sessionBody(d, day, timeZone, queues);
    if (!body.ok) return setError(body.error);
    setSending(true);
    setError(null);
    try {
      await save(body.body);
      if (sound) beep(CHEER);
      setDone(true);
      confetti(frame.current);
    } catch (err) {
      // A recusa por campo da API (ex.: "a fila já tem uma sessão nesse horário") aparece com o motivo.
      const e = sendingErrors(err);
      setError(e.general ?? Object.values(e.fields)[0] ?? errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  const open = (s: SessionStep) => {
    setSingle({ before: d, day });
    go(s);
  };

  return (
    <WizardFrame
      frameRef={frame}
      index={index}
      total={order.length}
      done={done}
      sound={sound}
      toggleSound={toggleSound}
      onClose={onClose}
    >
      {done ? (
        <Done
          title="sessão criada!"
          text={`${queue?.name ?? ""}, ${dayText(day, timeZone)}, ${d.bands.map((b) => `${b.start}–${b.end}`).join(" e ")}, ${totalSlots(d)} pessoas.`}
        >
          <Button variant="secondary" onClick={onClose}>
            Voltar para as sessões
          </Button>
          <Button
            onClick={() => {
              setD(EMPTY_SESSION);
              setFromLast(null);
              setDone(false);
              go("queue");
            }}
          >
            Abrir outra
          </Button>
        </Done>
      ) : (
        <>
          <Ask
            title={SESSION_STEP_LABEL[step]}
            says={say(step, queue, queues, fromLast, timeZone)}
            missing={step !== "queue" && step !== "summary" ? missing : null}
            error={error ?? loadError}
          >
            {step === "queue" ? (
              <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Filas de entrada">
                {entries.map((q) => {
                  const inPath = pathChoices(q.id, queues).slice(1);
                  const last = lastSessionOf(q.id, recent, Date.now());
                  return (
                    <OptionCard
                      key={q.id}
                      kind="radio"
                      checked={d.queueId === q.id}
                      icon={TicketIcon}
                      title={q.name}
                      text={inPath.length > 0 ? `abre junto: ${inPath.map((p) => p.label).join(", ")}` : "só esta fila"}
                      example={
                        last
                          ? `última: ${shortDay(last.start, timeZone)}, ${bandsText(last, timeZone).join(" e ")}`
                          : undefined
                      }
                      disabled={!ready.recent}
                      onChoose={() => chooseQueue(q.id)}
                    />
                  );
                })}
                {entries.length === 0 && ready.recent ? (
                  <p className="text-slate-600">Nenhuma fila de entrada nesta unidade. Crie uma em Filas.</p>
                ) : null}
              </div>
            ) : null}
            {step === "when" ? (
              <div className="flex flex-col gap-4">
                <FormField label="Dia">
                  <Text type="date" className="w-44" value={day} onChange={(v) => validDay(v) && changeDay(v)} />
                </FormField>
                <Bands bands={d.bands} error={undefined} onChange={(bands) => set({ bands })} />
              </div>
            ) : null}
            {step === "rooms" ? (
              <div className="flex flex-col gap-5">
                {path.map((p) => (
                  <div key={p.id} className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2">
                      <h3 className="font-black">{p.label}</h3>
                      {p.id !== d.queueId ? <Pill>só neste caminho</Pill> : null}
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {byLast.map((r) => {
                        const st = roomStatus(r.id, p.id, d, busy, names);
                        const chosen = (d.rooms[p.id] ?? []).includes(r.id);
                        return (
                          <TagToggle
                            key={r.id}
                            label={r.name}
                            pressed={chosen}
                            note={st.free ? null : st.why}
                            onToggle={() =>
                              set({
                                rooms: {
                                  ...d.rooms,
                                  [p.id]: chosen
                                    ? (d.rooms[p.id] ?? []).filter((x) => x !== r.id)
                                    : [...(d.rooms[p.id] ?? []), r.id],
                                },
                              })
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
                {rooms.length === 0 ? (
                  <p className="text-slate-600">Nenhuma sala nesta unidade. Cadastre uma em Salas.</p>
                ) : null}
              </div>
            ) : null}
            {step === "slots" && queue ? (
              <div className="flex flex-col gap-3">
                {slotChannels(queue).map((c) => {
                  const ch = CHANNEL[c as Exclude<Channel, "forward">];
                  const n = d.slots[c] ?? 0;
                  const put = (v: number) => set({ slots: { ...d.slots, [c]: Math.max(0, v) } });
                  return (
                    <div
                      key={c}
                      className="flex items-center gap-3.5 rounded-[18px] border-2 border-b-4 border-[var(--ds-line)] p-3.5"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary">
                        <ch.icon className="size-5" aria-hidden />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-black">{ch.title}</span>
                        <span className="text-sm text-slate-600">{ch.who}</span>
                      </span>
                      <Button
                        variant="secondary"
                        size="icon"
                        icon={MinusIcon}
                        aria-label={`Menos uma vaga ${ch.title}`}
                        disabled={n <= 0}
                        onClick={() => put(n - 1)}
                      />
                      <Text
                        aria-label={`Vagas ${ch.title}`}
                        inputMode="numeric"
                        className="w-16 text-center font-black"
                        value={String(n)}
                        onChange={(v) => put(Number(v.replace(/\D/g, "").slice(0, 4)) || 0)}
                      />
                      <Button
                        variant="secondary"
                        size="icon"
                        icon={PlusIcon}
                        aria-label={`Mais uma vaga ${ch.title}`}
                        onClick={() => put(n + 1)}
                      />
                    </div>
                  );
                })}
                <p className="text-right text-lg font-black">total {totalSlots(d)} pessoas</p>
              </div>
            ) : null}
            {step === "access" ? (
              <div className="flex flex-col gap-4">
                <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Vaga pelo app">
                  <OptionCard
                    kind="radio"
                    checked={d.visibility === "public"}
                    icon={ZapIcon}
                    title="inscrição direta"
                    text="escolhe o dia e já entra; lotou, vai para a reserva"
                    onChoose={() => set({ visibility: "public" })}
                  />
                  <OptionCard
                    kind="radio"
                    checked={d.visibility === "private"}
                    icon={ListIcon}
                    title="lista de espera"
                    text="o agendador encaixa quem espera"
                    onChoose={() => set({ visibility: "private", waivesPreRegistration: false })}
                  />
                </div>
                {d.visibility === "public" ? (
                  <div className="flex">
                    <TagToggle
                      label="dispensar o pré-cadastro (ex.: plantão)"
                      pressed={d.waivesPreRegistration}
                      onToggle={() => set({ waivesPreRegistration: !d.waivesPreRegistration })}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
            {step === "summary" ? (
              <SummaryGroups
                groups={[
                  {
                    title: "O que abre",
                    rows: [
                      <SummaryRow key="queue" icon={FlagIcon} label="fila" onOpen={() => open("queue")}>
                        {queue?.name ?? "—"}
                        {path.slice(1).map((p) => (
                          <Pill key={p.id}>+ {p.label}</Pill>
                        ))}
                      </SummaryRow>,
                    ],
                  },
                  {
                    title: "Quando",
                    rows: [
                      <SummaryRow key="when" icon={CalendarIcon} label="dia e horário" onOpen={() => open("when")}>
                        {dayText(day, timeZone)}
                        {d.bands.map((b) => (
                          <Pill key={`${b.start}-${b.end}`}>
                            {b.start}–{b.end}
                          </Pill>
                        ))}
                      </SummaryRow>,
                    ],
                  },
                  {
                    title: "Quem atende",
                    rows: path.map((p) => (
                      <SummaryRow
                        key={p.id}
                        icon={DoorOpenIcon}
                        label={`salas de ${p.label}`}
                        onOpen={() => open("rooms")}
                      >
                        {(d.rooms[p.id] ?? []).length === 0
                          ? "nenhuma sala"
                          : (d.rooms[p.id] ?? []).map((id) => (
                              <Pill key={id}>
                                {rooms.find((r) => r.id === id)?.name ?? "?"}
                                {busy.includes(id) ? " · ocupada" : ""}
                              </Pill>
                            ))}
                      </SummaryRow>
                    )),
                  },
                  {
                    title: "Quantas pessoas atende",
                    rows: [
                      <SummaryRow key="slots" icon={UsersIcon} label="vagas" onOpen={() => open("slots")}>
                        {totalSlots(d)} pessoas
                        {Object.entries(d.slots)
                          .filter(([, n]) => (n ?? 0) > 0)
                          .map(([c, n]) => (
                            <Pill key={c}>
                              {label(c as Channel)}: {n}
                            </Pill>
                          ))}
                      </SummaryRow>,
                      ...(order.includes("access")
                        ? [
                            <SummaryRow
                              key="access"
                              icon={SmartphoneIcon}
                              label="vaga pelo app"
                              onOpen={() => open("access")}
                            >
                              {d.visibility === "public" ? "inscrição direta" : "lista de espera"}
                              {d.visibility === "public" && d.waivesPreRegistration ? (
                                <Pill>sem pré-cadastro</Pill>
                              ) : null}
                            </SummaryRow>,
                          ]
                        : []),
                    ],
                  },
                ]}
              />
            ) : null}
            {step === "summary" && warning ? (
              <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                {warning}
              </p>
            ) : null}
          </Ask>
          {praise ? (
            <PraiseBar text={praise} />
          ) : step === "queue" ? (
            <div className={BAR}>
              {single ? (
                <Button variant="text" onClick={back}>
                  Cancelar
                </Button>
              ) : null}
            </div>
          ) : step === "summary" ? (
            <div className={BAR}>
              <Button variant="secondary" onClick={() => (fromLast ? open("queue") : go(order.at(-2) ?? "queue"))}>
                {fromLast ? "Trocar a fila" : "Voltar"}
              </Button>
              <Button variant="success" disabled={blocking !== null} loading={sending} onClick={finish}>
                {blocking ?? (warning ? "Abrir mesmo assim" : "Criar sessão")}
              </Button>
            </div>
          ) : (
            <div className={BAR}>
              {single ? (
                <Button variant="text" onClick={back}>
                  Cancelar
                </Button>
              ) : (
                <Button variant="secondary" onClick={back}>
                  Voltar
                </Button>
              )}
              <Button disabled={missing !== null} onClick={next}>
                {single ? "Pronto" : "Continuar"}
              </Button>
            </div>
          )}
        </>
      )}
    </WizardFrame>
  );
}

/** O que o Dr. Lino diz em cada pergunta. */
function say(
  step: SessionStep,
  queue: Queue | undefined,
  queues: Queue[],
  fromLast: Session | null,
  timeZone: string,
): string {
  switch (step) {
    case "queue":
      return "A fila de entrada abre o caminho inteiro: as filas internas para onde ela manda vêm junto.";
    case "when":
      return "O vão entre dois horários é a pausa de todas as salas.";
    case "rooms": {
      const own = (queue?.destinations ?? [])
        .map((id) => queues.find((q) => q.id === id))
        .filter((q): q is Queue => q !== undefined && !isInternal(q))
        .map((q) => q.name);
      return own.length > 0
        ? `${own.join(" e ")} ${own.length > 1 ? "têm" : "tem"} sessão própria: quem vai para lá é transferido para ela.`
        : "Uma sala chama de uma fila só por vez.";
    }
    case "slots":
      return "A sobra de um caminho fica livre para os outros no prazo que a fila definiu.";
    case "access":
      return "Vale só para esta sessão.";
    case "summary":
      return fromLast
        ? `Preenchi como a de ${shortDay(fromLast.start, timeZone)}. Toque no que quiser mudar.`
        : queue && sessionMode(queue.channels) === "regulated"
          ? "Sem o app entre os caminhos, a sessão é só para quem a regulação ou o balcão incluem."
          : "Toque no que quiser mudar.";
  }
}
