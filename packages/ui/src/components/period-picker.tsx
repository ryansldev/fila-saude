"use client";

import { Button } from "@fila-saude/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@fila-saude/ui/components/popover";
import { cn } from "@fila-saude/ui/lib/utils";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * O seletor de período (padrão de mercado): um botão com o nome e as datas que abre os atalhos à esquerda e, à
 * direita, o que a tela põe (os campos De/Até). Escolher um atalho fecha a janela.
 */
function PeriodPicker<T extends string>({
  label,
  range,
  options,
  current,
  pick,
  open,
  onOpenChange,
  children,
}: {
  label: string;
  range: string;
  options: { id: T; label: string }[];
  current: T;
  pick: (id: T) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={<Button variant="secondary" icon={CalendarIcon} />}>
        <span>{label}</span>
        <span className="ds-num text-muted-foreground max-sm:hidden">{range}</span>
        <ChevronDownIcon aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Escolher o período"
        className="w-[460px] max-w-[calc(100vw-2rem)] flex-row flex-wrap gap-0 p-0"
      >
        <div className="flex flex-[0_0_170px] flex-col gap-0.5 border-r border-border p-2">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={o.id === current}
              onClick={() => pick(o.id)}
              className={cn(
                "h-8 cursor-pointer rounded-md px-2.5 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                o.id === current ? "bg-brand-50 font-medium text-brand-700" : "text-foreground hover:bg-muted",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex min-w-[200px] flex-1 flex-col gap-3 p-4">{children}</div>
      </PopoverContent>
    </Popover>
  );
}

export { PeriodPicker };
