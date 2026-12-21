"use client";

import { Logo } from "@fila-saude/ui/components/brand";
import { Button } from "@fila-saude/ui/components/button";
import { Meter } from "@fila-saude/ui/components/chart";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { ToggleGroup, ToggleGroupItem } from "@fila-saude/ui/components/toggle-group";
import { TvBoard } from "@fila-saude/ui/components/tv-board";
import { styledQr } from "@fila-saude/ui/lib/qr";
import { cn } from "@fila-saude/ui/lib/utils";
import { type CSSProperties, useMemo, useState } from "react";
import { Reveal } from "@/components/home/reveal";
import { DEADLINE_OPTIONS, DEFAULT_DEADLINE_MIN, lane, notice, toMinutes } from "@/lib/home-morning";

// A manhã de exemplo da Maria (senha C-012), sem dado real. A abertura começa parada no aviso.
const MOMENTS = [
  {
    hour: "7h05",
    clock: "07:05",
    where: "em casa",
    text: "De casa, entra na fila pelo app e recebe a senha C-012.",
    ahead: 14,
    status: "Pode esperar em casa.",
    tv: { ticket: "C-001", destination: "Consultório 1" },
  },
  {
    hour: "9h20",
    clock: "09:20",
    where: "em casa",
    text: "Recebe o aviso para vir, com a hora para chegar.",
    ahead: 3,
    status: "Hora de sair de casa.",
    tv: { ticket: "C-009", destination: "Consultório 1" },
  },
  {
    hour: "9h38",
    clock: "09:38",
    where: "na unidade",
    text: "Chega e lê o QR da entrada.",
    ahead: 1,
    status: "Você chegou. Fique de olho na TV.",
    tv: { ticket: "C-011", destination: "Consultório 1" },
  },
  {
    hour: "9h50",
    clock: "09:50",
    where: "no consultório",
    text: "A TV e o celular chamam C-012 para o Consultório 2.",
    ahead: 0,
    status: "É a sua vez: Consultório 2.",
    tv: { ticket: "C-012", destination: "Consultório 2" },
  },
] as const;

const QR = "filasaude://check-in?u=exemplo&t=site";

