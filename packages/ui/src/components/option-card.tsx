import { Badge } from "@fila-saude/ui/components/badge";
import { cn } from "@fila-saude/ui/lib/utils";
import { CheckIcon, ChevronRightIcon, type LucideIcon } from "lucide-react";
import type * as React from "react";

const FOCUS = "outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40";

/**
 * O cartão de escolha dos assistentes (AD-085, "criar a fila"): o cartão inteiro é a opção. `check` marca várias
 * (com o quadradinho); `radio` escolhe uma. Escolhido, fica em azul claro com a borda azul.
 */
function OptionCard({
  kind,
  checked,
  onChoose,
  icon: Icon,
  title,
  text,
  example,
  disabled = false,
}: {
  kind: "check" | "radio";
  checked: boolean;
  onChoose: () => void;
  icon?: LucideIcon;
  title: string;
  text?: string;
  example?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-slot="option-card"
      {...(kind === "check"
        ? { role: "checkbox" as const, "aria-checked": checked }
        : { role: "radio" as const, "aria-checked": checked })}
      disabled={disabled}
      onClick={onChoose}
      className={cn(
        "flex h-full w-full cursor-pointer items-center gap-3 rounded-lg border p-4 text-left shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        FOCUS,
        checked ? "border-primary bg-brand-50 ring-1 ring-primary" : "border-border bg-card hover:border-neutral-400",
      )}
    >
      {Icon ? (
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-md [&_svg]:size-4.5",
            checked ? "bg-primary text-white" : "bg-brand-50 text-brand-700",
          )}
        >
          <Icon aria-hidden />
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold text-foreground">{title}</span>
        {text ? <span className="text-sm text-muted-foreground">{text}</span> : null}
        {example ? <span className="mt-1 text-sm font-medium text-neutral-700">{example}</span> : null}
      </span>
      {kind === "check" ? (
        <span
          className={cn(
            "flex size-4.5 shrink-0 items-center justify-center rounded-sm border",
            checked ? "border-primary bg-primary text-white" : "border-input bg-card",
          )}
          aria-hidden
        >
          {checked ? <CheckIcon className="size-3.5" strokeWidth={3} /> : null}
        </span>
      ) : null}
    </button>
  );
}

/** Etiqueta de ligar e desligar, para várias opções de rótulo curto (as ocupações, as filas de destino). */
function TagToggle({
  pressed,
  onToggle,
  label,
  note = null,
}: {
  pressed: boolean;
  onToggle: () => void;
  label: string;
  /** O porquê ao lado (ex.: "ocupada", "na Consulta clínica"); desmarcada, ela fica apagada. */
  note?: string | null;
}) {
  return (
    <button
      type="button"
      data-slot="tag-toggle"
      aria-pressed={pressed}
      // Marcada, a etiqueta continua tirável e mostra o porquê (ex.: a sala ficou ocupada).
      disabled={note !== null && !pressed}
      onClick={onToggle}
      className={cn(
        "inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border pr-3 pl-2 text-base font-medium shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        FOCUS,
        pressed
          ? "border-primary bg-brand-50 text-brand-800"
          : "border-input bg-card text-foreground hover:bg-neutral-50",
      )}
    >
      <span
        className={cn(
          "flex size-4.5 items-center justify-center rounded-sm",
          pressed ? "bg-primary text-white" : "bg-neutral-100 text-neutral-500",
        )}
        aria-hidden
      >
        <CheckIcon className="size-3" strokeWidth={3} />
      </span>
      {label}
      {note ? <span className="text-muted-foreground">({note})</span> : null}
    </button>
  );
}

/**
 * Uma linha do resumo (AD-085): ícone, rótulo e valor; tocar abre aquela pergunta. `changed` ganha a pílula
 * "alterado"; `locked` não abre (ex.: quem atende, fixo pela classificação de risco).
 */
function SummaryRow({
  icon: Icon,
  label,
  children,
  onOpen,
  changed = false,
  locked = null,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
  onOpen: () => void;
  changed?: boolean;
  locked?: string | null;
}) {
  return (
    <button
      type="button"
      data-slot="summary-row"
      disabled={locked !== null}
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3 border-t border-border px-4 py-3 text-left first:border-t-0 enabled:cursor-pointer",
        "outline-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:ring-inset",
        changed ? "bg-success-bg" : "bg-card enabled:hover:bg-neutral-50",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-md [&_svg]:size-4.5",
          changed ? "bg-success-solid text-white" : "bg-brand-50 text-brand-700",
        )}
      >
        <Icon aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          {label}
          {changed ? <Badge variant="success">alterado</Badge> : null}
          {locked ? <Badge variant="neutral">{locked}</Badge> : null}
        </span>
        <span className="flex flex-wrap items-center gap-1.5 text-base font-semibold text-foreground">{children}</span>
      </span>
      {locked === null ? <ChevronRightIcon className="size-4 shrink-0 text-neutral-500" aria-hidden /> : null}
    </button>
  );
}

export { OptionCard, SummaryRow, TagToggle };
