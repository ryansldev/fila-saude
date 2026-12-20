import { Kbd } from "@fila-saude/ui/components/kbd";
import { cn } from "@fila-saude/ui/lib/utils";
import { SearchIcon } from "lucide-react";

/** A cara do campo de busca do topo (lupa, fundo cinza-claro, `Ctrl K`), igual nas docs e na vitrine. */

export function SearchAdornments({ className }: { className?: string }) {
  return (
    <>
      <SearchIcon
        className={cn(
          "pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-600",
          className,
        )}
        aria-hidden
      />
      <Kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2">Ctrl K</Kbd>
    </>
  );
}
