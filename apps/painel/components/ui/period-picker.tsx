"use client";

import { Popover } from "@base-ui/react/popover";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * O seletor de período (padrão de mercado, protótipo dos Indicadores): um botão com o nome e as datas que abre os
 * atalhos à esquerda e, à direita, o que a tela põe (os campos De/Até). Escolher um atalho fecha a janela.
 */
export function PeriodPicker<T extends string>({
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
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger render={<Button variant="secondary" icon={CalendarIcon} />}>
        <span className="text-slate-900">{label}</span>
        <span className="font-bold text-slate-500">{range}</span>
        <ChevronDownIcon className="size-4" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Popover.Popup
            aria-label="Escolher o período"
            className="flex w-[460px] max-w-[calc(100vw-2rem)] flex-wrap ds-pop rounded-2xl border border-slate-200 bg-white shadow-lg outline-none"
          >
            <div className="flex flex-[0_0_170px] flex-col gap-0.5 border-r border-slate-200 p-2">
              {options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={o.id === current}
                  onClick={() => pick(o.id)}
                  className={cn(
                    "rounded-lg px-3 py-2 text-left text-sm font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
                    o.id === current ? "bg-[var(--ds-action)] text-white" : "text-slate-700 hover:bg-slate-100",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <div className="flex min-w-[200px] flex-1 flex-col gap-3 p-4">{children}</div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
