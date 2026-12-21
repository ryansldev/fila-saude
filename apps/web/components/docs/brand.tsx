import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { DrLino } from "@fila-saude/ui/components/brand";
import { buttonVariants } from "@fila-saude/ui/components/button";
import { CircleCheck, Info, OctagonX, TriangleExclamationPoint } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

// Os componentes das docs no design system da web (AD-103, AD-104): botões, avisos e o Dr. Lino do
// `@fila-saude/ui`; o resto nas classes `docs-*` de `app/docs/docs.css`.

type Action = { href: string; label: string };

// O topo da introdução: o Dr. Lino grande à direita do título, a fala dele no balão suave do kit e as ações.
export function Hero({
  title,
  lead,
  speech,
  detail,
  primary,
  secondary,
}: {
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

type JourneyStep = { title: string; text: string; routes: string[] };

// O caminho do paciente: cada passo com a frase do que acontece e as rotas da API que ele usa (do OpenAPI v1).
export function Journey({ steps }: { steps: JourneyStep[] }) {
  return (
    <ol className="not-prose docs-journey">
      {steps.map((step) => (
        <li key={step.title}>
          <div>
            <b>{step.title}</b>
            <p>{step.text}</p>
          </div>
          <ul aria-label="Rotas">
            {step.routes.map((route) => {
              const [method, path] = route.split(" ");
              return (
                <li key={route}>
                  <span>{method}</span>
                  {/* A rota só quebra antes de uma barra, nunca no meio de um nome. */}
                  <code>
                    {path
                      .split("/")
                      .slice(1)
                      .map((part, i, parts) => (
                        // A posição entra na chave: o mesmo trecho pode se repetir na rota.
                        <Fragment key={parts.slice(0, i + 1).join("/")}>
                          /{part}
                          {i < parts.length - 1 ? <wbr /> : null}
                        </Fragment>
                      ))}
                  </code>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

// Um caminho das docs: uma linha da lista, com o ícone de uma cor, o título e a frase. Com `href`, a linha é o link.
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
      {icon ? <span className="docs-card-icon">{icon}</span> : null}
      <span>
        <span className="docs-card-title">{title}</span>
        {children ? <span className="docs-card-text">{children}</span> : null}
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="docs-card docs-card-link">
          {body}
        </Link>
      ) : (
        <div className="docs-card">{body}</div>
      )}
    </li>
  );
}

export function Cards({ children }: { children: ReactNode }) {
  return <ul className="not-prose docs-cards">{children}</ul>;
}

const CALLOUT = {
  info: { variant: "info", icon: Info },
  warn: { variant: "warning", icon: TriangleExclamationPoint },
  error: { variant: "danger", icon: OctagonX },
  success: { variant: "success", icon: CircleCheck },
} as const;

// Aviso: o `Alert` do kit, com o fundo e o ícone na cor do estado.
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
