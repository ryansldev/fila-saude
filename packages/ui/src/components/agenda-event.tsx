import { cn } from "@fila-saude/ui/lib/utils";
import type * as React from "react";

/** As cores dos eventos, uma por serviço, em rodízio (azul, verde, amarelo, cinza). */
const TONES = [
  "border-chart-1 bg-info-bg text-info-ink",
  "border-success-solid bg-success-bg text-success-ink",
  "border-warning-solid bg-warning-bg text-warning-ink",
  "border-neutral-500 bg-neutral-100 text-neutral-700",
] as const;

/**
 * Um evento na agenda da semana (como no Google Agenda): um bloco com a barra da cor do serviço à esquerda, o
 * título e as linhas de apoio (horário, vagas), cortadas quando o bloco é baixo. Quem usa posiciona (`style` com top, height, left e width). `muted`: encerrado ou cancelado
 * (apagado; `struck` risca o título, para o cancelado).
 */
function AgendaEvent({
  tone = 0,
  muted = false,
  struck = false,
  title,
  lines = [],
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "title"> & {
  tone?: number;
  muted?: boolean;
  struck?: boolean;
  title: string;
  lines?: string[];
}) {
  return (
    <button
      type="button"
      data-slot="agenda-event"
      className={cn(
        "absolute flex cursor-pointer flex-col disabled:cursor-default disabled:hover:brightness-100 items-start overflow-hidden rounded-md border-l-3 px-2 py-1 text-left text-sm leading-tight outline-none transition-[filter] hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/40",
        TONES[tone % TONES.length],
        muted && "opacity-55",
        className,
      )}
      {...props}
    >
      <span className={cn("w-full truncate font-semibold", struck && "line-through")}>{title}</span>
      {lines.map((l) => (
        <span key={l} className="w-full truncate text-xs opacity-85">
          {l}
        </span>
      ))}
    </button>
  );
}

export { AgendaEvent };
