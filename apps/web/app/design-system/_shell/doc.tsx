import { cn } from "@fila-saude/ui/lib/utils";
import type { ReactNode } from "react";
import { DocArticle } from "@/components/doc-shell/article";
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
  const link = (p: typeof prev) => (p ? { title: p.title, href: `/design-system/${p.slug}` } : null);
  return (
    <DocArticle
      crumbs={[{ title: "Design system", href: "/design-system" }, { title: page.group.title }, { title: page.title }]}
      title={page.title}
      lead={page.lead}
      prev={link(prev)}
      next={link(next)}
    >
      <div className="flex flex-col gap-14">{children}</div>
    </DocArticle>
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
