import { cn } from "@fila-saude/ui/lib/utils";
import { ArrowLeftIcon, ArrowRightIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Code } from "./code";
import { findPage } from "./nav";

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** A página de um assunto: trilha, título, frase de uso, o conteúdo e o anterior e o próximo. */
export function DocPage({ slug, children }: { slug: string; children: ReactNode }) {
  const found = findPage(slug);
  if (!found) return null;
  const { page, prev, next } = found;
  return (
    <article className="min-w-0">
      <nav aria-label="Trilha" className="flex items-center gap-1.5 text-sm text-neutral-600">
        <Link href="/design-system" className="hover:text-foreground">
          Design system
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden />
        <span>{page.group.title}</span>
        <ChevronRightIcon className="size-3.5" aria-hidden />
        <span className="font-medium text-foreground">{page.title}</span>
      </nav>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{page.title}</h1>
      <p className="mt-3 max-w-2xl text-md text-neutral-600">{page.lead}</p>
      <div className="mt-10 flex flex-col gap-14">{children}</div>
      <div className="mt-16 grid gap-4 border-t border-border pt-8 sm:grid-cols-2">
        {prev ? <PagerLink href={prev.slug} label="Anterior" title={prev.title} dir="prev" /> : <span />}
        {next ? <PagerLink href={next.slug} label="Próxima" title={next.title} dir="next" /> : null}
      </div>
    </article>
  );
}

function PagerLink({ href, label, title, dir }: { href: string; label: string; title: string; dir: "prev" | "next" }) {
  const Icon = dir === "prev" ? ArrowLeftIcon : ArrowRightIcon;
  return (
    <Link
      href={`/design-system/${href}`}
      className={cn(
        "group flex flex-col gap-1 rounded-lg border border-border bg-card p-4 shadow-xs transition-colors hover:border-neutral-300 hover:bg-neutral-50",
        dir === "next" && "items-end text-right",
      )}
    >
      <span className="flex items-center gap-1.5 text-sm text-neutral-600">
        {dir === "prev" ? <Icon className="size-3.5" aria-hidden /> : null}
        {label}
        {dir === "next" ? <Icon className="size-3.5" aria-hidden /> : null}
      </span>
      <span className="font-medium text-foreground">{title}</span>
    </Link>
  );
}

/** Um bloco da página, com título no "Nesta página". */
export function DocSection({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  const id = slugify(title);
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 id={id} data-toc={title} className="scroll-mt-32 text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {lead ? <p className="mt-1.5 max-w-2xl text-base text-neutral-600">{lead}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Um exemplo: a área com o componente real e, embaixo, o código para copiar. */
export function Example({ children, code, className }: { children: ReactNode; code?: string; className?: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
      <div
        className={cn(
          "flex min-h-32 flex-wrap items-center justify-center gap-3 bg-[radial-gradient(var(--color-neutral-200)_1px,transparent_1px)] [background-size:16px_16px] p-8",
          className,
        )}
      >
        {children}
      </div>
      {code ? <Code code={code} /> : null}
    </div>
  );
}
