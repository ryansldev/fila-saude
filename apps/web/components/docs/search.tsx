"use client";

import { InputGroup, InputGroupInput } from "@fila-saude/ui/components/input-group";
import { useSearchContext } from "fumadocs-ui/contexts/search";
import { SearchAddons } from "@/components/doc-shell/search-field";

/** A busca das docs: o mesmo campo do kit da vitrine; ao clicar (ou Enter), abre a busca do Fumadocs. */
export function DocsSearch() {
  const { setOpenSearch } = useSearchContext();
  return (
    <InputGroup className="w-full max-w-sm cursor-pointer">
      <InputGroupInput
        readOnly
        placeholder="Buscar nas docs"
        aria-label="Buscar nas docs"
        aria-haspopup="dialog"
        className="cursor-pointer"
        onClick={() => setOpenSearch(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpenSearch(true);
          }
        }}
      />
      <SearchAddons />
    </InputGroup>
  );
}
