import { cn } from "@fila-saude/ui/lib/utils";
import type * as React from "react";

/**
 * A senha da pessoa (C-012) como etiqueta: cinza, algarismos de largura fixa. `size="lg"` é a prévia grande de um
 * cadastro ("a senha fica T-001").
 */
function Ticket({ className, size = "default", ...props }: React.ComponentProps<"span"> & { size?: "default" | "lg" }) {
  return (
    <span
      data-slot="ticket"
      data-size={size}
      className={cn(
        "ds-num inline-flex shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 font-semibold text-neutral-800",
        size === "lg" ? "px-8 py-3 text-5xl leading-none text-primary" : "w-20 py-1 text-lg",
        className,
      )}
      {...props}
    />
  );
}

export { Ticket };
