"use client";

import { OCCUPATIONS, type Occupation } from "@fila-saude/domain";
import type { QueueInput } from "@fila-saude/schemas/queues";
import { Button, buttonVariants } from "@fila-saude/ui/components/button";
import { Item } from "@fila-saude/ui/components/item";
import { OptionCard, SummaryRow, TagToggle } from "@fila-saude/ui/components/option-card";
import { Textarea } from "@fila-saude/ui/components/textarea";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { Segmented } from "@fila-saude/ui/components/toggle-group";
import {
  ArrowRightLeftIcon,
  ClockIcon,
  FlagIcon,
  HeartPulseIcon,
  LandmarkIcon,
  MinusIcon,
  PlusIcon,
  SmartphoneIcon,
  StoreIcon,
  TagIcon,
  TicketIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FormField, Text } from "@/components/form";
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
import { errorMessage } from "@/lib/forms/errors";
import {
  type Arrival,
  changedFields,
  isInternalDraft,
  type QueueDraft,
  queueBody,
  type Release,
  STEPS_LABEL,
  type Step,
  steps,
  TEMPLATES,
} from "@/lib/forms/queue";

export type WizardMode = "new" | "edit" | "duplicate";

const ARRIVALS: { id: Arrival; title: string; text: string; example: string; icon: typeof SmartphoneIcon }[] = [
  {
    id: "app",
    title: "pelo app",
    text: "a pessoa escolhe o dia e entra de casa",
    example: "por exemplo, vacina e curativo",
    icon: SmartphoneIcon,
  },
  {
    id: "desk",
    title: "pelo balcão",
    text: "a recepção inclui quem chega sem app",
    example: "por exemplo, quem chega à unidade",
    icon: StoreIcon,
  },
  {
    id: "regulation",
    title: "pela regulação",
    text: "a central marca a vaga",
    example: "por exemplo, especialidades",
    icon: LandmarkIcon,
  },
  {
    id: "forward",
    title: "encaminhada por outra fila",
    text: "quem atende manda a pessoa para cá",
    example: "por exemplo, a consulta depois da triagem",
    icon: ArrowRightLeftIcon,
  },
];
const ARRIVAL_LABEL = Object.fromEntries(ARRIVALS.map((a) => [a.id, a.title])) as Record<Arrival, string>;
const RELEASES: { id: Release; label: string }[] = [
  { id: "opening", label: "até a abertura" },
  { id: "24h", label: "até 24 h antes" },
  { id: "3d", label: "até 3 dias antes" },
];
const RELEASE_LABEL = Object.fromEntries(RELEASES.map((r) => [r.id, r.label])) as Record<Release, string>;
const MINUTES = [5, 10, 15, 20, 30];
type Other = { id: string; name: string };

/**
 * Criar, editar ou duplicar uma fila (painel-fila.md, AD-085): uma pergunta por tela, o Dr. Lino explicando, e o
 * resumo no fim (editar e duplicar começam por ele).
 */
