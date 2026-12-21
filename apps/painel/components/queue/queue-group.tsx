import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Um grupo de Atendimentos do dia: ícone, título e contagem; vazio não aparece. */
export function QueueGroup({
  title,
  icon: Icon,
  total,
  tone = "neutral",
  collapsed = false,
  children,
}: {
  title: string;
  icon: LucideIcon;
  total: number;
  tone?: "neutral" | "alert" | "called";
  collapsed?: boolean;
  children: ReactNode;
}) {
  if (total === 0) return null;
  const head = (
    <span className="flex items-center gap-2 font-semibold text-foreground">
      <Icon
        className={cn(
          "size-4.5",
          tone === "alert" ? "text-warning-ink" : tone === "called" ? "text-success-ink" : "text-muted-foreground",
        )}
        aria-hidden
      />
      {title}
      <span className="rounded-full bg-neutral-100 px-2 text-xs font-semibold text-neutral-600">{total}</span>
    </span>
  );
  const border =
    tone === "alert" ? "border-warning-border" : tone === "called" ? "border-success-border" : "border-border";
  if (collapsed)
    return (
      <details className={`rounded-lg border bg-card ${border}`}>
        <summary className="cursor-pointer list-none px-5 py-3">{head}</summary>
        <ul className="divide-y divide-neutral-100 border-t border-neutral-100 text-muted-foreground">{children}</ul>
      </details>
    );
  return (
    <section className={`overflow-hidden rounded-lg border bg-card ${border}`}>
      <header className="border-b border-neutral-100 px-5 py-3">{head}</header>
      <ul className="divide-y divide-neutral-100">{children}</ul>
    </section>
  );
}
