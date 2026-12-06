"use client";

import { ChevronDownIcon, DoorOpenIcon, LockIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-action)]";

export function QueuePill({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12.5px] font-extrabold whitespace-nowrap",
        muted ? "border-amber-200 bg-amber-50 text-amber-900" : "border-[#cfe3f7] bg-primary-50 text-primary",
      )}
    >
      {children}
    </span>
  );
}

/** A sala em que a pessoa está, no topo da Estação: uma linha com a porta e o nome; toca para trocar de sala. */
export function RoomTop({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Sala: ${name}. Trocar de sala`}
      onClick={onOpen}
      className={cn(
        "flex max-w-72 items-center gap-2 rounded-xl border-2 border-b-[3px] border-[var(--ds-line)] bg-white px-2 py-1.5 transition-colors hover:border-slate-300",
        FOCUS,
      )}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary">
        <DoorOpenIcon className="size-4" aria-hidden />
      </span>
      <span className="truncate text-sm font-extrabold text-slate-900">{name}</span>
      <ChevronDownIcon className="size-4 shrink-0 text-slate-500" aria-hidden />
    </button>
  );
}

/**
 * Um cartão da lista "em qual sala você está?" (estacao-sala.md): o nome, a pílula da fila e o horário. A sala de outra
 * pessoa (`lock`) fica apagada com o cadeado e o motivo; parada há 30 min, com "assumir mesmo assim".
 */
export function RoomChoice({
  name,
  queue,
  when,
  sub,
  current,
  lock,
  disabled,
  onChoose,
  onTakeOver,
}: {
  name: string;
  queue: string;
  when: string;
  sub: string | null;
  current: boolean;
  lock: { pill: string; text: string; takeOver: boolean } | null;
  disabled: boolean;
  onChoose: () => void;
  onTakeOver: () => void;
}) {
  const body = (
    <>
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          lock
            ? "bg-[#eef2f4] text-[#8a9496]"
            : current
              ? "bg-[var(--ds-action)] text-white"
              : "bg-primary-50 text-primary",
        )}
      >
        {lock ? <LockIcon className="size-5" aria-hidden /> : <DoorOpenIcon className="size-5" aria-hidden />}
      </span>
      <span className="flex min-w-0 flex-col gap-2">
        <span className="text-base font-black text-slate-900">{name}</span>
        <span className="flex flex-wrap gap-1.5">
          {queue ? <QueuePill>{queue}</QueuePill> : null}
          {lock ? <QueuePill muted>{lock.pill}</QueuePill> : null}
        </span>
        {when ? <span className="text-[13px] font-bold text-slate-500">{when}</span> : null}
        {sub ? <span className="text-[13px] font-bold text-slate-500">{sub}</span> : null}
        {lock ? <span className="text-[13px] font-bold text-slate-600">{lock.text}</span> : null}
      </span>
    </>
  );
  const card = "flex w-full items-start gap-3.5 rounded-2xl border-2 p-4 text-left";
  if (lock)
    return (
      <div className="flex flex-col gap-2">
        <div className={cn(card, "border-b-2 border-[var(--ds-line)] bg-slate-50")} aria-disabled>
          {body}
        </div>
        {lock.takeOver ? (
          <Button variant="secondary" size="compact" disabled={disabled} onClick={onTakeOver} className="self-start">
            Assumir mesmo assim
          </Button>
        ) : null}
      </div>
    );
  return (
    <button
      type="button"
      aria-current={current || undefined}
      disabled={disabled}
      onClick={onChoose}
      className={cn(
        card,
        "border-b-4 transition-colors disabled:cursor-wait",
        FOCUS,
        current ? "border-[var(--ds-action)] bg-primary-50" : "border-[var(--ds-line)] bg-white hover:border-slate-300",
      )}
    >
      {body}
    </button>
  );
}
