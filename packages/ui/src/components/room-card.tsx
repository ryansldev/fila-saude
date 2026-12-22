import { Badge } from "@fila-saude/ui/components/badge";
import { cn } from "@fila-saude/ui/lib/utils";
import { DoorOpenIcon, LockIcon } from "lucide-react";
import type * as React from "react";

/**
 * Uma sala na escolha "em qual sala você está?": a porta, o nome, a fila em pílula e as linhas de apoio (horário,
 * sessão). A atual ganha a borda azul; a de outra pessoa (`locked`) fica apagada, com o cadeado e o motivo, e não é
 * um botão. O "assumir mesmo assim" fica com quem usa, logo abaixo do cartão.
 */
function RoomCard({
  name,
  queue,
  lines = [],
  current = false,
  locked,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "name"> & {
  name: React.ReactNode;
  queue?: React.ReactNode;
  lines?: React.ReactNode[];
  current?: boolean;
  locked?: { pill: React.ReactNode; reason: React.ReactNode } | null;
}) {
  const Icon = locked ? LockIcon : DoorOpenIcon;
  const body = (
    <>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-md [&_svg]:size-4.5",
          locked ? "bg-neutral-100 text-neutral-600" : current ? "bg-primary text-white" : "bg-brand-50 text-brand-700",
        )}
      >
        <Icon aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col gap-1.5">
        <span className="text-base font-semibold text-foreground">{name}</span>
        {queue || locked ? (
          <span className="flex flex-wrap gap-1.5">
            {queue ? (
              <Badge variant="info" className="h-auto shrink whitespace-normal">
                {queue}
              </Badge>
            ) : null}
            {locked ? <Badge variant="warning">{locked.pill}</Badge> : null}
          </span>
        ) : null}
        {lines.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas, na ordem dada.
          <span key={i} className="text-sm text-neutral-600">
            {l}
          </span>
        ))}
        {locked ? <span className="text-sm text-neutral-700">{locked.reason}</span> : null}
      </span>
    </>
  );
  const card = "flex w-full items-start gap-3 rounded-lg border p-4 text-left";
  if (locked)
    return (
      <div data-slot="room-card" aria-disabled className={cn(card, "border-border bg-neutral-50", className)}>
        {body}
      </div>
    );
  return (
    <button
      type="button"
      data-slot="room-card"
      aria-current={current || undefined}
      className={cn(
        card,
        "cursor-pointer bg-card shadow-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-wait disabled:opacity-60",
        current ? "border-primary bg-brand-50 ring-1 ring-primary" : "border-border hover:border-neutral-400",
        className,
      )}
      {...props}
    >
      {body}
    </button>
  );
}

export { RoomCard };
