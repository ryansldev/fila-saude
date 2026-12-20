"use client";

import { useSearchContext } from "fumadocs-ui/contexts/search";
import { SearchAdornments } from "@/components/doc-shell/search-field";

/** A busca das docs: o campo do topo abre a busca do Fumadocs (o texto de todas as páginas). */
export function DocsSearch() {
  const { setOpenSearch } = useSearchContext();
  return (
    <button
      type="button"
      onClick={() => setOpenSearch(true)}
      className="relative flex h-9 w-full max-w-sm cursor-pointer items-center rounded-md border border-input bg-neutral-50 pr-16 pl-8 text-left text-base text-muted-foreground transition-colors hover:bg-neutral-100"
    >
      <SearchAdornments />
      Buscar nas docs
    </button>
  );
}
