"use client";

import { Button } from "@fila-saude/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@fila-saude/ui/components/popover";
import { Separator } from "@fila-saude/ui/components/separator";
import { cn } from "@fila-saude/ui/lib/utils";
import { Building2Icon, CheckIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";

/**
 * O seletor de unidade (o que a tela mostra, nos Indicadores): um botão com o nome que abre a lista; a primeira opção
 * (ex.: "Toda a rede") vem separada das outras, e as sem dados ficam apagadas, mas escolhíveis.
 */
function UnitPicker({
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
        "flex min-h-8 cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        id === current
          ? "bg-brand-50 font-medium text-brand-700"
          : muted
            ? "text-muted-foreground hover:bg-muted"
            : "text-foreground hover:bg-muted",
      )}
    >
      <span>
        {label}
        {extra ? <span className="ml-1.5 text-sm text-muted-foreground">{extra}</span> : null}
      </span>
      {id === current ? <CheckIcon className="size-4 shrink-0" aria-hidden /> : null}
    </button>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="secondary" icon={Building2Icon} />}>
        <span className="max-w-[220px] truncate">{name}</span>
        <ChevronDownIcon aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Escolher o que mostrar"
        className="max-h-[min(420px,70vh)] w-[300px] max-w-[calc(100vw-2rem)] gap-0.5 overflow-y-auto p-1.5"
      >
        {first ? (
          <>
            {item(first.id, first.label, first.hint)}
            <Separator className="my-1" />
          </>
        ) : null}
        {options.map((o) => item(o.id, o.label, o.muted, Boolean(o.muted)))}
      </PopoverContent>
    </Popover>
  );
}

export { UnitPicker };
