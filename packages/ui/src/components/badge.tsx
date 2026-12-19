import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@fila-saude/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

/**
 * A pílula de estado (AD-104): a palavra do estado sempre escrita, a cor só reforça. `risk-*` são as cinco cores do
 * Manchester (AD-058), cheias, com o texto que passa AA.
 */
const badgeVariants = cva(
  "inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm border border-transparent px-2 text-xs font-medium whitespace-nowrap focus-visible:ring-3 focus-visible:ring-ring/40 [&>svg]:pointer-events-none [&>svg]:size-3.5!",
  {
    variants: {
      variant: {
        neutral: "bg-neutral-100 text-neutral-700",
        outline: "border-neutral-300 bg-card text-neutral-700",
        info: "bg-info-bg text-info-ink",
        success: "bg-success-bg text-success-ink",
        warning: "bg-warning-bg text-warning-ink",
        danger: "bg-danger-bg text-danger-ink",
        "risk-red": "bg-risk-red text-risk-red-text",
        "risk-orange": "bg-risk-orange text-risk-orange-text",
        "risk-yellow": "bg-risk-yellow text-risk-yellow-text",
        "risk-green": "bg-risk-green text-risk-green-text",
        "risk-blue": "bg-risk-blue text-risk-blue-text",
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

export { Badge, badgeVariants };
