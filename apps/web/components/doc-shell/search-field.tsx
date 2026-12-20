import { InputGroupAddon } from "@fila-saude/ui/components/input-group";
import { Kbd } from "@fila-saude/ui/components/kbd";
import { SearchIcon } from "lucide-react";

/** A lupa e o `Ctrl K` do campo de busca do topo (dentro de um `InputGroup` do kit), nas docs e na vitrine. */
export function SearchAddons() {
  return (
    <>
      <InputGroupAddon>
        <SearchIcon aria-hidden />
      </InputGroupAddon>
      <InputGroupAddon align="inline-end">
        <Kbd>Ctrl K</Kbd>
      </InputGroupAddon>
    </>
  );
}
