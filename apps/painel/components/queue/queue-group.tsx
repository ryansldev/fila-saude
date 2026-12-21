import { Badge } from "@fila-saude/ui/components/badge";
import { Card } from "@fila-saude/ui/components/card";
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
      <Badge variant="outline" className="ds-num">
        {total}
      </Badge>
    </span>
  );
  const border = tone === "alert" ? "border-warning-border" : tone === "called" ? "border-success-border" : undefined;
  if (collapsed)
    return (
      <Card className={cn("gap-0 py-0", border)}>
        <details>
          <summary className="cursor-pointer list-none px-5 py-3">{head}</summary>
          <ul className="divide-y border-t text-muted-foreground">{children}</ul>
        </details>
      </Card>
    );
  return (
    <Card className={cn("gap-0 py-0", border)}>
      <header className="border-b px-5 py-3">{head}</header>
      <ul className="divide-y">{children}</ul>
    </Card>
  );
}
