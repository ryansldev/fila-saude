import { cn } from "@fila-saude/ui/lib/utils";
import type * as React from "react";

/** Os números de um período lado a lado, numa moldura só (o resumo dos Indicadores). O vão de 1 px mostra a borda. */
function StatGroup({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="stat-group"
      className={cn(
        "grid gap-px overflow-hidden rounded-lg border border-border bg-border shadow-xs sm:grid-cols-2 xl:grid-cols-4 [&>*]:bg-card",
        className,
      )}
      {...props}
    />
  );
}

const TONE = {
  good: "bg-success-bg text-success-ink",
  bad: "bg-danger-bg text-danger-ink",
  neutral: "bg-neutral-100 text-neutral-600",
} as const;

/**
 * Um número: o nome em cima, o valor grande (com a unidade menor ao lado) e a variação contra o período anterior,
 * verde quando é bom, vermelha quando é ruim. Sem medida, diz "sem medida" em vez de zero. O gráfico do número
 * entra como filho, embaixo.
 */
function Stat({
  label,
  value,
  unit,
  delta,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  label: React.ReactNode;
  value: number | null;
  unit?: string;
  delta?: { text: string; tone: keyof typeof TONE; versus?: string } | null;
}) {
  return (
    <div data-slot="stat" className={cn("flex min-w-0 flex-col gap-1 px-5 pt-4 pb-3", className)} {...props}>
      <p className="text-sm font-medium text-neutral-600">{label}</p>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        {value === null ? (
          <span className="py-1.5 text-base text-neutral-600">sem medida</span>
        ) : (
          <span className="ds-num text-3xl leading-tight font-semibold tracking-tight text-foreground">
            {value.toLocaleString("pt-BR")}
            {unit ? <span className="ml-1 text-base font-medium text-neutral-600">{unit}</span> : null}
          </span>
        )}
        {/* A variação numa pílula ao lado do número: verde quando é bom, vermelha quando é ruim. */}
        {delta ? (
          <span className={cn("ds-num rounded-md px-1.5 py-0.5 text-sm font-semibold", TONE[delta.tone])}>
            {delta.text}
          </span>
        ) : null}
      </div>
      {delta?.versus ? <span className="text-sm text-neutral-600">{delta.versus}</span> : null}
      {children}
    </div>
  );
}

export { Stat, StatGroup };
