"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@fila-saude/ui/components/combobox";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { SearchAdornments } from "@/components/doc-shell/search-field";
import { PAGES } from "./nav";

type Item = { value: string; label: string; group: string };
const ITEMS: Item[] = PAGES.map((p) => ({ value: p.slug, label: p.title, group: p.group.title }));

/** A busca da vitrine: escolhe uma página pelo nome. `Ctrl K` (ou `⌘ K`) leva o foco para ela. */
export function Search() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Combobox<Item>
      items={ITEMS}
      itemToStringLabel={(i) => i.label}
      onValueChange={(i) => i && router.push(`/design-system/${i.value}`)}
      value={null}
    >
      <div className="relative w-full max-w-sm">
        <ComboboxInput
          ref={input}
          placeholder="Buscar no design system"
          aria-label="Buscar no design system"
          showTrigger={false}
          className="w-full bg-neutral-50 shadow-none [&_input]:pr-16 [&_input]:pl-8"
        />
        <SearchAdornments />
      </div>
      <ComboboxContent>
        <ComboboxEmpty>Nada com esse nome.</ComboboxEmpty>
        <ComboboxList>
          {(i: Item) => (
            <ComboboxItem key={i.value} value={i}>
              <span>{i.label}</span>
              <span className="ml-auto text-sm text-muted-foreground">{i.group}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
