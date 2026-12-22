import { cn } from "@fila-saude/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const alertVariants = cva(
  "group/alert relative grid w-full gap-0.5 overflow-hidden rounded-lg border px-4 py-3 text-left text-base text-foreground has-data-[slot=alert-action]:relative sm:has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-neutral-600 *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        neutral: "border-border bg-card shadow-xs",
        info: "border-info-border bg-info-bg *:[svg]:text-info-solid",
        success: "border-success-border bg-success-bg *:[svg]:text-success-solid",
        warning: "border-warning-border bg-warning-bg *:[svg]:text-warning-solid",
        danger: "border-danger-border bg-danger-bg *:[svg]:text-danger-solid",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      data-variant={variant ?? "neutral"}
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "font-semibold group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-base text-pretty text-neutral-700 [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4",
        className,
      )}
      {...props}
    />
  );
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn("mt-2 group-has-[>svg]/alert:col-start-2 sm:absolute sm:top-2 sm:right-2 sm:mt-0", className)}
      {...props}
    />
  );
}

export { Alert, AlertAction, AlertDescription, AlertTitle };
