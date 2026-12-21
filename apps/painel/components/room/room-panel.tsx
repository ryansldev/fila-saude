import type { ApiRiskLevel, RoomCommand, RoomOperation } from "@fila-saude/schemas/queue";
import { Button } from "@fila-saude/ui/components/button";
import { RiskPicker } from "@fila-saude/ui/components/risk-picker";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  CoffeeIcon,
  DoorClosedIcon,
  FootprintsIcon,
  HeartIcon,
  MegaphoneIcon,
  PauseIcon,
  SmartphoneIcon,
  TriangleAlertIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Notice } from "@/components/form";
import { DestinationPicker } from "@/components/room/destination-picker";
import { type Choice, outsideKind } from "@/lib/forward";
import { stopwatch } from "@/lib/queue";
import {
  askingNotice,
  calledPhase,
  callWait,
  closedText,
  oldestPill,
  pausedPill,
  pausedText,
  scheduledBand,
  servingBand,
  waiting,
  waitText,
} from "@/lib/room";
import { canRefer, levelColor, needsClassify, priorityText, TRIAGE_COLORS } from "@/lib/triage";
import { cn } from "@/lib/utils";

type Props = {
  op: RoomOperation;
  color: ApiRiskLevel | null;
  onChooseColor: (level: ApiRiskLevel) => void;
  /** AD-085: o destino de quem sai do chamado (a fila ou "end", não encaminhar). */
  destination: Choice | null;
  onChooseDestination: (c: Choice) => void;
  /** RN-CHAM-04: o nome do local de fora e o erro dele (só em "outro serviço" sem nome). */
  place: string;
  onPlace: (v: string) => void;
  placeError: string | null;
  onCommand: (c: RoomCommand, refer?: boolean) => void;
  sending: boolean;
  /** AD-087: o erro do último comando, logo abaixo dos botões. */
  error: string | null;
  /** Hora do servidor (já com o desvio do relógio). */
  now: number;
};

function Pill({ icon, tone = "neutral", children }: { icon: ReactNode; tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold",
        TONES[tone],
      )}
    >
      {icon}
      {children}
    </span>
  );
}
type Tone = "neutral" | "alert" | "late" | "room";
const TONES: Record<Tone, string> = {
  neutral: "border-border bg-card text-neutral-700",
  alert: "border-warning-border bg-warning-bg text-warning-ink",
  late: "border-danger-border bg-danger-bg text-danger-ink",
  room: "border-success-border bg-success-bg text-success-ink",
};

const ICON = "size-3.5";

/** Quem aguarda na unidade (na ordem de chamada) e quem está a caminho: senha e primeiro nome. */
function RoomQueue({ op, now }: { op: RoomOperation; now: number }) {
  const old = oldestPill(op.oldest, now);
  const more = (n: number, shown: number) =>
    n > shown ? (
      <span className="rounded-lg border border-border px-2 py-1 text-xs font-bold">+{n - shown}</span>
    ) : null;
  return (
    <section
      aria-label="Fila da estação"
      className="grid gap-4 rounded-lg border border-border bg-card px-4 py-3 md:grid-cols-[1.4fr_1fr]"
    >
      <div className="flex flex-col gap-2">
        <h2 className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-foreground">
          <UsersIcon className={cn(ICON, "text-success-ink")} aria-hidden />
          aguardando na unidade
          <span className="rounded-full bg-neutral-100 px-2">{op.waiting}</span>
          {old ? (
            <Pill tone={old.late ? "late" : "alert"} icon={<ClockIcon className="size-3" aria-hidden />}>
              {old.text}
            </Pill>
          ) : null}
        </h2>
        <ul className="flex flex-wrap gap-1.5">
          {op.upcoming.length === 0 ? <li className="text-sm text-muted-foreground">ninguém ainda</li> : null}
          {op.upcoming.map((p) => (
            <li
              key={p.ticket}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 text-xs font-bold text-foreground"
            >
              <span className="ds-num font-semibold">{p.ticket}</span>
              {p.name}
              <span className="font-semibold text-muted-foreground">{waitText(p.presentSince, now)}</span>
            </li>
          ))}
          {more(op.waiting, op.upcoming.length)}
        </ul>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <FootprintsIcon className={cn(ICON, "text-primary")} aria-hidden />a caminho
          <span className="rounded-full bg-neutral-100 px-2">{op.remote}</span>
        </h2>
        <ul className="flex flex-wrap gap-1.5">
          {op.onTheWay.length === 0 ? <li className="text-sm text-muted-foreground">ninguém</li> : null}
          {op.onTheWay.map((p) => (
            <li
              key={p.ticket}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-2 py-1 text-xs font-bold text-neutral-600"
            >
              <span className="ds-num font-semibold">{p.ticket}</span>
              {p.name}
            </li>
          ))}
          {more(op.remote, op.onTheWay.length)}
        </ul>
      </div>
    </section>
  );
}