/** A abertura: o celular da Maria e a TV da unidade na mesma hora, com a manhã para percorrer embaixo. */
export function MorningTrack() {
  const [at, setAt] = useState(1);
  const moment = MOMENTS[at];
  const qr = useMemo(() => styledQr(QR), []);

  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="grid gap-4 bg-neutral-50 p-4 sm:p-6 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:items-center">
        <Phone at={at} />
        <div
          className="hidden aspect-video w-full overflow-hidden rounded-lg border border-border sm:block"
          role="img"
          aria-label={`Exemplo da TV da sala de espera às ${moment.hour}: chamando ${moment.tv.ticket} para ${moment.tv.destination}. Só senhas, nunca nomes.`}
        >
          <TvBoard
            className="pointer-events-none h-full"
            unit="UBS Centro"
            hour={moment.clock}
            careStarted
            current={{ id: moment.tv.ticket, ...moment.tv }}
            last={MOMENTS.slice(0, at)
              .toReversed()
              .map((m) => ({ id: m.tv.ticket, ...m.tv }))}
            queues={[
              { name: "Consulta médica", waiting: 4 + Math.max(0, 2 - at), onTheWay: at === 1 ? 3 : 2 },
              { name: "Curativo", waiting: 1, onTheWay: 0 },
            ]}
            qrSvg={qr}
          />
        </div>
      </div>

      <figcaption className="border-t border-border p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">
          Exemplo: a manhã da Maria, senha C-012. Ela está{" "}
          <b className="font-semibold text-foreground">{moment.where}</b>.
        </p>
        <label className="mt-4 block">
          <span className="sr-only">Hora da manhã</span>
          <input
            type="range"
            min={0}
            max={MOMENTS.length - 1}
            step={1}
            value={at}
            onChange={(e) => setAt(Number(e.target.value))}
            aria-valuetext={`${moment.hour}: ${moment.text}`}
            className="w-full accent-primary"
          />
        </label>
        <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MOMENTS.map((m, i) => (
            <li key={m.hour}>
              <Button
                variant="text"
                aria-pressed={i === at}
                onClick={() => setAt(i)}
                className={cn(
                  "h-auto w-full flex-col items-start gap-1 rounded-lg px-3 py-2 text-left whitespace-normal",
                  i === at ? "bg-brand-50 text-foreground hover:bg-brand-50" : "text-muted-foreground",
                )}
              >
                <span className="ds-num text-base font-semibold text-foreground">{m.hour}</span>
                <span className="text-sm leading-snug font-normal">{m.text}</span>
              </Button>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}

function Phone({ at }: { at: number }) {
  const m = MOMENTS[at];
  const total = MOMENTS[0].ahead;
  return (
    <div
      className="mx-auto w-full max-w-60 rounded-[1.75rem] border border-neutral-300 bg-card p-3 shadow-xs"
      role="img"
      aria-label={`Exemplo do celular da Maria às ${m.hour}: ${m.ahead} pessoas na frente. ${m.status}`}
    >
      <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span className="ds-num">{m.clock.replace(/^0/, "")}</span>
        <span className="h-1.5 w-10 rounded-full bg-neutral-200" />
      </div>
      {/* O aviso chega de cima e abre espaço (as linhas da grade vão de 0fr a 1fr, como num acordeão). */}
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-250 ease-(--ds-ease-out) motion-reduce:transition-none",
          at === 1 ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
        aria-hidden={at !== 1}
      >
        <div className="overflow-hidden">
          <div
            className={cn(
              "mt-2 rounded-xl bg-brand-50 px-3 py-2 text-sm transition-[opacity,transform] duration-250 ease-(--ds-ease-out) motion-reduce:transform-none",
              at === 1 ? "opacity-100" : "-translate-y-2 opacity-0",
            )}
          >
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Logo className="size-3.5" /> fila saúde · agora
            </span>
            <b className="mt-1 block font-semibold">Venha agora</b>
            <span className="text-neutral-700">Chegue até 9h50 e leia o QR da entrada.</span>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Consulta médica, UBS Centro</p>
      <Ticket size="lg" className="mt-1 w-full px-0">
        C-012
      </Ticket>
      <p className="mt-3 text-sm">
        <b className="ds-num text-lg font-semibold">{m.ahead}</b> na sua frente
      </p>
      <Meter className="mt-2" tone="primary" value={(total - m.ahead) / total} />
      <p className="mt-3 text-sm font-medium">{m.status}</p>
    </div>
  );
}

const DAY = { from: "7h", to: "10h", ticks: ["7h", "8h", "9h", "10h"] };

const LANES = [
  {
    name: "Sem a Fila Saúde",
    total: "2h50",
    stretches: [{ from: "7h", to: "9h50", label: "Na sala de espera, sem saber quanto falta", tone: "dark" }],
  },
  {
    name: "Com a Fila Saúde",
    total: "12 min",
    stretches: [
      { from: "7h05", to: "9h20", label: "Em casa", tone: "light" },
      { from: "9h20", to: "9h38", label: "A caminho", tone: "mid" },
      { from: "9h38", to: "9h50", label: "Na unidade", tone: "dark" },
    ],
  },
] as const;

const TONE = {
  light: "bg-brand-50 text-brand-800",
  mid: "bg-brand-200 text-brand-900",
  dark: "bg-neutral-900 text-white",
} as const;

/** As duas manhãs na mesma régua: a vez chega às 9h50 nas duas, muda onde se espera. */
export function Lanes() {
  return (
    <Reveal>
      <div className="grid gap-8">
        {LANES.map((l) => {
          const spots = lane(l.stretches, DAY.from, DAY.to);
          return (
            <div key={l.name} className="grid gap-3 md:grid-cols-[11rem_minmax(0,1fr)_7rem] md:items-center">
              <p className="font-semibold">{l.name}</p>
              <ol className="relative h-14 rounded-lg bg-neutral-100" aria-label={l.name}>
                {l.stretches.map((s, i) => (
                  <li
                    key={s.label}
                    className={cn(
                      "absolute inset-y-0 flex items-center overflow-hidden rounded-lg px-3 text-sm font-medium whitespace-nowrap",
                      "reveal-wipe",
                      TONE[s.tone],
                    )}
                    style={{ left: `${spots[i].left}%`, width: `${spots[i].width}%`, "--i": i } as CSSProperties}
                  >
                    <span className="sr-only">
                      {s.from} a {s.to}:{" "}
                    </span>
                    <span className={spots[i].width < 12 ? "sr-only" : undefined}>{s.label}</span>
                  </li>
                ))}
              </ol>
              <p className="reveal-up md:text-right" style={{ "--i": l.stretches.length * 4 } as CSSProperties}>
                <b className="ds-num block text-3xl font-semibold tracking-tight">{l.total}</b>
                <span className="text-sm text-muted-foreground">na unidade</span>
              </p>
            </div>
          );
        })}
      </div>
      <div
        className="relative mt-3 hidden h-5 text-xs text-muted-foreground md:ml-[12rem] md:mr-[8rem] md:block"
        aria-hidden="true"
      >
        {DAY.ticks.map((t) => (
          <span
            key={t}
            className="ds-num absolute -translate-x-1/2"
            style={{ left: `${lane([{ from: DAY.from, to: t }], DAY.from, DAY.to)[0].width}%` }}
          >
            {t}
          </span>
        ))}
      </div>
    </Reveal>
  );
}

const SCALE = { from: "8h30", to: "10h" };
const TURN = "9h50";

/** O prazo de chegada é da unidade: mudar o prazo mostra quando o aviso sai. */
export function DeadlinePicker() {
  const [deadline, setDeadline] = useState<number>(DEFAULT_DEADLINE_MIN);
  const { sendsAt, arriveBy } = notice(TURN, deadline);
  // A faixa tem o tamanho do maior prazo, presa na chamada; o recorte mostra só o prazo escolhido.
  const longest = DEADLINE_OPTIONS[DEADLINE_OPTIONS.length - 1];
  const [band] = lane([{ from: notice(TURN, longest).sendsAt, to: TURN }], SCALE.from, SCALE.to);
  const hidden = ((longest - deadline) / longest) * 100;

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <p id="prazo-label" className="text-sm text-muted-foreground">
        Prazo de chegada da unidade
      </p>
      <ToggleGroup
        variant="segmented"
        className="mt-2"
        aria-labelledby="prazo-label"
        value={[String(deadline)]}
        onValueChange={(v) => v[0] && setDeadline(Number(v[0]))}
      >
        {DEADLINE_OPTIONS.map((d) => (
          <ToggleGroupItem key={d} value={String(d)}>
            {d} min
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <p className="mt-6 text-2xl leading-snug font-semibold tracking-tight sm:text-3xl" aria-live="polite">
        O aviso sai às <span className="ds-num text-primary">{sendsAt}</span> e diz: chegue até{" "}
        <span className="ds-num">{arriveBy}</span>.
      </p>

      <div className="relative mt-6 h-10 rounded-lg bg-neutral-100" aria-hidden="true">
        <div
          className="absolute inset-y-0 bg-brand-200 transition-[clip-path] duration-300 ease-(--ds-ease-in-out) motion-reduce:transition-none"
          style={{ left: `${band.left}%`, width: `${band.width}%`, clipPath: `inset(0 0 0 ${hidden}% round 8px)` }}
        />
        <span
          className="absolute inset-y-0 w-0.5 bg-neutral-900"
          style={{ left: `${lane([{ from: SCALE.from, to: TURN }], SCALE.from, SCALE.to)[0].width}%` }}
        />
      </div>
      <div className="relative mt-2 h-5 text-xs text-muted-foreground" aria-hidden="true">
        {["8h30", "9h", "9h30", "10h"].map((t) => (
          <span
            key={t}
            className="ds-num absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
            style={{ left: `${((toMinutes(t) - toMinutes(SCALE.from)) / 90) * 100}%` }}
          >
            {t}
          </span>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Exemplo com a vez da Maria às {TURN}. Na faixa azul ela está a caminho; o traço é a chamada.
      </p>
    </div>
  );
}
