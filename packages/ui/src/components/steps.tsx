import { cn } from "@fila-saude/ui/lib/utils";
import type * as React from "react";

/** Uma lista numerada de passos ("como funciona"): o número num círculo e o texto ao lado. */
function Steps({ className, ...props }: React.ComponentProps<"ol">) {
  return <ol data-slot="steps" className={cn("flex flex-col gap-3", className)} {...props} />;
}

/** Um passo. `mark` troca o número (ex.: "!" num aviso, com `tone="warning"`). */
function Step({
  mark,
  tone = "brand",
  className,
  children,
  ...props
}: React.ComponentProps<"li"> & { mark: React.ReactNode; tone?: "brand" | "warning" }) {
  return (
    <li
      data-slot="step"
      className={cn("grid grid-cols-[28px_1fr] items-start gap-3 text-sm text-neutral-600", className)}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "ds-num flex size-7 items-center justify-center rounded-full font-semibold",
          tone === "warning" ? "bg-warning-bg text-warning-ink" : "bg-brand-50 text-brand-700",
        )}
      >
        {mark}
      </span>
      <span className="pt-1">{children}</span>
    </li>
  );
}

export { Step, Steps };