function Tracejado({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-neutral-300 bg-card px-4 py-4">
      <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-primary">{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-semibold text-foreground">{title}</p>
        {text ? <p className="text-sm text-neutral-600">{text}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** RN-EST-06: a estação em pausa, no lugar de "Estação livre": desde quando, a volta e "Voltar agora". */
function Paused({
  op,
  from,
  until,
  onCommand,
  sending,
  now,
}: {
  op: RoomOperation;
  from: string;
  until: string | null;
  onCommand: Props["onCommand"];
  sending: boolean;
  now: number;
}) {
  const zone = op.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const pill = pausedPill(until, now, zone);
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card px-5 py-4">
      <span className="flex size-10 items-center justify-center rounded-lg bg-warning-bg text-warning-ink">
        <CoffeeIcon className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-semibold text-foreground">Em pausa</p>
        <p className="text-sm text-neutral-600">{pausedText(from, zone)}</p>
        {pill ? (
          <span>
            <Pill tone={pill.late ? "late" : "alert"} icon={<ClockIcon className="size-3" aria-hidden />}>
              {pill.text}
            </Pill>
          </span>
        ) : null}
      </div>
      <Button disabled={sending} onClick={() => onCommand("resume")}>
        Voltar agora
      </Button>
    </div>
  );
}

/** RN-EST-06: a pausa marcada (alguém a caminho), no topo: a estação segue chamando até a hora. */
function Scheduled({
  op,
  from,
  until,
  onCommand,
  sending,
}: {
  op: RoomOperation;
  from: string;
  until: string | null;
  onCommand: Props["onCommand"];
  sending: boolean;
}) {
  const zone = op.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const band = scheduledBand(from, until, zone);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-warning-border bg-warning-bg px-4 py-3">
      <CoffeeIcon className="size-5 text-warning-ink" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-semibold text-warning-ink">{band.title}</p>
        <p className="text-sm text-warning-ink">{band.text}</p>
      </div>
      {band.pill ? (
        <Pill tone="alert" icon={<ClockIcon className="size-3" aria-hidden />}>
          {band.pill}
        </Pill>
      ) : null}
      <Button variant="text" disabled={sending} onClick={() => onCommand("resume")}>
        desmarcar a pausa
      </Button>
    </div>
  );
}

type AskingPause = Extract<NonNullable<RoomOperation["room"]["pause"]>, { state: "asking" }>;

/** Opção C: na hora da pausa, quem chegou no prazo espera: atender antes de pausar ou pausar agora. */
function Asking({
  op,
  pause,
  onCommand,
  sending,
  now,
}: {
  op: RoomOperation;
  pause: AskingPause;
  onCommand: Props["onCommand"];
  sending: boolean;
  now: number;
}) {
  const zone = op.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  // AD-083: atender antes de pausar também chama: espera a última senha da unidade sair do destaque da TV.
  const wait = callWait(op.callAgainAt, now);
  const notice = askingNotice(pause.waiting, pause.untilIfServed, zone, pause.canServe);
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-warning-border bg-warning-bg px-5 py-4">
      <span className="flex size-10 items-center justify-center rounded-lg bg-card text-warning-ink">
        <CoffeeIcon className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-semibold text-warning-ink">{notice.title}</p>
        <p className="text-sm text-warning-ink">{notice.text}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {notice.serve ? (
          <Button
            icon={MegaphoneIcon}
            disabled={sending || wait !== null}
            onClick={() => onCommand("serve-before-pause")}
          >
            {waiting(notice.serve, wait)}
          </Button>
        ) : null}
        <Button variant="secondary" icon={PauseIcon} disabled={sending} onClick={() => onCommand("pause-now")}>
          Pausar agora
        </Button>
      </div>
    </div>
  );
}

