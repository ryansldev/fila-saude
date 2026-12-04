import { CheckIcon, ChevronRightIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Cartão de escolha do jeito Duolingo (AD-085, "criar a fila"): o cartão inteiro é a opção. `check` marca várias
 * (com o quadradinho); `radio` escolhe uma.
 */
export function OptionCard({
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
      {...(kind === "check"
        ? { role: "checkbox" as const, "aria-checked": checked }
        : { role: "radio" as const, "aria-checked": checked })}
      disabled={disabled}
      onClick={onChoose}
      className={cn(
        "flex h-full w-full items-center gap-3.5 rounded-[20px] border-2 border-b-[5px] p-4 text-left transition-colors",
        "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
        "active:enabled:translate-y-0.5 active:enabled:border-b-[3px] disabled:cursor-not-allowed disabled:opacity-45",
        checked
          ? "border-[var(--ds-action)] border-b-[#145a9b] bg-[#f4f9fe]"
          : "border-[var(--ds-line)] bg-white hover:border-slate-300",
      )}
    >
      {Icon ? (
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            checked ? "bg-[var(--ds-action)] text-white" : "bg-primary-50 text-primary",
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-black text-slate-900">{title}</span>
        {text ? <span className="text-sm text-slate-600">{text}</span> : null}
        {example ? <span className="mt-1 text-[13px] font-bold text-slate-700">{example}</span> : null}
      </span>
      {kind === "check" ? (
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-lg border-2",
            checked ? "border-[var(--ds-action)] bg-[var(--ds-action)]" : "border-[var(--ds-line)]",
          )}
          aria-hidden
        >
          {checked ? <CheckIcon className="size-4 text-white" strokeWidth={3.5} /> : null}
        </span>
      ) : null}
    </button>
  );
}

/** Etiqueta de ligar e desligar, para várias opções de rótulo curto (as ocupações, as filas de destino). */
export function TagToggle({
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
      aria-pressed={pressed}
      // Marcada, a etiqueta continua tirável e mostra o porquê (ex.: a sala ficou ocupada).
      disabled={note !== null && !pressed}
      onClick={onToggle}
      className={cn(
        "inline-flex items-center gap-2 rounded-[14px] border-2 border-b-4 py-2 pr-3.5 pl-2.5 font-extrabold transition-colors",
        "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
        "active:enabled:translate-y-0.5 active:enabled:border-b-2 disabled:cursor-not-allowed disabled:opacity-50",
        pressed
          ? "border-[var(--ds-action)] border-b-[#145a9b] bg-[#f4f9fe] text-[#0c2e4e]"
          : "border-[var(--ds-line)] bg-white text-slate-900",
      )}
    >
      <span
        className={cn(
          "flex size-5.5 items-center justify-center rounded-md",
          pressed ? "bg-[var(--ds-action)] text-white" : "bg-[#eef2f3] text-slate-500",
        )}
        aria-hidden
      >
        <CheckIcon className="size-3.5" strokeWidth={3} />
      </span>
      {label}
      {note ? <span className="font-bold text-slate-500">· {note}</span> : null}
    </button>
  );
}

/**
 * Uma linha do resumo (AD-085): ícone, rótulo e valor; tocar abre aquela pergunta. `changed` ganha a pílula
 * "alterado"; `locked` não abre (ex.: quem atende, fixo pela classificação de risco).
 */
export function SummaryRow({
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
      disabled={locked !== null}
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3.5 border-t-2 border-[var(--ds-line)] px-4 py-3.5 text-left first:border-t-0",
        "focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[var(--ds-action)]",
        changed ? "bg-[#f3fbf4]" : "bg-white enabled:hover:bg-[#f7fafb]",
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          changed ? "bg-[#2f9e44] text-white" : "bg-primary-50 text-primary",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-extrabold text-slate-500">
          {label}
          {changed ? <span className="rounded-full bg-[#e7f6ea] px-2.5 text-[#1d6b2c]">alterado</span> : null}
          {locked ? <span className="rounded-full bg-slate-100 px-2.5 text-slate-600">{locked}</span> : null}
        </span>
        <span className="flex flex-wrap items-center gap-1.5 font-extrabold text-slate-900">{children}</span>
      </span>
      {locked === null ? <ChevronRightIcon className="size-5 shrink-0 text-slate-400" aria-hidden /> : null}
    </button>
  );
}
