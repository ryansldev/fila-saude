import { cn } from "@fila-saude/ui/lib/utils";
import type * as React from "react";

/**
 * As peças das telas de parede (a TV em `/tv` e o QR do paciente em `/qr-paciente`): lidas de longe, por isso
 * grandes. No QR do paciente, os tamanhos seguem a largura da tela (vw), como o resto do cartaz.
 */

/** O código que a TV mostra para ser pareada no painel. */
function WallCode({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="wall-code"
      className={cn(
        "ds-num rounded-3xl bg-brand-50 px-16 py-8 text-[10rem] leading-none font-semibold tracking-[0.2em] text-brand-900",
        className,
      )}
      {...props}
    />
  );
}

/** O aviso que flutua embaixo da TV quando a conexão cai, sem tapar a chamada. */
function WallNotice({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="wall-notice"
      className={cn(
        "fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-warning-bg px-5 py-2 text-xl font-semibold text-warning-ink",
        className,
      )}
      {...props}
    />
  );
}

/** Os passos do cartaz, numerados em círculos da cor da marca. */
function WallSteps({ steps, className }: { steps: string[]; className?: string }) {
  return (
    <ol data-slot="wall-steps" className={cn("flex flex-col gap-[1.1vw]", className)}>
      {steps.map((p, i) => (
        <li key={p} className="flex items-center gap-[0.7vw] text-[1.2vw] font-semibold text-neutral-800">
          <span
            aria-hidden
            className="flex size-[1.8vw] shrink-0 items-center justify-center rounded-full bg-primary text-[0.85em] font-semibold text-primary-foreground"
          >
            {i + 1}
          </span>
          {p}
        </li>
      ))}
    </ol>
  );
}

/** Uma etiqueta do cartaz (o nome de uma fila aberta). */
function WallTag({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="wall-tag"
      className={cn(
        "rounded-full bg-brand-50 px-[1vw] py-[0.2vw] text-[0.95vw] font-semibold text-brand-700",
        className,
      )}
      {...props}
    />
  );
}

/** A nota de apoio no pé do cartaz ("fale com a recepção"). */
function WallNote({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="wall-note"
      className={cn(
        "rounded-[1vw] bg-warning-bg px-[1.4vw] py-[0.9vw] text-[1vw] font-semibold text-warning-ink",
        className,
      )}
      {...props}
    />
  );
}

export { WallCode, WallNote, WallNotice, WallSteps, WallTag };
