import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Cartão que escolhe o que a tela mostra (a rede e as unidades nos Indicadores): o cartão inteiro é o botão, com o
 * conteúdo que a tela põe; o escolhido fica com a borda e o fundo da ação.
 */
export function PickCard({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "rounded-[14px] border-2 text-left text-slate-900 transition-colors",
        "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
        selected ? "border-[var(--ds-action)] bg-[#e8f1fb]" : "border-slate-200 bg-white hover:border-slate-300",
        className,
      )}
    >
      {children}
    </button>
  );
}
