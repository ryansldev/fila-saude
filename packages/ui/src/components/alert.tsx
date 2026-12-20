import { cn } from "@fila-saude/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const alertVariants = cva(
  "group/alert relative grid w-full gap-0.5 overflow-hidden rounded-lg border border-border bg-card py-3 pr-4 pl-5 text-left text-base text-foreground shadow-xs before:absolute before:inset-y-0 before:left-0 before:w-1 has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-neutral-600 *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        neutral: "before:bg-neutral-300",
        info: "before:bg-info-solid *:[svg]:text-info-solid",
        success: "before:bg-success-solid *:[svg]:text-success-solid",
        warning: "before:bg-warning-solid *:[svg]:text-warning-solid",
        danger: "before:bg-danger-solid *:[svg]:text-danger-solid",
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
        "text-base text-pretty text-neutral-600 [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4",
        className,
      )}
      {...props}
    />
  );
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-action" className={cn("absolute top-2 right-2", className)} {...props} />;
}

export { Alert, AlertAction, AlertDescription, AlertTitle };
