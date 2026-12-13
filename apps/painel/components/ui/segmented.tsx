import { cn } from "@/lib/utils";

/** Cor de uma opção que tem sentido próprio (aberta em verde, fechada em vermelho, como as pílulas). */
const TONES = {
  green: {
    idle: "text-emerald-700 hover:text-emerald-900",
    active: "border-emerald-700 bg-emerald-600 text-white",
  },
  red: { idle: "text-red-700 hover:text-red-900", active: "border-red-700 bg-red-600 text-white" },
};

/**
 * Abas lado a lado (mesmo nome e forma do `Segmentado` do app): a escolhida fica cheia, com o
 * relevo leve do painel. Uma opção com `tone` leva a cor dela, escolhida ou não.
 */
export function Segmented<T extends string>({
  options,
  current,
  change,
  label,
}: {
  options: { id: T; label: string; tone?: keyof typeof TONES }[];
  current: T;
  change: (id: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
      {options.map((o) => {
        const active = o.id === current;
        const tone = o.tone ? TONES[o.tone] : null;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => change(o.id)}
            className={cn(
              "min-h-8 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
              active
                ? cn(
                    "border-2 border-b-[3px]",
                    // A cor da borda vem de um lugar só: o cn não reconhece a cor da linha do kit como cor e mantinha as duas.
                    tone?.active ?? "border-[var(--ds-line)] bg-white text-[var(--ds-action)]",
                  )
                : (tone?.idle ?? "text-slate-600 hover:text-slate-900"),
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
