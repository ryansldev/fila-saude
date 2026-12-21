import { cn } from "@fila-saude/ui/lib/utils";
import type * as React from "react";

/**
 * A senha da pessoa (C-012) como etiqueta: cinza, algarismos de largura fixa. `size="lg"` é a prévia grande de um
 * cadastro ("a senha fica T-001").
 */
/**
 * A senha com os algarismos de largura fixa e o hífen na largura normal: na Inter, `tabular-nums` deixa o hífen tão
 * largo quanto um algarismo, e "C-012" vira "C - 012".
 */
function TicketText({ children }: { children: string }) {
  const at = children.indexOf("-");
  if (at < 0) return children;
  return (
    <>
      {children.slice(0, at)}
      <span className="[font-variant-numeric:normal]">-</span>
      {children.slice(at + 1)}
    </>
  );
}

function Ticket({
  className,
  size = "default",
  children,
  ...props
}: React.ComponentProps<"span"> & { size?: "default" | "lg" }) {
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
    >
      {typeof children === "string" ? <TicketText>{children}</TicketText> : children}
    </span>
  );
}

export { Ticket, TicketText };
