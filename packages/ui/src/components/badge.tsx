import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@fila-saude/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

/**
 * A pílula de estado (AD-104): a palavra do estado sempre escrita, a cor só reforça. `risk-*` são as cinco cores do
 * Manchester (AD-058): fundo claro na cor, o ponto na cor cheia e o texto escuro (AA em todas).
 */
const badgeVariants = cva(
  "inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border border-transparent px-2.5 text-sm font-medium whitespace-nowrap focus-visible:ring-3 focus-visible:ring-ring/40 [&>svg]:pointer-events-none [&>svg]:size-3.5!",
  {
    variants: {
      variant: {
        neutral:
          "border-neutral-200 bg-neutral-50 text-neutral-700 before:size-1.5 before:shrink-0 before:rounded-full before:bg-current",
        outline: "border-neutral-300 bg-card text-neutral-700",
        info: "border-info-border bg-info-bg text-info-ink before:size-1.5 before:shrink-0 before:rounded-full before:bg-current",
        success:
          "border-success-border bg-success-bg text-success-ink before:size-1.5 before:shrink-0 before:rounded-full before:bg-current",
        warning:
          "border-warning-border bg-warning-bg text-warning-ink before:size-1.5 before:shrink-0 before:rounded-full before:bg-current",
        danger:
          "border-danger-border bg-danger-bg text-danger-ink before:size-1.5 before:shrink-0 before:rounded-full before:bg-current",
        "risk-red":
          "border-risk-red/45 bg-risk-red/12 text-foreground before:size-2 before:shrink-0 before:rounded-full before:bg-risk-red before:ring-1 before:ring-black/10",
        "risk-orange":
          "border-risk-orange/45 bg-risk-orange/12 text-foreground before:size-2 before:shrink-0 before:rounded-full before:bg-risk-orange before:ring-1 before:ring-black/10",
        "risk-yellow":
          "border-risk-yellow/45 bg-risk-yellow/12 text-foreground before:size-2 before:shrink-0 before:rounded-full before:bg-risk-yellow before:ring-1 before:ring-black/10",
        "risk-green":
          "border-risk-green/45 bg-risk-green/12 text-foreground before:size-2 before:shrink-0 before:rounded-full before:bg-risk-green before:ring-1 before:ring-black/10",
        "risk-blue":
          "border-risk-blue/45 bg-risk-blue/12 text-foreground before:size-2 before:shrink-0 before:rounded-full before:bg-risk-blue before:ring-1 before:ring-black/10",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

function Badge({
  className,
  variant = "neutral",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

/** Só o ponto de estado, para onde a palavra já está ao lado ou no nome acessível (ex.: "sessão aberta" no menu). */
function StatusDot({
  tone = "neutral",
  className,
  ...props
}: React.ComponentProps<"span"> & { tone?: "neutral" | "info" | "success" | "warning" | "danger" }) {
  return (
    <span
      data-slot="status-dot"
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        {
          neutral: "bg-neutral-400",
          info: "bg-chart-1",
          success: "bg-success-solid",
          warning: "bg-warning-solid",
          danger: "bg-danger-solid",
        }[tone],
        className,
      )}
      {...props}
    />
  );
}

export { Badge, badgeVariants, StatusDot };
