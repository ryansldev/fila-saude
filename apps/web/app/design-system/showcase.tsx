import type { ReactNode } from "react";

/** Uma seção da vitrine: título, a frase de uso e os exemplos. */
export function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-8 border-t border-border py-12 first:border-t-0 first:pt-0">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 max-w-2xl text-md text-muted-foreground">{lead}</p>
      <div className="mt-6 flex flex-col gap-8">{children}</div>
    </section>
  );
}

/** Um exemplo: o nome, a área com o componente e o código para copiar. */
export function Example({ title, code, children }: { title: string; code?: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
      <div className="border-b border-border px-4 py-2.5 text-sm font-medium">{title}</div>
      <div className="flex flex-wrap items-center gap-3 p-6">{children}</div>
      {code ? (
        <pre className="overflow-x-auto border-t border-border bg-neutral-50 px-4 py-3 text-xs leading-5 text-neutral-700">
          <code>{code}</code>
        </pre>
      ) : null}
    </div>
  );
}
