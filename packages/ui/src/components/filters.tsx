import { cn } from "@fila-saude/ui/lib/utils";
import type { LucideIcon } from "lucide-react";
import { useId } from "react";

export type FilterOption<T extends string> = {
  id: T;
  label: string;
  /** Número ou estado curto ao lado do rótulo ("4", "abre às 13:00"), em peso menor: sem "·". */
  detail?: string;
  icon?: LucideIcon;
  disabled?: boolean;
};

/**
 * Pílulas de escolha (uma por vez), no lugar de um menu suspenso quando a escolha tem mais de uma informação. São
 * rádios de verdade (setas no teclado, leitor de tela); a escolhida fica em azul claro, como o item escolhido.
 */
function Filters<T extends string>({
  label,
  options,
  current,
  change,
  className,
}: {
  label: string;
  options: FilterOption<T>[];
  current: T;
  change: (id: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <div data-slot="filters" role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map(({ id, label: text, detail, icon: Icon, disabled }) => {
        const chosen = id === current;
        return (
          <label
            key={id}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-base font-medium shadow-xs transition-colors",
              "has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/40",
              chosen
                ? "border-brand-200 bg-brand-50 text-brand-700"
                : "border-input bg-card text-foreground hover:bg-neutral-50",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={chosen}
              disabled={disabled}
              onChange={() => !disabled && change(id)}
              className="sr-only"
            />
            {Icon ? <Icon className="size-4 shrink-0" aria-hidden /> : null}
            <span>{text}</span>
            {detail ? (
              <span
                className={cn(
                  "ds-num rounded-full px-1.5 text-xs font-semibold",
                  chosen ? "bg-brand-100 text-brand-700" : "bg-neutral-100 text-muted-foreground",
                )}
              >
                {detail}
              </span>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}

export { Filters };
