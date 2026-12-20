import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@fila-saude/ui/components/breadcrumb";
import { Card, CardContent } from "@fila-saude/ui/components/card";
import { cn } from "@fila-saude/ui/lib/utils";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Toc } from "./toc";
import type { Crumb, PagerLink } from "./types";

/**
 * Uma página: trilha, título e frase de uso, o conteúdo, o anterior e o próximo; à direita, "Nesta página".
 * Sem `title`, a página traz o próprio cabeçalho. `wide` tira o "Nesta página" para o conteúdo ocupar tudo.
 */
export function DocArticle({
  crumbs,
  title,
  lead,
  prev,
  next,
  wide = false,
  children,
}: {
  crumbs?: Crumb[];
  title?: ReactNode;
  lead?: ReactNode;
  prev?: PagerLink | null;
  next?: PagerLink | null;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid grid-cols-1 gap-10", !wide && "xl:grid-cols-[minmax(0,1fr)_200px]")}>
      <article data-doc-article className="min-w-0 py-10">
        {crumbs?.length ? (
          <Breadcrumb className="mb-4">
            <BreadcrumbList>
              {crumbs.map((c, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a trilha não muda de ordem.
                <Fragment key={i}>
                  {i > 0 ? <BreadcrumbSeparator /> : null}
                  <BreadcrumbItem>
                    {i === crumbs.length - 1 ? (
                      <BreadcrumbPage>{c.title}</BreadcrumbPage>
                    ) : c.href ? (
                      <BreadcrumbLink render={<Link href={c.href} />}>{c.title}</BreadcrumbLink>
                    ) : (
                      c.title
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        ) : null}
        {title ? <h1 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h1> : null}
        {lead ? <p className="mt-3 max-w-2xl text-md text-neutral-600">{lead}</p> : null}
        <div className={cn(title ? "mt-10" : undefined)}>{children}</div>
        {prev || next ? (
          <div className="mt-16 grid gap-4 border-t border-border pt-8 sm:grid-cols-2">
            {prev ? <Pager link={prev} dir="prev" /> : <span />}
            {next ? <Pager link={next} dir="next" /> : null}
          </div>
        ) : null}
      </article>
      {wide ? null : (
        <aside className="sticky top-[6.25rem] hidden h-[calc(100vh-6.25rem)] overflow-y-auto py-10 xl:block">
          <Toc />
        </aside>
      )}
    </div>
  );
}

function Pager({ link, dir }: { link: PagerLink; dir: "prev" | "next" }) {
  const Icon = dir === "prev" ? ArrowLeftIcon : ArrowRightIcon;
  return (
    <Link href={link.href} className="group">
      <Card size="sm" className="h-full transition-colors group-hover:border-neutral-300 group-hover:bg-neutral-50">
        <CardContent className={cn("flex flex-col gap-1", dir === "next" && "items-end text-right")}>
          <span className="flex items-center gap-1.5 text-sm text-neutral-600">
            {dir === "prev" ? <Icon className="size-3.5" aria-hidden /> : null}
            {dir === "prev" ? "Anterior" : "Próxima"}
            {dir === "next" ? <Icon className="size-3.5" aria-hidden /> : null}
          </span>
          <span className="font-medium text-foreground">{link.title}</span>
        </CardContent>
      </Card>
    </Link>
  );
}
