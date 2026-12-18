"use client";

import { Popover } from "@base-ui/react/popover";
import { Building2Icon, CheckIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * O seletor do que a tela mostra (protótipo A dos Indicadores): um botão com o nome que abre a lista; a primeira opção
 * (ex.: "Toda a rede") vem separada das outras, e as sem dados ficam apagadas, mas escolhíveis.
 */
export function UnitPicker({
  options,
  current,
  pick,
  first,
}: {
  options: { id: string; label: string; muted?: string }[];
  current: string;
  pick: (id: string) => void;
  /** A opção que vem antes da linha (a rede inteira), se houver. */
  first?: { id: string; label: string; hint?: string };
}) {
  const [open, setOpen] = useState(false);
  const name = first?.id === current ? first.label : (options.find((o) => o.id === current)?.label ?? "");
  const item = (id: string, label: string, extra?: string, muted = false) => (
    <button
      key={id}
      type="button"
      aria-pressed={id === current}
      onClick={() => {
        setOpen(false);
        pick(id);
      }}
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]",
        id === current
          ? "bg-[#e8f1fb] text-[#145a9b]"
          : muted
            ? "text-slate-500 hover:bg-slate-100"
            : "text-slate-800 hover:bg-slate-100",
      )}
    >
      <span>
        {label}
        {extra ? <span className="ml-1.5 text-xs font-semibold text-slate-500">{extra}</span> : null}
      </span>
      {id === current ? <CheckIcon className="size-4 shrink-0" aria-hidden /> : null}
    </button>
  );
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger render={<Button variant="secondary" icon={Building2Icon} />}>
        <span className="max-w-[220px] truncate text-slate-900">{name}</span>
        <ChevronDownIcon className="size-4" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Popover.Popup
            aria-label="Escolher o que mostrar"
            className="flex max-h-[min(420px,70vh)] w-[300px] max-w-[calc(100vw-2rem)] flex-col gap-0.5 overflow-y-auto ds-pop rounded-2xl border border-slate-200 bg-white p-2 shadow-lg outline-none"
          >
            {first ? (
              <>
                {item(first.id, first.label, first.hint)}
                <hr className="my-1 border-slate-200" />
              </>
            ) : null}
            {options.map((o) => item(o.id, o.label, o.muted, Boolean(o.muted)))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