export function QueueWizard({
  mode,
  initial,
  others,
  onClose,
  save,
}: {
  mode: WizardMode;
  initial: QueueDraft;
  /** As outras filas da unidade (os destinos possíveis). */
  others: Other[];
  onClose: () => void;
  save: (body: QueueInput) => Promise<void>;
}) {
  const [d, setD] = useState(initial);
  const [step, setStep] = useState<Step>(mode === "new" ? "start" : "summary");
  /** Aberta pelo resumo: a pergunta sozinha, com cancelar e pronto. */
  const [single, setSingle] = useState<{ before: QueueDraft } | null>(null);
  const [fromTemplate, setFromTemplate] = useState(false);
  const [praise, setPraise] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [sound, toggleSound] = useSound();
  const lesson = useRef<HTMLDivElement>(null);
  const praiseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(praiseTimer.current ?? undefined), []);

  const order = useMemo(() => steps(d, mode), [d, mode]);
  const index = Math.max(0, order.indexOf(step));
  const changed = mode === "edit" ? changedFields(initial, d) : [];
  const set = (p: Partial<QueueDraft>) => setD((x) => ({ ...x, ...p }));

  const missing = stepProblem(step, d);
  const go = useCallback((to: Step) => {
    setError(null);
    setStep(to);
  }, []);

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
      setSingle(null);
      return go("summary");
    }
    const to = order[index - 1];
    if (to) go(to);
  }

  async function finish() {
    setSending(true);
    setError(null);
    try {
      await save(queueBody(d));
      if (sound) beep(CHEER);
      setDone(true);
      confetti(lesson.current);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  // Enter continua em qualquer tela (fora do campo de texto longo).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || done || step === "summary" || step === "start") return;
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const total = order.length;
  return (
    <WizardFrame
      frameRef={lesson}
      index={index}
      total={total}
      done={done}
      sound={sound}
      toggleSound={toggleSound}
      onClose={onClose}
    >
      {done ? (
        <Done
          title={mode === "edit" ? "fila salva!" : "fila criada!"}
          text={
            mode === "edit"
              ? "As mudanças valem a partir da próxima sessão."
              : "Na sessão você escolhe as salas e divide as vagas entre os caminhos."
          }
        >
          <Button variant="secondary" onClick={onClose}>
            Voltar para as filas
          </Button>
          <Link href="/sessoes" className={buttonVariants()}>
            Abrir uma sessão
          </Link>
        </Done>
      ) : (
        <>
          <Ask
            title={
              step === "summary" && mode === "edit" ? `O que você quer mudar na ${initial.name}?` : STEPS_LABEL[step]
            }
            says={say(step, d, mode)}
            missing={step !== "start" && step !== "summary" ? missing : null}
            error={error}
          >
            <Question
              step={step}
              d={d}
              set={set}
              others={others}
              mode={mode}
              changed={changed}
              fromTemplate={fromTemplate}
              open={(s) => {
                setSingle({ before: d });
                go(s);
              }}
              chooseTemplate={(t) => {
                setD(t);
                setFromTemplate(true);
                go("summary");
              }}
              startBlank={() => next()}
            />
          </Ask>
          <Footer
            step={step}
            mode={mode}
            single={single !== null}
            praise={praise}
            problem={missing}
            first={index === 0}
            changedCount={changed.length}
            fromTemplate={fromTemplate}
            sending={sending}
            back={back}
            next={next}
            finish={finish}
            discard={() => setD(initial)}
            changeTemplate={() => {
              setFromTemplate(false);
              go("start");
            }}
          />
        </>
      )}
    </WizardFrame>
  );
}

/** O que falta para continuar nesta pergunta (`null`: pode seguir). */
function stepProblem(step: Step, d: QueueDraft): string | null {
  if (step === "name" && !d.name.trim()) return "dê um nome à fila";
  if (step === "channels" && d.channels.length === 0) return "escolha ao menos um jeito de chegar";
  if (step === "prefix" && !/^[A-Za-z]{1,3}$/.test(d.prefix.trim())) return "de 1 a 3 letras";
  if (step === "occupations" && !d.classifiesRisk && d.occupations.length === 0) return "escolha quem atende";
  if (step === "destinations" && !d.ends && d.destinations.length === 0) return "escolha ao menos uma fila";
  if (step === "time" && !(d.averageTimeMin >= 1)) return "ao menos 1 minuto";
  if (step === "summary") {
    if (!isInternalDraft(d) && !d.prefix.trim()) return "falta a letra da senha";
    if (!d.name.trim()) return "falta o nome";
  }
  return null;
}

/** O que o Dr. Lino diz em cada pergunta. */
function say(step: Step, d: QueueDraft, mode: WizardMode): string {
  switch (step) {
    case "start":
      return "Escolha um modelo pronto ou comece do zero. Dá para mudar tudo no resumo.";
    case "name":
      return "É o nome que aparece no app, no painel e na TV.";
    case "channels":
      if (isInternalDraft(d))
        return "Só encaminhada: é uma fila interna. Não aparece no app; abre junto com a fila que encaminha.";
      if (d.channels.length > 1) return "Mais de um caminho: as vagas se dividem entre eles ao abrir a sessão.";
      return "Marque todos os jeitos de chegar a esta fila.";
    case "release":
      return "Depois do prazo, a sobra de um caminho vai para quem precisar.";
    case "prefix":
      return `A senha fica assim: ${d.prefix.trim().toUpperCase() || "T"}-001. A letra é única na unidade.`;
    case "risk":
      return d.classifiesRisk
        ? "Pela Resolução Cofen 661/2021, só o enfermeiro classifica o risco. Para o técnico, crie uma fila de Acolhimento."
        : "Com classificação, o enfermeiro dá a cor de cada pessoa e a fila se ordena por ela.";
    case "occupations":
      return "Só quem tem uma destas ocupações chama nas salas desta fila.";
    case "destinations":
      return "Destino lotado vai para a reserva; destino que não abriu fica marcado até abrir.";
    case "time":
      return "É só o ponto de partida da previsão: ela se ajusta com os atendimentos do dia.";
    case "summary":
      return mode === "duplicate" ? "Copiei a fila. Falta só a letra nova da senha." : "Toque no que quiser mudar.";
  }
}

function Question({
  step,
  d,
  set,
  others,
  mode,
  changed,
  fromTemplate,
  open,
  chooseTemplate,
  startBlank,
}: {
  step: Step;
  d: QueueDraft;
  set: (p: Partial<QueueDraft>) => void;
  others: Other[];
  mode: WizardMode;
  changed: Step[];
  fromTemplate: boolean;
  open: (s: Step) => void;
  chooseTemplate: (d: QueueDraft) => void;
  startBlank: () => void;
}) {
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  switch (step) {
    case "start":
      return (
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Modelos">
          {TEMPLATES.map((t) => (
            <OptionCard
              key={t.name}
              kind="radio"
              checked={false}
              icon={FlagIcon}
              title={t.name}
              text={t.says}
              onChoose={() => chooseTemplate(t.draft)}
            />
          ))}
          <OptionCard kind="radio" checked={false} icon={PlusIcon} title="começar do zero" onChoose={startBlank} />
        </div>
      );
    case "name":
      return (
        <div className="flex flex-col gap-4">
          <FormField label="Nome">
            <Text autoFocus placeholder="Triagem" value={d.name} onChange={(name) => set({ name })} />
          </FormField>
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((t) => (
              <TagToggle
                key={t.name}
                pressed={d.name === t.name}
                onToggle={() => set({ name: t.name })}
                label={t.name}
              />
            ))}
          </div>
          <FormField label="Descrição (opcional)">
            <Textarea
              value={d.description}
              placeholder="Ajuda a pessoa a saber se é aqui que ela deve entrar."
              onChange={(e) => set({ description: e.target.value })}
            />
          </FormField>
        </div>
      );
    case "channels":
      return (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {ARRIVALS.map((a) => (
              <OptionCard
                key={a.id}
                kind="check"
                checked={d.channels.includes(a.id)}
                icon={a.icon}
                title={a.title}
                text={a.text}
                example={a.example}
                onChoose={() => set({ channels: toggle(d.channels, a.id) })}
              />
            ))}
          </div>
          {d.channels.includes("app") ? (
            <Item variant="outline" className="flex-col items-stretch gap-2 border-dashed p-3">
              <span className="font-semibold">Pelo app, a pessoa precisa mostrar o papel da requisição?</span>
              <Segmented
                label="Requisição pelo app"
                current={d.appReferral ? "yes" : "no"}
                change={(v) => set({ appReferral: v === "yes" })}
                options={[
                  { id: "no", label: "não" },
                  { id: "yes", label: "sim, manda a foto" },
                ]}
              />
            </Item>
          ) : null}
        </div>
      );
    case "release":
      return (
        <div className="flex flex-col gap-3">
          {d.channels.map((c) => (
            <Item key={c} variant="outline" className="flex-col items-stretch gap-2 p-3">
              <span className="font-semibold">{ARRIVAL_LABEL[c]}</span>
              <Segmented
                label={`Prazo de ${ARRIVAL_LABEL[c]}`}
                current={d.release[c] ?? "opening"}
                change={(v) => set({ release: { ...d.release, [c]: v } })}
                options={RELEASES}
              />
            </Item>
          ))}
        </div>
      );
    case "prefix":
      return (
        <div className="flex flex-col items-center gap-4">
          <FormField label="Letra da senha">
            <Text
              autoFocus
              maxLength={3}
              value={d.prefix}
              onChange={(prefix) => set({ prefix: prefix.replace(/[^A-Za-z]/g, "").toUpperCase() })}
            />
          </FormField>
          <div className="flex flex-col items-center gap-2">
            <small className="font-semibold text-muted-foreground">a senha fica</small>
            <Ticket size="lg">{d.prefix || "T"}-001</Ticket>
          </div>
        </div>
      );
    case "risk":
      return (
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Classificação de risco">
          <OptionCard
            kind="radio"
            checked={d.classifiesRisk}
            icon={HeartPulseIcon}
            title="com classificação"
            text="o enfermeiro dá a cor; a fila se ordena por ela"
            onChoose={() => set({ classifiesRisk: true })}
          />
          <OptionCard
            kind="radio"
            checked={!d.classifiesRisk}
            icon={UsersIcon}
            title="sem classificação"
            text="a ordem é a da chegada e da prioridade legal"
            onChoose={() => set({ classifiesRisk: false })}
          />
        </div>
      );
    case "occupations":
      return (
        <div className="flex flex-wrap gap-2.5">
          {(Object.keys(OCCUPATIONS) as Occupation[])
            .filter((o) => OCCUPATIONS[o].roles.length > 0)
            .map((o) => (
              <TagToggle
                key={o}
                pressed={d.occupations.includes(o)}
                onToggle={() => set({ occupations: toggle(d.occupations, o) })}
                label={OCCUPATIONS[o].label}
              />
            ))}
        </div>
      );
    case "destinations":
      return (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Depois daqui">
            <OptionCard
              kind="radio"
              checked={d.ends}
              icon={FlagIcon}
              title="o atendimento termina aqui"
              onChoose={() => set({ ends: true })}
            />
            <OptionCard
              kind="radio"
              checked={!d.ends}
              icon={ArrowRightLeftIcon}
              title="vai para outra fila"
              onChoose={() => set({ ends: false })}
            />
          </div>
          {!d.ends ? (
            others.length === 0 ? (
              <p className="text-sm text-neutral-600">
                Ainda não há outra fila nesta unidade. Crie a de destino primeiro.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2.5">
                  {others.map((o) => (
                    <TagToggle
                      key={o.id}
                      pressed={d.destinations.includes(o.id)}
                      onToggle={() => set({ destinations: toggle(d.destinations, o.id) })}
                      label={o.name}
                    />
                  ))}
                </div>
                {d.destinations.length > 1 ? (
                  <div className="flex flex-col gap-2">
                    <span className="font-semibold">Qual já vem marcada?</span>
                    <Segmented
                      label="A mais comum"
                      current={d.mostCommon ?? ""}
                      change={(mostCommon) => set({ mostCommon })}
                      options={d.destinations.map((id) => ({
                        id,
                        label: others.find((o) => o.id === id)?.name ?? "?",
                      }))}
                    />
                  </div>
                ) : null}
              </>
            )
          ) : null}
        </div>
      );
    case "time":
      return (
        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-5">
            <Button
              variant="secondary"
              size="icon"
              icon={MinusIcon}
              aria-label="Menos um minuto"
              disabled={d.averageTimeMin <= 1}
              onClick={() => set({ averageTimeMin: d.averageTimeMin - 1 })}
            />
            <span className="min-w-28 text-center text-6xl leading-none font-semibold">
              {d.averageTimeMin}
              <small className="block text-base font-semibold text-muted-foreground">min</small>
            </span>
            <Button
              variant="secondary"
              size="icon"
              icon={PlusIcon}
              aria-label="Mais um minuto"
              onClick={() => set({ averageTimeMin: d.averageTimeMin + 1 })}
            />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {MINUTES.map((m) => (
              <TagToggle
                key={m}
                pressed={d.averageTimeMin === m}
                onToggle={() => set({ averageTimeMin: m })}
                label={`${m} min`}
              />
            ))}
          </div>
        </div>
      );
    case "summary":
      return <Summary d={d} others={others} open={open} changed={changed} mode={mode} fromTemplate={fromTemplate} />;
  }
}

