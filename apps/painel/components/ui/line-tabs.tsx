import { cn } from "@/lib/utils";

/** Abas sublinhadas (direção "sóbria" dos Indicadores): texto cinza, a escolhida em preto com um traço embaixo. */
export function LineTabs<T extends string>({
  options,
  current,
  change,
  label,
}: {
  options: { id: T; label: string }[];
  current: T;
  change: (id: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-x-6 border-b border-neutral-200">
      {options.map((o) => {
        const active = o.id === current;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => change(o.id)}
            className={cn(
              "-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
              active
                ? "border-neutral-900 text-neutral-900"
                : "border-transparent text-neutral-500 hover:text-neutral-800",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