/** Opção C: atendendo antes de pausar, a faixa no topo diz que a pausa começa ao finalizar. */
function Serving({
  lengthMin,
  onCommand,
  sending,
}: {
  lengthMin: number | null;
  onCommand: Props["onCommand"];
  sending: boolean;
}) {
  const band = servingBand(lengthMin);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-warning-border bg-warning-bg px-4 py-3">
      <CoffeeIcon className="size-5 text-warning-ink" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-semibold text-warning-ink">{band.title}</p>
        <p className="text-sm text-warning-ink">{band.text}</p>
      </div>
      <Pill tone="alert" icon={<ClockIcon className="size-3" aria-hidden />}>
        {band.pill}
      </Pill>
      <Button variant="text" disabled={sending} onClick={() => onCommand("resume")}>
        desmarcar a pausa
      </Button>
    </div>
  );
}

/** A estação com a sessão aberta: a fila, quem está chamado (em duas fases) e as ações. */
export function RoomPanel(props: Props) {
  const { op, onCommand, sending, now } = props;
  const called = op.called;
  const triage = op.room.stage === "triage";
  // RN-EST-07: fechada, não chama nesta sessão; a fila continua à vista.
  if (op.room.closedAt !== null) {
    return (
      <div className="flex flex-col gap-3">
        <RoomQueue op={op} now={now} />
        <Tracejado
          icon={<DoorClosedIcon className="size-5" aria-hidden />}
          title="Estação fechada"
          text={closedText(op.room.name, op.room.closedAt, op.timeZone)}
          action={
            <Button variant="secondary" disabled={sending} onClick={() => onCommand("reopen")}>
              Reabrir
            </Button>
          }
        />
        <Notice text={props.error} />
      </div>
    );
  }
  const pause = op.room.pause;
  const wait = callWait(op.callAgainAt, now);
  return (
    <div className="flex flex-col gap-3">
      {pause?.state === "scheduled" ? (
        <Scheduled op={op} from={pause.from} until={pause.until} onCommand={onCommand} sending={sending} />
      ) : null}
      {pause?.state === "serving" ? (
        <Serving lengthMin={pause.lengthMin} onCommand={onCommand} sending={sending} />
      ) : null}
      <RoomQueue op={op} now={now} />
      {!called && pause?.state === "asking" ? (
        <Asking op={op} pause={pause} onCommand={onCommand} sending={sending} now={now} />
      ) : !called && pause?.state === "paused" ? (
        <Paused op={op} from={pause.from} until={pause.until} onCommand={onCommand} sending={sending} now={now} />
      ) : called ? (
        <Called {...props} called={called} triage={triage} />
      ) : op.waiting > 0 ? (
        <Tracejado
          icon={<MegaphoneIcon className="size-5" aria-hidden />}
          title="Estação livre"
          text={op.waiting === 1 ? "1 pessoa aguardando na unidade." : `${op.waiting} pessoas aguardando na unidade.`}
          action={
            <Button icon={MegaphoneIcon} disabled={sending || wait !== null} onClick={() => onCommand("call")}>
              {waiting("Chamar o próximo", wait)}
            </Button>
          }
        />
      ) : (
        <Tracejado
          icon={<UsersIcon className="size-5" aria-hidden />}
          title="Ninguém aguardando agora"
          text={
            op.remote > 0
              ? `${op.remote} a caminho. Quando chegar, o botão acende.`
              : "Quando alguém chegar, o botão acende."
          }
          action={
            <Button icon={MegaphoneIcon} disabled>
              Chamar o próximo
            </Button>
          }
        />
      )}
      <Notice text={props.error} />
    </div>
  );
}

