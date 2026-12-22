"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { toggleVariants } from "@fila-saude/ui/components/toggle";
import { cn } from "@fila-saude/ui/lib/utils";
import type { VariantProps } from "class-variance-authority";
import * as React from "react";

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
    orientation?: "horizontal" | "vertical";
  }
>({
  size: "default",
  variant: "default",
  spacing: 2,
  orientation: "horizontal",
});

function ToggleGroup({
  className,
  variant,
  size,
  spacing = 2,
  orientation = "horizontal",
  children,
  ...props
}: ToggleGroupPrimitive.Props &
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
    orientation?: "horizontal" | "vertical";
  }) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      data-orientation={orientation}
      style={{ "--gap": spacing } as React.CSSProperties}
      className={cn(
        "group/toggle-group flex w-fit flex-row items-center gap-[--spacing(var(--gap))] rounded-md data-vertical:flex-col data-vertical:items-stretch",
        // O segmentado: o trilho cinza e a opção escolhida em branco, como as abas.
        "data-[variant=segmented]:min-h-9 data-[variant=segmented]:gap-0 data-[variant=segmented]:bg-muted data-[variant=segmented]:p-[3px]",
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size, spacing, orientation }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

function ToggleGroupItem({
  className,
  children,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext);

  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      data-variant={context.variant || variant}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        "shrink-0 group-data-[spacing=0]/toggle-group:rounded-none group-data-[spacing=0]/toggle-group:px-2 focus:z-10 focus-visible:z-10 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-end]:pr-1.5 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-start]:pl-1.5 group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-l-lg group-data-vertical/toggle-group:data-[spacing=0]:first:rounded-t-lg group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-r-lg group-data-vertical/toggle-group:data-[spacing=0]:last:rounded-b-lg group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:border-l-0 group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:border-t-0 group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-l group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-t",
        toggleVariants({
          variant: context.variant || variant,
          size: context.size || size,
        }),
        "group-data-[variant=segmented]/toggle-group:h-7.5 group-data-[variant=segmented]/toggle-group:rounded-sm group-data-[variant=segmented]/toggle-group:border group-data-[variant=segmented]/toggle-group:border-transparent group-data-[variant=segmented]/toggle-group:px-2.5 group-data-[variant=segmented]/toggle-group:text-muted-foreground group-data-[variant=segmented]/toggle-group:hover:bg-transparent group-data-[variant=segmented]/toggle-group:hover:text-foreground group-data-[variant=segmented]/toggle-group:data-pressed:border-border group-data-[variant=segmented]/toggle-group:data-pressed:bg-background group-data-[variant=segmented]/toggle-group:data-pressed:text-foreground group-data-[variant=segmented]/toggle-group:data-pressed:shadow-xs",
        className,
      )}
      {...props}
    >
      {children}
    </TogglePrimitive>
  );
}

const SEG = "group-data-[variant=segmented]/toggle-group";
/** Cor de uma opção com sentido próprio (aberta em verde, fechada em vermelho, como as pílulas). */
const TONES = {
  green: `text-success-ink ${SEG}:text-success-ink ${SEG}:data-pressed:border-success-solid ${SEG}:data-pressed:bg-success-solid ${SEG}:data-pressed:text-white`,
  red: `text-danger-ink ${SEG}:text-danger-ink ${SEG}:data-pressed:border-danger-solid ${SEG}:data-pressed:bg-danger-solid ${SEG}:data-pressed:text-white`,
};

/**
 * O segmentado de escolha única (mesmo nome e forma do `Segmentado` do app): o `ToggleGroup` segmentado com uma
 * opção sempre escolhida. Uma opção com `tone` leva a cor dela.
 */
function Segmented<T extends string>({
  options,
  current,
  change,
  label,
}: {
  options: { id: T; label: string; tone?: keyof typeof TONES }[];
  current: T;
  change: (id: T) => void;
  label: string;
}) {
  return (
    <ToggleGroup
      variant="segmented"
      aria-label={label}
      className="max-w-full flex-wrap"
      value={current ? [current] : []}
      // Clicar na escolhida não a desmarca: só uma nova escolha muda o valor.
      onValueChange={(v) => v[0] && change(v[0] as T)}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.id} value={o.id} className={o.tone ? TONES[o.tone] : undefined}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export { Segmented, ToggleGroup, ToggleGroupItem };