function Summary({
  d,
  others,
  open,
  changed,
  mode,
}: {
  d: QueueDraft;
  others: Other[];
  open: (s: Step) => void;
  changed: Step[];
  mode: WizardMode;
  fromTemplate: boolean;
}) {
  const internal = isInternalDraft(d);
  const name = (id: string) => others.find((o) => o.id === id)?.name ?? "?";
  const groups: { title: string; rows: React.ReactNode[] }[] = [
    {
      title: "O que é",
      rows: [
        <SummaryRow
          key="name"
          icon={TagIcon}
          label="nome"
          onOpen={() => open("name")}
          changed={changed.includes("name")}
        >
          {d.name || "—"}
        </SummaryRow>,
        ...(internal
          ? []
          : [
              <SummaryRow
                key="prefix"
                icon={TicketIcon}
                label="senha"
                onOpen={() => open("prefix")}
                changed={changed.includes("prefix")}
              >
                <span className="text-primary">
                  {d.prefix ? `${d.prefix}-001` : mode === "duplicate" ? "escolha a letra nova" : "falta a letra"}
                </span>
              </SummaryRow>,
            ]),
      ],
    },
    {
      title: "Quem chega",
      rows: [
        <SummaryRow
          key="channels"
          icon={SmartphoneIcon}
          label="como chega"
          onOpen={() => open("channels")}
          changed={changed.includes("channels") || changed.includes("release")}
        >
          {d.channels.map((c) => (
            <Pill key={c}>
              {c === "app" && d.appReferral ? "pelo app, com requisição" : ARRIVAL_LABEL[c]}
              {d.channels.length > 1 ? ` · ${RELEASE_LABEL[d.release[c] ?? "opening"]}` : ""}
            </Pill>
          ))}
        </SummaryRow>,
      ],
    },
    {
      title: "Quem atende",
      rows: [
        <SummaryRow
          key="risk"
          icon={HeartPulseIcon}
          label="classificação de risco"
          onOpen={() => open("risk")}
          changed={changed.includes("risk")}
        >
          {d.classifiesRisk ? "com classificação" : "sem classificação"}
        </SummaryRow>,
        <SummaryRow
          key="occupations"
          icon={UsersIcon}
          label="quem atende"
          onOpen={() => open("occupations")}
          changed={changed.includes("occupations")}
          locked={d.classifiesRisk ? "fixo pela classificação de risco" : null}
        >
          {(d.classifiesRisk ? (["nurse"] as Occupation[]) : d.occupations).map((o) => (
            <Pill key={o}>{OCCUPATIONS[o].label}</Pill>
          ))}
        </SummaryRow>,
        <SummaryRow
          key="time"
          icon={ClockIcon}
          label="tempo médio"
          onOpen={() => open("time")}
          changed={changed.includes("time")}
        >
          {d.averageTimeMin} min
        </SummaryRow>,
      ],
    },
    {
      title: "Depois daqui",
      rows: [
        <SummaryRow
          key="destinations"
          icon={ArrowRightLeftIcon}
          label="para onde vai"
          onOpen={() => open("destinations")}
          changed={changed.includes("destinations")}
        >
          {d.ends || d.destinations.length === 0
            ? "o atendimento termina aqui"
            : d.destinations.map((id) => (
                <Pill key={id}>
                  {name(id)}
                  {d.destinations.length > 1 && id === d.mostCommon ? " · já vem marcada" : ""}
                </Pill>
              ))}
        </SummaryRow>,
      ],
    },
  ];
  return <SummaryGroups groups={groups} />;
}

