import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Badge, StatusDot } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Meter } from "@fila-saude/ui/components/chart";
import { Field, FieldDescription, FieldLabel } from "@fila-saude/ui/components/field";
import { Input } from "@fila-saude/ui/components/input";
import { Stat, StatGroup } from "@fila-saude/ui/components/stat";
import { Switch } from "@fila-saude/ui/components/switch";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { ToggleGroup, ToggleGroupItem } from "@fila-saude/ui/components/toggle-group";
import { cn } from "@fila-saude/ui/lib/utils";
import { InfoIcon, PhoneIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DocArticle } from "@/components/doc-shell/article";
import { devOnly } from "./_shell/dev-only";
import { GROUPS } from "./_shell/nav";

/**
 * A capa da vitrine: as peças de verdade, juntas como numa tela do painel, cada uma com o link da sua página;
 * embaixo, o índice em texto.
 */
export default function DesignSystemHome() {
  devOnly();
  return (
    <DocArticle
      wide
      title="Design system"
      lead={
        <>
          As peças do painel, da TV e do site, do pacote{" "}
          <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-sm">@fila-saude/ui</code>. Cada uma
          abaixo é o componente real; clique no nome para ver as variações e o código.
        </>
      }
    >
      <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-6">
        <Cell to="botoes" name="Botões" className="md:col-span-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button icon={PhoneIcon}>Chamar próximo</Button>
            <Button variant="secondary">Chamar de novo</Button>
            <Button variant="text">Ver histórico</Button>
          </div>
        </Cell>
        <Cell to="pilulas-e-avisos" name="Pílulas e senha" className="md:col-span-3">
          <div className="flex flex-wrap items-center gap-2">
            <Ticket>C-012</Ticket>
            <Badge variant="success">chamando</Badge>
            <Badge variant="info">na unidade</Badge>
            <Badge variant="risk-yellow">urgente</Badge>
            <span className="flex items-center gap-1.5 text-sm text-neutral-700">
              <StatusDot tone="success" /> sessão aberta
            </span>
          </div>
        </Cell>
        <Cell to="campos" name="Campos" className="md:col-span-2">
          <Field>
            <FieldLabel htmlFor="ds-capa-nome">Nome da fila</FieldLabel>
            <Input id="ds-capa-nome" defaultValue="Acolhimento" />
            <FieldDescription>Aparece no app e na TV.</FieldDescription>
          </Field>
        </Cell>
        <Cell to="selecao" name="Seleção" className="md:col-span-2">
          <div className="flex flex-col gap-4">
            <ToggleGroup variant="segmented" defaultValue={["hoje"]} aria-label="Período">
              <ToggleGroupItem value="hoje">Hoje</ToggleGroupItem>
              <ToggleGroupItem value="7d">7 dias</ToggleGroupItem>
              <ToggleGroupItem value="30d">30 dias</ToggleGroupItem>
            </ToggleGroup>
            <Field orientation="horizontal">
              <Switch id="ds-capa-inscricoes" defaultChecked />
              <FieldLabel htmlFor="ds-capa-inscricoes">Aceitar inscrições pelo app</FieldLabel>
            </Field>
          </div>
        </Cell>
        <Cell to="numeros-e-graficos" name="Números" className="md:col-span-2">
          <StatGroup className="grid-cols-2 sm:grid-cols-2 xl:grid-cols-2">
            <Stat label="Na fila" value={12} />
            <Stat label="Espera média" value={17} unit="min" />
          </StatGroup>
          <Meter className="mt-4" tone="primary" value={0.62} />
        </Cell>
        <Cell to="pilulas-e-avisos" name="Avisos" className="md:col-span-6">
          <Alert variant="info">
            <InfoIcon />
            <AlertTitle>A sessão abre às 7h</AlertTitle>
            <AlertDescription>Quem se inscreveu pelo app recebe o aviso para sair de casa.</AlertDescription>
          </Alert>
        </Cell>
      </div>

      <nav aria-label="Páginas do design system" className="mt-16 grid gap-10 md:grid-cols-3">
        {GROUPS.map((g) => (
          <section key={g.id}>
            <h2 id={g.id} data-toc={g.title} className="scroll-mt-32 text-sm font-semibold text-neutral-600">
              {g.title}
            </h2>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {g.pages.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/design-system/${p.slug}`}
                    className="block py-3 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span className="font-medium">{p.title}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{p.lead}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </DocArticle>
  );
}

/** Uma célula da amostra: o componente vivo e, embaixo, o nome com o link da página. */
function Cell({
  to,
  name,
  className,
  children,
}: {
  to: string;
  name: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col justify-between gap-6 bg-card p-6", className)}>
      <div>{children}</div>
      <Link
        href={`/design-system/${to}`}
        className="w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {name}
      </Link>
    </div>
  );
}
