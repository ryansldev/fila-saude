"use client";

import { Button } from "@fila-saude/ui/components/button";
import type { LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";

const TONE = { neutral: "text-muted-foreground", alert: "text-warning-ink", called: "text-success-ink" } as const;

/** As colunas da tabela da fila: o cabeçalho usa o mesmo número que as linhas. */
export const QUEUE_COLUMNS = 5;

/**
 * Um grupo de Atendimentos do dia, dentro da tabela da fila: uma faixa com ícone, título e contagem, e as linhas
 * embaixo. Vazio não aparece; `collapsed` começa fechado e abre com "Mostrar".
 */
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
  tone?: keyof typeof TONE;
  collapsed?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!collapsed);
  if (total === 0) return null;
  return (
    <tbody className={cn("divide-y divide-border border-t border-border", !open && "text-muted-foreground")}>
      <tr className="bg-neutral-50">
        <th colSpan={QUEUE_COLUMNS} scope="colgroup" className="px-5 py-1.5 text-left text-sm font-semibold">
          <span className="flex items-center gap-2">
            <Icon className={cn("size-4", TONE[tone])} aria-hidden />
            {title}
            <span className="ds-num font-normal text-muted-foreground">{total}</span>
            {collapsed ? (
              <Button variant="text" size="compact" className="ml-auto" onClick={() => setOpen(!open)}>
                {open ? "Esconder" : "Mostrar"}
              </Button>
            ) : null}
          </span>
        </th>
      </tr>
      {open ? children : null}
    </tbody>
  );
}
