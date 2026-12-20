import { Card, CardDescription, CardHeader, CardTitle } from "@fila-saude/ui/components/card";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { DocArticle } from "@/components/doc-shell/article";
import { devOnly } from "./_shell/dev-only";
import { GROUPS } from "./_shell/nav";

/** A capa da vitrine: o que é o design system e o caminho para cada página. */
export default function DesignSystemHome() {
  devOnly();
  return (
    <DocArticle
      title="Design system"
      lead={
        <>
          Os princípios, os tokens e os componentes do painel, da TV e do site. Tudo aqui é o componente real do pacote{" "}
          <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-sm">@fila-saude/ui</code>, com o código
          para copiar.
        </>
      }
    >
      <div className="flex flex-col gap-12">
        {GROUPS.map((g) => (
          <section key={g.id} className="flex flex-col gap-4">
            <h2 id={g.id} data-toc={g.title} className="scroll-mt-32 text-xl font-semibold tracking-tight">
              {g.title}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.pages.map((p) => (
                <Link key={p.slug} href={`/design-system/${p.slug}`} className="group">
                  <Card className="h-full transition-colors group-hover:border-neutral-300 group-hover:bg-neutral-50">
                    <CardHeader className="gap-3">
                      <span className="flex size-9 items-center justify-center rounded-md border border-border bg-neutral-50 text-neutral-700">
                        <p.icon className="size-4" aria-hidden />
                      </span>
                      <CardTitle className="flex items-center gap-1.5 text-base">
                        {p.title}
                        <ArrowRightIcon
                          className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100"
                          aria-hidden
                        />
                      </CardTitle>
                      <CardDescription className="text-base">{p.lead}</CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </DocArticle>
  );
}
