import { LINO_SVG } from "@fila-saude/design";
import { cn } from "@fila-saude/ui/lib/utils";
import type { ReactNode } from "react";

/** O símbolo do Fila Saúde: o coração com a cruz. Herda a cor do texto (por padrão, o azul da marca). */
function Logo({ className, title = "Fila Saúde" }: { className?: string; title?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      data-slot="logo"
      className={cn("size-7 shrink-0 text-brand-500", className)}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <path
        fill="currentColor"
        d="M5.127 23.609C6.564 36.242 20.52 48.093 29.33 54.212a4.673 4.673 0 0 0 5.34 0c8.81-6.119 22.767-17.97 24.203-30.603C60.863 6.099 38.967 3.972 32 13.977 25.033 3.972 3.137 6.1 5.127 23.61Z"
      />
      <path
        fill="#fff"
        d="M28.704 21.09a2.583 2.583 0 0 1 2.583-2.584h2.583a2.583 2.583 0 0 1 2.583 2.583v20.665a2.583 2.583 0 0 1-2.583 2.583h-2.583a2.583 2.583 0 0 1-2.583-2.583V21.09Z"
      />
      <path
        fill="#fff"
        d="M19.663 30.13a2.583 2.583 0 0 1 2.583-2.583H42.91a2.583 2.583 0 0 1 2.583 2.583v2.583a2.583 2.583 0 0 1-2.583 2.583H22.246a2.583 2.583 0 0 1-2.583-2.583V30.13Z"
      />
    </svg>
  );
}

/** O símbolo com o nome "fila saúde" em Nunito, minúsculo, como no site e no app. */
function BrandMark({ className }: { className?: string }) {
  return (
    <span data-slot="brand-mark" className={cn("inline-flex items-center gap-2", className)}>
      <span aria-hidden className="contents">
        <Logo className="size-7" />
      </span>
      <span className="font-brand text-xl leading-none font-black text-foreground lowercase">fila saúde</span>
    </span>
  );
}

/**
 * O Dr. Lino, mascote do Fila Saúde. O jaleco é transparente: sempre sobre fundo branco (ou o cinza-claro da aba
 * "hoje" do app), nunca em fundo colorido ou escuro.
 */
function DrLino({ className }: { className?: string }) {
  return (
    <div
      data-slot="dr-lino"
      className={cn("w-24 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full", className)}
      role="img"
      aria-label="Dr. Lino"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG fixo do pacote de design.
      dangerouslySetInnerHTML={{ __html: LINO_SVG }}
    />
  );
}

/** O balão de fala do Dr. Lino: azul bem claro, sem borda, com a pontinha à esquerda. Cresce com o texto (em `em`). */
function Bubble({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative rounded-[1.1em] rounded-tl-[0.4em] bg-brand-50 px-[1.1em] py-[0.8em] font-semibold text-neutral-900",
        "before:absolute before:top-[0.8em] before:-left-[0.45em] before:border-[0.5em] before:border-l-0 before:border-transparent before:border-r-brand-50 before:content-['']",
        className,
      )}
    >
      {children}
    </div>
  );
}

export { BrandMark, Bubble, DrLino, Logo };
