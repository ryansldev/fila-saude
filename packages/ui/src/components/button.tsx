import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "@fila-saude/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2Icon, type LucideIcon } from "lucide-react";

/**
 * O botão da web, com o relevo do botão do app (referência: Duolingo, AD-106): uma base mais escura embaixo
 * (`--lip`, na altura `--relief`) que some quando o botão afunda ao ser pressionado. Cheio só na ação principal;
 * o secundário é branco com borda e base cinza-claras; o botão de texto não tem relevo. Foco no anel azul;
 * desabilitado fica plano e esmaecido. As variações têm os mesmos nomes do botão do app.
 */
const buttonVariants = cva(
  [
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 border font-bold whitespace-nowrap outline-none select-none",
    "shadow-[0_var(--relief)_0_var(--lip)] transition-[transform,box-shadow,background-color,border-color,color] duration-100 ease-(--ds-ease-out)",
    "active:not-disabled:translate-y-[calc(var(--relief)-1px)] active:not-disabled:shadow-[0_1px_0_var(--lip)]",
    "focus-visible:ring-3 focus-visible:ring-ring/40",
    "disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
    "motion-reduce:active:not-disabled:translate-y-0",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        primary:
          "border-transparent bg-primary text-primary-foreground [--lip:var(--color-brand-800)] hover:bg-brand-500",
        secondary:
          "border-2 border-neutral-300 bg-card text-brand-700 [--lip:var(--color-neutral-300)] hover:bg-neutral-50 aria-expanded:bg-neutral-50",
        success:
          "border-transparent bg-success-solid text-white [--lip:color-mix(in_oklab,var(--color-success-solid)_70%,black)] hover:brightness-105",
        danger:
          "border-transparent bg-danger-solid text-white [--lip:color-mix(in_oklab,var(--color-danger-solid)_70%,black)] hover:brightness-105",
        outlineDanger:
          "border-2 border-neutral-300 bg-card text-danger-ink [--lip:var(--color-neutral-300)] hover:bg-danger-bg",
        text: "border-transparent font-semibold text-brand-700 [--relief:0px] hover:bg-neutral-100",
        dangerText: "border-transparent font-semibold text-danger-ink [--relief:0px] hover:bg-danger-bg",
      },
      size: {
        default: "h-9 rounded-[10px] px-3.5 text-base [--relief:3px]",
        compact: "h-8 rounded-lg px-2.5 text-sm [--relief:2px]",
        large: "h-11 rounded-xl px-5 text-lg [--relief:4px]",
        icon: "size-9 rounded-[10px] p-0 [--relief:3px]",
        iconCompact: "size-8 rounded-lg p-0 [--relief:2px]",
        iconSmall: "size-6 rounded-md p-0 [--relief:2px] [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    compoundVariants: [
      // O botão de texto não tem relevo em nenhum tamanho.
      { variant: ["text", "dangerText"], className: "[--relief:0px] shadow-none active:not-disabled:translate-y-px" },
    ],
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
