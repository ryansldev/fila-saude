import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "@fila-saude/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2Icon, type LucideIcon } from "lucide-react";

/**
 * O botão da web (AD-104, "Sóbrio"): cheio só na ação principal; o resto com borda fina ou só texto. Foco no anel
 * azul; pressionado desce 1 px; desabilitado esmaece. As variações têm os mesmos nomes do botão do app.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-150 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:border-ring active:not-disabled:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary: "border-brand-700 bg-primary text-primary-foreground shadow-xs hover:bg-brand-700",
        // O rótulo já identifica o botão: a borda só contorna, clara, com a sombra mínima dando o volume.
        secondary:
          "border-neutral-300 bg-card text-foreground shadow-xs hover:border-neutral-400 hover:bg-neutral-50 aria-expanded:border-neutral-400 aria-expanded:bg-neutral-50",
        success: "border-success-solid bg-success-solid text-white shadow-xs hover:brightness-95",
        danger: "border-danger-solid bg-danger-solid text-white shadow-xs hover:brightness-95",
        outlineDanger: "border-danger-solid bg-card text-danger-ink shadow-xs hover:bg-danger-bg",
        text: "border-transparent text-brand-700 hover:bg-neutral-100",
        dangerText: "border-transparent text-danger-ink hover:bg-danger-bg",
      },
      size: {
        default: "h-9 px-3.5 text-base",
        compact: "h-8 px-2.5 text-sm",
        large: "h-11 px-5 text-lg",
        icon: "size-9 p-0",
        iconCompact: "size-8 p-0",
        iconSmall: "size-6 rounded-sm p-0 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

type Props = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Ícone à esquerda do rótulo (ou sozinho, no tamanho `icon`, com `aria-label`). */
    icon?: LucideIcon;
    /** Ação em andamento: não aceita clique, avisa o leitor de tela e mostra "Aguarde…". */
    loading?: boolean;
  };

function Button({ className, variant, size, icon: Icon, loading = false, disabled, children, ...props }: Props) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2Icon className="animate-spin" aria-hidden /> : Icon ? <Icon aria-hidden /> : null}
      {loading ? "Aguarde…" : children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