/**
 * As cinco cores com o nome e o tempo-alvo, como o GBCR publica (Nota Técnica 02/2026); fechado por padrão. Sem frase
 * por cor: o critério é o fluxograma da queixa.
 */
function ManchesterColors() {
  return (
    <details className="group text-sm">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold text-brand-700 underline underline-offset-3 [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-3.5 transition-transform group-open:rotate-90" aria-hidden />
        ver as cinco cores do Manchester
      </summary>
      <table className="mt-2.5 w-full border-collapse">
        <thead>
          <tr className="bg-neutral-50 text-left">
            <th className="px-3 py-2 font-semibold">Cor</th>
            <th className="px-3 py-2 font-semibold">Tempo-alvo</th>
          </tr>
        </thead>
        <tbody>
          {TRIAGE_COLORS.map((c) => (
            <tr key={c.level} className="border-b border-border">
              <td className="px-3 py-2 font-semibold text-foreground">
                <span className={cn("mr-2 inline-block size-2.5 rounded-full", c.dot)} aria-hidden />
                {c.label}: {c.description.toLowerCase()}
              </td>
              <td className="px-3 py-2 text-neutral-700">{c.targetTime}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted-foreground">
        Fonte: GBCR, Nota Técnica 02/2026 (Sistema Manchester de Classificação de Risco, 2ª edição brasileira).
      </p>
    </details>
  );
}

function Called({
  op,
  called,
  triage,
  color,
  onChooseColor,
  destination,
  onChooseDestination,
  place,
  onPlace,
  placeError,
  onCommand,
  sending,
  now,
}: Props & { called: NonNullable<RoomOperation["called"]>; triage: boolean }) {
  const phase = calledPhase(called);
  const form = called.triage;
  // As cores aparecem sempre na triagem (não dependem da ficha); sem cor, não finaliza (H3).
  // RN-PERF-05: só quem classifica (enfermeiro) vê as cores; a fila que classifica é só dele.
  const classifies = op.classifies;
  const needsColor = needsClassify(op.room.stage, classifies, color);
  const wait = callWait(op.callAgainAt, now);
  return (
    <>
      <section
        aria-label="Paciente da estação"
        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-card px-5 py-4"
      >
        <div className="flex items-center gap-5">
          <span className="ds-num text-5xl font-semibold tracking-tight text-primary">{called.ticket}</span>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {phase === "called" ? "chamado, esperando entrar" : "na sua sala"}
            </span>
            <span className="text-lg font-semibold text-foreground">{called.name}</span>
            <div className="flex flex-wrap gap-1.5">
              {phase === "called" ? (
                <Pill
                  tone={called.toleranceExceeded ? "late" : "neutral"}
                  icon={<ClockIcon className={ICON} aria-hidden />}
                >
                  <span className="tabular-nums">{stopwatch(called.calledAt, now)}</span> desde a chamada
                  {called.toleranceExceeded ? <span>, passou a tolerância</span> : null}
                </Pill>
              ) : (
                <Pill tone="room" icon={<CheckIcon className={ICON} aria-hidden />}>
                  na sua sala há{" "}
                  <span className="tabular-nums">{stopwatch(called.showedUpAt ?? called.calledAt, now)}</span>
                </Pill>
              )}
              {called.priority.map((g) => (
                <Pill key={g} icon={<HeartIcon className={ICON} aria-hidden />}>
                  {priorityText([g])}
                </Pill>
              ))}
              {called.skips > 0 ? (
                <Pill icon={<XIcon className={ICON} aria-hidden />}>
                  {called.skips === 1 ? "1 pulo" : `${called.skips} pulos`}
                </Pill>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {phase === "called" ? (
            <>
              <Button
                variant="secondary"
                icon={MegaphoneIcon}
                disabled={sending || wait !== null}
                onClick={() => onCommand("recall")}
              >
                {waiting("Rechamar", wait)}
              </Button>
              <Button variant="outlineDanger" icon={XIcon} disabled={sending} onClick={() => onCommand("no-show")}>
                Não compareceu
              </Button>
              <Button icon={CheckIcon} disabled={sending} onClick={() => onCommand("showed-up")}>
                Compareceu
              </Button>
            </>
          ) : (
            <Button variant="text" disabled={sending} onClick={() => onCommand("undo-showed-up")}>
              desfazer
            </Button>
          )}
        </div>
      </section>

      {triage && form?.support ? (
        <p role="alert" className="flex gap-2 rounded-lg bg-danger-bg px-4 py-3 text-danger-ink">
          <TriangleAlertIcon className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>
            <strong>Atenção:</strong> respondeu no app que tem pensamentos de tirar a própria vida ou de se machucar.
            Acolha agora. <strong>CVV 188</strong>, <strong>SAMU 192</strong>.
          </span>
        </p>
      ) : null}

      {phase === "called" ? (
        triage ? (
          <Tracejado
            icon={<CheckIcon className="size-5" aria-hidden />}
            title="A classificação de risco abre quando a pessoa entrar na sala (Compareceu)."
          />
        ) : null
      ) : (
        <section
          aria-label="Fechar o atendimento"
          className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
          {triage && classifies ? (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 font-semibold text-foreground">Classifique o risco</legend>
              <RiskPicker
                options={TRIAGE_COLORS}
                value={color ? levelColor(color).color : null}
                suggested={form?.suggestedRisk ? levelColor(form.suggestedRisk).color : null}
                onChange={(risk) => {
                  const level = TRIAGE_COLORS.find((c) => c.color === risk)?.level;
                  if (level) onChooseColor(level);
                }}
              />
              <ManchesterColors />
              {form ? (
                <p className="flex items-center gap-1.5 text-sm text-neutral-600">
                  <SmartphoneIcon className={ICON} aria-hidden />o app sugeriu{" "}
                  {levelColor(form.suggestedRisk).label.toLowerCase()} porque:{" "}
                  {form.rule.charAt(0).toLowerCase() + form.rule.slice(1)}
                </p>
              ) : null}
            </fieldset>
          ) : null}
          {triage && canRefer(color) ? (
            <p className="flex gap-2 rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-ink">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              Vermelho: ao finalizar, a pessoa vai para o 1º lugar do atendimento desta unidade. Se ela precisa ir para
              outro serviço, encaminhe.
            </p>
          ) : null}
          {op.destinations.length > 0 || op.refersOutside ? (
            <DestinationPicker
              destinations={op.destinations}
              choice={destination}
              onChoose={onChooseDestination}
              name={called.name}
              refersOutside={op.refersOutside}
              place={place}
              onPlace={onPlace}
              placeError={placeError}
            />
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {triage && canRefer(color) ? (
                <Button
                  variant="danger"
                  icon={ArrowRightIcon}
                  disabled={sending}
                  onClick={() => onCommand("finish", true)}
                >
                  Encaminhar à emergência
                </Button>
              ) : needsColor ? (
                <p className="text-sm text-neutral-600">Escolha a cor para finalizar.</p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                icon={CheckIcon}
                disabled={sending || needsColor}
                onClick={() => onCommand("finish")}
              >
                Só finalizar
              </Button>
              <Button
                icon={ArrowRightIcon}
                disabled={sending || needsColor || wait !== null}
                onClick={() => onCommand("call")}
              >
                {waiting(
                  outsideKind(destination) ? "Encaminhar e chamar o próximo" : "Finalizar e chamar o próximo",
                  wait,
                )}
              </Button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
