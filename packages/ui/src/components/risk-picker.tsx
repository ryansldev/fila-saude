"use client";

import { Toggle } from "@fila-saude/ui/components/toggle";
import { cn } from "@fila-saude/ui/lib/utils";
import { SmartphoneIcon } from "lucide-react";

export type RiskColor = "red" | "orange" | "yellow" | "green" | "blue";

// Escritas por extenso para o Tailwind achar as classes; nos dois atributos do `Toggle`, para vencer o cinza dele.
const DOT: Record<RiskColor, string> = {
  red: "bg-risk-red",
  orange: "bg-risk-orange",
  yellow: "bg-risk-yellow",
  green: "bg-risk-green",
  blue: "bg-risk-blue",
};
const ON: Record<RiskColor, string> = {
  red: "aria-pressed:border-risk-red aria-pressed:bg-risk-red aria-pressed:text-risk-red-text data-pressed:border-risk-red data-pressed:bg-risk-red data-pressed:text-risk-red-text",
  orange:
    "aria-pressed:border-risk-orange aria-pressed:bg-risk-orange aria-pressed:text-risk-orange-text data-pressed:border-risk-orange data-pressed:bg-risk-orange data-pressed:text-risk-orange-text",
  yellow:
    "aria-pressed:border-risk-yellow aria-pressed:bg-risk-yellow aria-pressed:text-risk-yellow-text data-pressed:border-risk-yellow data-pressed:bg-risk-yellow data-pressed:text-risk-yellow-text",
  green:
    "aria-pressed:border-risk-green aria-pressed:bg-risk-green aria-pressed:text-risk-green-text data-pressed:border-risk-green data-pressed:bg-risk-green data-pressed:text-risk-green-text",
  blue: "aria-pressed:border-risk-blue aria-pressed:bg-risk-blue aria-pressed:text-risk-blue-text data-pressed:border-risk-blue data-pressed:bg-risk-blue data-pressed:text-risk-blue-text",
};

/**
 * A escolha da cor do risco na triagem (Manchester, AD-058): uma pílula por cor, com o ponto e o nome. A marcada
 * pinta inteira na cor cheia (o texto no tom que passa AA nela); a sugerida pelo app leva o ícone do celular.
 */
function RiskPicker({
  options,
  value,
  suggested,
  onChange,
  className,
}: {
  options: { color: RiskColor; label: string }[];
  value: RiskColor | null;
  suggested?: RiskColor | null;
  onChange: (color: RiskColor) => void;
  className?: string;
}) {
  return (
    <fieldset data-slot="risk-picker" className={cn("m-0 flex flex-wrap gap-2 border-0 p-0", className)}>
      <legend className="sr-only">Cor do risco</legend>
      {options.map(({ color, label }) => (
        <Toggle
          key={color}
          variant="outline"
          pressed={value === color}
          onPressedChange={() => onChange(color)}
          className={cn("rounded-full pr-3.5 pl-3", ON[color])}
        >
          <span
            aria-hidden
            className={cn(
              "size-2.5 shrink-0 rounded-full ring-1 ring-black/10",
              value === color ? "bg-current" : DOT[color],
            )}
          />
          {label}
          {suggested === color ? (
            <span role="img" aria-label="sugerida pelo app">
              <SmartphoneIcon aria-hidden />
            </span>
          ) : null}
        </Toggle>
      ))}
    </fieldset>
  );
}

export { RiskPicker };
