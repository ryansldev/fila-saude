import { CheckIcon, HouseIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// AD-085 (design-system/estacao-encaminhar.md, rodada A): o cartão de um destino ao finalizar. A bolinha da escolha à
// esquerda, o nome (com "a mais comum" ao lado, sem quebrar linha), o selo do estado e, embaixo, só a consequência.

const STATES = {
  open: { label: "Aberta", icon: CheckIcon, tone: "border-[#bfe5c7] bg-[#eefaf0] text-[#1f6f31]" },
  end: { label: "Termina aqui", icon: HouseIcon, tone: "border-slate-400 bg-white text-slate-800" },
} as const;

export function DestinationCard({
  checked,
  onChoose,
  name,
  mostCommon = false,
  state,
  consequence,
}: {
  checked: boolean;
  onChoose: () => void;
  name: string;
  mostCommon?: boolean;
  /** `open`: fila do mesmo caminho; `end`: não encaminhar. */
  state: keyof typeof STATES;
  consequence: string;
}) {
  const s = STATES[state];
  const Icon = s.icon;
  return (
    // biome-ignore lint/a11y/useSemanticElements: o cartão inteiro é a opção (como o OptionCard), com o relevo do kit.
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onChoose}
      className={cn(
        "flex w-full items-start gap-3 rounded-2xl border-2 border-b-4 bg-white px-4 py-3.5 text-left",
        "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
        // Marcado: borda azul e anel azul-claro; o fundo não muda, para a cor do estado continuar legível.
        checked
          ? "border-[var(--ds-action)] border-b-[#145a9b] shadow-[0_0_0_3px_#cfe3f7]"
          : "border-[var(--ds-line)] hover:border-slate-300",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2",
          checked ? "border-[var(--ds-action)]" : "border-slate-300",
        )}
        aria-hidden
      >
        {checked ? <span className="size-2.5 rounded-full bg-[var(--ds-action)]" /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <span className="flex w-full min-w-0 items-center gap-2">
          <b className="min-w-0 truncate font-black text-slate-900">{name}</b>
          {mostCommon ? (
            <span className="shrink-0 rounded-full border border-[#cfe3f7] bg-[#eaf3fc] px-2.5 text-xs font-extrabold text-[var(--ds-action)]">
              a mais comum
            </span>
          ) : null}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] font-black",
            s.tone,
          )}
        >
          <Icon className="size-3.5" strokeWidth={2.4} aria-hidden />
          {s.label}
        </span>
        <small className="text-[13px] font-bold text-slate-600">{consequence}</small>
      </span>
    </button>
  );
}