function Footer({
  step,
  mode,
  single,
  praise,
  problem,
  first,
  changedCount,
  fromTemplate,
  sending,
  back,
  next,
  finish,
  discard,
  changeTemplate,
}: {
  step: Step;
  mode: WizardMode;
  single: boolean;
  praise: string | null;
  problem: string | null;
  first: boolean;
  changedCount: number;
  fromTemplate: boolean;
  sending: boolean;
  back: () => void;
  next: () => void;
  finish: () => void;
  discard: () => void;
  changeTemplate: () => void;
}) {
  const bar = BAR;
  if (praise) return <PraiseBar text={praise} />;
  if (step === "start") return <div className={bar} />;
  if (step === "summary") {
    if (mode === "edit")
      return (
        <div className={bar}>
          {changedCount > 0 ? (
            <Button variant="text" onClick={discard}>
              Descartar
            </Button>
          ) : (
            <span />
          )}
          <Button
            variant="success"
            disabled={changedCount === 0 || problem !== null}
            loading={sending}
            onClick={finish}
          >
            {changedCount === 0
              ? "Nada alterado"
              : `Salvar ${changedCount} ${changedCount === 1 ? "alteração" : "alterações"}`}
          </Button>
        </div>
      );
    return (
      <div className={bar}>
        {fromTemplate ? (
          <Button variant="text" onClick={changeTemplate}>
            Trocar o modelo
          </Button>
        ) : (
          <Button variant="secondary" onClick={back}>
            Voltar
          </Button>
        )}
        <Button variant="success" disabled={problem !== null} loading={sending} onClick={finish}>
          {problem ?? (mode === "duplicate" ? "Duplicar fila" : "Criar fila")}
        </Button>
      </div>
    );
  }
  return (
    <div className={bar}>
      {single ? (
        <Button variant="text" onClick={back}>
          Cancelar
        </Button>
      ) : (
        <Button variant="secondary" disabled={first} onClick={back}>
          Voltar
        </Button>
      )}
      <Button disabled={problem !== null} onClick={next}>
        {single ? "Pronto" : "Continuar"}
      </Button>
    </div>
  );
}
