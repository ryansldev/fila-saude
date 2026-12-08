import { SmartphoneIcon } from "lucide-react";
import type { TriageColor } from "@/lib/triage";
import { cn } from "@/lib/utils";

/**
 * Uma cor da classificação de risco: pílula com a bolinha e o nome; marcada, pinta inteira (a bolinha fica branca).
 * A sugerida pelo app leva o ícone do celular. O tempo-alvo fica em "ver as cinco cores do Manchester".
 */
export function RiskPill({
  color,
  selected,
  suggested,
  onClick,
}: {
  color: TriageColor;
  selected: boolean;
  suggested: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border-2 border-b-4 py-1.5 pr-4 pl-3 text-[15px] font-black transition",
        "active:translate-y-px active:border-b-[3px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
        selected ? color.tone.full : "border-[var(--ds-line)] bg-white text-slate-900 hover:border-slate-300",
      )}
    >
      <span
        className={cn("size-3.5 shrink-0 rounded-full", selected ? "bg-white ring-2 ring-black/25" : color.tone.dot)}
        aria-hidden
      />
      {color.label}
      {suggested ? (
        <span role="img" aria-label="sugerida pelo app" className={selected ? "" : "text-slate-500"}>
          <SmartphoneIcon className="size-3.5" aria-hidden />
        </span>
      ) : null}
    </button>
  );
}
