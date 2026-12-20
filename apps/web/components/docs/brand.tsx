import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { DrLino } from "@fila-saude/ui/components/brand";
import { buttonVariants } from "@fila-saude/ui/components/button";
import { ArrowRight, CircleCheck, Info, OctagonX, TriangleExclamationPoint } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

// Os componentes das docs no design system da web (AD-103, AD-104): botões, avisos e o Dr. Lino do
// `@fila-saude/ui`; o resto nas classes `docs-*` de `app/docs/docs.css`.

type Action = { href: string; label: string };

// O topo da introdução: o Dr. Lino grande à direita do título, a fala dele no balão suave do kit e as ações.
export function Hero({
  section,
  title,
  lead,
  speech,
  detail,
  primary,
  secondary,
}: {
  section?: string;
  title: string;
  lead: string;
  speech: string;
  detail?: string;
  primary: Action;
  secondary?: Action;
}) {
  return (
    <div className="not-prose docs-hero">
      <div className="min-w-0">
        {section ? <span className="docs-eyebrow">{section}</span> : null}
        <h1 className="docs-hero-title">{title}</h1>
        <p className="docs-lead">{lead}</p>
        <div className="docs-hero-talk">
          <div className="docs-bubble">
            <strong>{speech}</strong>
            {detail ? <span>{detail}</span> : null}
          </div>
          <DrLino className="docs-hero-lino-sm" />
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href={primary.href} className={buttonVariants()}>
            {primary.label}
          </Link>
          {secondary ? (
            <Link href={secondary.href} className={buttonVariants({ variant: "secondary" })}>
              {secondary.label}
            </Link>
          ) : null}
        </div>
      </div>
      <DrLino className="docs-hero-lino" />
    </div>
  );
}

// O fluxo: etapas com borda fina, o número em pílula e setas.
export function Flow({ steps }: { steps: string[] }) {
  return (
    <div className="not-prose docs-flow">
      {steps.map((step, i) => (
        <Fragment key={step}>
          {i > 0 ? <ArrowRight className="docs-flow-arrow" aria-hidden="true" /> : null}
          <span className="docs-flow-step">
            <i>{i + 1}</i>
            {step}
          </span>
        </Fragment>
      ))}
    </div>
  );
}

// Cartão branco com borda fina e o ícone num quadrado cinza-claro. Com `href`, o cartão é o link.
export function Card({
  title,
  href,
  icon,
  children,
}: {
  title: string;
  href?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  const body = (
    <>
      {icon ? <span className="docs-card-tile">{icon}</span> : null}
      <span className="docs-card-title">{title}</span>
      {children ? <span className="docs-card-text">{children}</span> : null}
    </>
  );
  if (!href) return <div className="not-prose docs-card">{body}</div>;
  return (
    <Link href={href} className="not-prose docs-card docs-card-link">
      {body}
    </Link>
  );
}

export function Cards({ children }: { children: ReactNode }) {
  return <div className="not-prose my-6 grid gap-4 sm:grid-cols-2">{children}</div>;
}

const CALLOUT = {
  info: { variant: "info", icon: Info },
  warn: { variant: "warning", icon: TriangleExclamationPoint },
  error: { variant: "danger", icon: OctagonX },
  success: { variant: "success", icon: CircleCheck },
} as const;

// Aviso: o `Alert` do kit, com a barra e o ícone na cor do estado.
export function Callout({
  type = "info",
  title,
  children,
}: {
  type?: keyof typeof CALLOUT | "warning";
  title?: string;
  children: ReactNode;
}) {
  const tone = CALLOUT[type === "warning" ? "warn" : type];
  const Icon = tone.icon;
  return (
    <Alert variant={tone.variant} className="not-prose my-6">
      <Icon aria-hidden="true" />
      {title ? <AlertTitle>{title}</AlertTitle> : null}
      <AlertDescription className="[&_a]:text-foreground [&_code]:rounded [&_code]:bg-neutral-100 [&_code]:px-1 [&_code]:font-mono [&_code]:text-sm">
        {children}
      </AlertDescription>
    </Alert>
  );
}
