import type { ApiRiskLevel, RoomCommand, RoomOperation } from "@fila-saude/schemas/queue";
import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@fila-saude/ui/components/item";
import { RiskPicker } from "@fila-saude/ui/components/risk-picker";
import { TicketText } from "@fila-saude/ui/components/ticket";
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
    <Badge variant={TONES[tone]} className="before:hidden">
      {icon}
      {children}
    </Badge>
  );
}
type Tone = "neutral" | "alert" | "late" | "room";
const TONES = { neutral: "outline", alert: "warning", late: "danger", room: "success" } as const satisfies Record<
  Tone,
  string
>;

const ICON = "size-3.5";

/** Quem aguarda na unidade (na ordem de chamada) e quem está a caminho: senha e primeiro nome. */
function RoomQueue({ op, now }: { op: RoomOperation; now: number }) {
  const old = oldestPill(op.oldest, now);
  const more = (n: number, shown: number) =>
    n > shown ? (
      <Badge variant="outline" render={<li />} className="ds-num">
        +{n - shown}
      </Badge>
    ) : null;
  return (
    <Card size="sm" role="region" aria-label="Fila da estação" className="grid gap-4 px-4 md:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col gap-2">
        <h2 className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-foreground">
          <UsersIcon className={cn(ICON, "text-success-ink")} aria-hidden />
          aguardando na unidade
          <Badge variant="outline" className="ds-num">
            {op.waiting}
          </Badge>
          {old ? (
            <Pill tone={old.late ? "late" : "alert"} icon={<ClockIcon className="size-3" aria-hidden />}>
              {old.text}
            </Pill>
          ) : null}
        </h2>
        <ul className="flex flex-wrap gap-1.5">
          {op.upcoming.length === 0 ? <li className="text-sm text-muted-foreground">ninguém ainda</li> : null}
          {op.upcoming.map((p) => (
            <Badge key={p.ticket} variant="outline" render={<li />} className="text-foreground">
              <span className="ds-num font-semibold">
                <TicketText>{p.ticket}</TicketText>
              </span>
              {p.name}
              <span className="text-muted-foreground">{waitText(p.presentSince, now)}</span>
            </Badge>
          ))}
          {more(op.waiting, op.upcoming.length)}
        </ul>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <FootprintsIcon className={cn(ICON, "text-primary")} aria-hidden />a caminho
          <Badge variant="outline" className="ds-num">
            {op.remote}
          </Badge>
        </h2>
        <ul className="flex flex-wrap gap-1.5">
          {op.onTheWay.length === 0 ? <li className="text-sm text-muted-foreground">ninguém</li> : null}
          {op.onTheWay.map((p) => (
            <Badge key={p.ticket} variant="neutral" render={<li />} className="border-dashed before:hidden">
              <span className="ds-num font-semibold">
                <TicketText>{p.ticket}</TicketText>
              </span>
              {p.name}
            </Badge>
          ))}
          {more(op.remote, op.onTheWay.length)}
        </ul>
      </div>
    </Card>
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
    <Item variant="outline" className="gap-4 border-dashed bg-card p-4">
      <ItemMedia variant="tile">{icon}</ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <ItemTitle className="text-base">{title}</ItemTitle>
        {text ? <ItemDescription>{text}</ItemDescription> : null}
      </ItemContent>
      {action}
    </Item>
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
    <Item variant="outline" className="gap-4 bg-card px-5 py-4">
      <ItemMedia variant="tile" className="bg-warning-bg text-warning-ink">
        <CoffeeIcon aria-hidden />
      </ItemMedia>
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
    </Item>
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
    <Alert variant="warning">
      <CoffeeIcon aria-hidden />
      <AlertTitle>{band.title}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {band.text}
        {band.pill ? (
          <Pill tone="alert" icon={<ClockIcon className="size-3" aria-hidden />}>
            {band.pill}
          </Pill>
        ) : null}
        <Button variant="text" size="compact" disabled={sending} onClick={() => onCommand("resume")}>
          desmarcar a pausa
        </Button>
      </AlertDescription>
    </Alert>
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
    <Alert variant="warning">
      <CoffeeIcon aria-hidden />
      <AlertTitle>{notice.title}</AlertTitle>
      <AlertDescription>{notice.text}</AlertDescription>
      <div className="col-start-2 mt-2 flex flex-wrap items-center gap-2">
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
    </Alert>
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
    <Alert variant="warning">
      <CoffeeIcon aria-hidden />
      <AlertTitle>{band.title}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {band.text}
        <Pill tone="alert" icon={<ClockIcon className="size-3" aria-hidden />}>
          {band.pill}
        </Pill>
        <Button variant="text" size="compact" disabled={sending} onClick={() => onCommand("resume")}>
          desmarcar a pausa
        </Button>
      </AlertDescription>
    </Alert>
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
      <Card
        role="region"
        aria-label="Paciente da estação"
        className="flex-row flex-wrap items-center justify-between gap-4 px-5"
      >
        <div className="flex items-center gap-5">
          <span className="ds-num text-5xl font-semibold tracking-tight text-primary">
            <TicketText>{called.ticket}</TicketText>
          </span>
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
      </Card>

      {triage && form?.support ? (
        <Alert variant="danger">
          <TriangleAlertIcon aria-hidden />
          <AlertDescription>
            <strong>Atenção:</strong> respondeu no app que tem pensamentos de tirar a própria vida ou de se machucar.
            Acolha agora. <strong>CVV 188</strong>, <strong>SAMU 192</strong>.
          </AlertDescription>
        </Alert>
      ) : null}

      {phase === "called" ? (
        triage ? (
          <Tracejado
            icon={<CheckIcon className="size-5" aria-hidden />}
            title={`A classificação de risco abre quando a pessoa entrar na sala, no botão "Compareceu".`}
          />
        ) : null
      ) : (
        <Card size="sm" role="region" aria-label="Fechar o atendimento" className="gap-3 px-4">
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
            <Alert variant="danger" role="note">
              <TriangleAlertIcon aria-hidden />
              <AlertDescription>
                Vermelho: ao finalizar, a pessoa vai para o 1º lugar do atendimento desta unidade. Se ela precisa ir
                para outro serviço, encaminhe.
              </AlertDescription>
            </Alert>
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
        </Card>
      )}
    </>
  );
}
