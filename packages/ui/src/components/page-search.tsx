"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@fila-saude/ui/components/combobox";
import { InputGroupAddon } from "@fila-saude/ui/components/input-group";
import { Kbd } from "@fila-saude/ui/components/kbd";
import { cn } from "@fila-saude/ui/lib/utils";
import { SearchIcon } from "lucide-react";
import { useEffect, useRef } from "react";

type PageItem = { value: string; label: string; group?: string };

/**
 * A busca de páginas da barra do topo: escolhe uma página pelo nome e chama `pick`. `Ctrl K` (ou `⌘ K`) leva o foco
 * para ela; `shortcut={false}` desliga o atalho (um exemplo dentro de outra página que já o usa).
 */
function PageSearch({
  items,
  pick,
  placeholder = "Buscar uma página",
  shortcut = true,
  className,
}: {
  items: PageItem[];
  pick: (value: string) => void;
  placeholder?: string;
  shortcut?: boolean;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);
  return (
    <Combobox<PageItem>
      items={items}
      itemToStringLabel={(i) => i.label}
      onValueChange={(i) => i && pick(i.value)}
      value={null}
    >
      <ComboboxInput
        ref={input}
        placeholder={placeholder}
        aria-label={placeholder}
        showTrigger={false}
        className={cn("w-full max-w-xs", className)}
      >
        <InputGroupAddon>
          <SearchIcon aria-hidden />
        </InputGroupAddon>
        <InputGroupAddon align="inline-end">
          <Kbd>Ctrl K</Kbd>
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>Nenhuma página com esse nome.</ComboboxEmpty>
        <ComboboxList>
          {(i: PageItem) => (
            <ComboboxItem key={i.value} value={i}>
              <span>{i.label}</span>
              {i.group ? <span className="ml-auto text-sm text-muted-foreground">{i.group}</span> : null}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export { PageSearch };
