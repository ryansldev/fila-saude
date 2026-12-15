"use client";

import { Combobox as Base } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import { Fragment, type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Select com busca do design system (design-system/estacao-encaminhar.md, rodada C): um campo só, com a escolhida
 * (ícone, nome e uma linha embaixo). Tocar abre a lista com a busca no topo: digitar filtra, setas andam, Enter escolhe,
 * Esc fecha. `separatorBefore` põe uma linha antes de um item (ex.: "não encaminhar", no fim); `groupBefore`, o rótulo
 * do grupo que começa num item (ex.: "fora da unidade"). `tone: "outside"` pinta o ícone de laranja.
 */
export function Combobox<T extends string>({
  items,
  value,
  onValueChange,
  labelledBy,
  label,
  render,
  match,
  searchLabel,
  searchPlaceholder,
  empty,
  separatorBefore,
  groupBefore,
}: {
  items: T[];
  value: T;
  onValueChange: (v: T) => void;
  /** O id do título do campo: o nome lido é o título e a escolhida. */
  labelledBy: string;
  /** O texto de cada item, usado pela busca e pelos leitores de tela. */
  label: (v: T) => string;
  /** O conteúdo de um item: no campo e na lista. */
  render: (v: T) => { icon: ReactNode; title: ReactNode; sub: string; tone?: Tone };
  match: (label: string, query: string) => boolean;
  searchLabel: string;
  searchPlaceholder: string;
  /** O texto com a busca sem resultado. */
  empty: string;
  separatorBefore?: T;
  groupBefore?: (v: T) => string | undefined;
}) {
  const chosen = render(value);
  const current = useId();
  return (
    <Base.Root
      items={items}
      value={value}
      onValueChange={(v) => {
        if (v !== null) onValueChange(v as T);
      }}
      itemToStringLabel={(v) => label(v as T)}
      filter={(item, query) => match(label(item as T), query)}
    >
      <Base.Trigger
        aria-labelledby={`${labelledBy} ${current}`}
        className={cn(
          "group flex w-full max-w-[480px] items-center gap-3 rounded-2xl border-2 border-b-4 border-[var(--ds-line)] bg-white py-2.5 pr-3.5 pl-2.5 text-left transition-colors",
          "hover:border-slate-300 focus-visible:border-[var(--ds-action)] focus-visible:border-b-[#145a9b] focus-visible:shadow-[0_0_0_3px_#cfe3f7] focus-visible:outline-none",
          "data-[popup-open]:border-[var(--ds-action)] data-[popup-open]:border-b-[#145a9b] data-[popup-open]:shadow-[0_0_0_3px_#cfe3f7]",
        )}
      >
        <Tile tone={chosen.tone}>{chosen.icon}</Tile>
        <span className="flex min-w-0 flex-1 flex-col">
          <span id={current} className="flex flex-wrap items-center gap-2 font-black text-slate-900">
            {chosen.title}
          </span>
          <small className="text-[13px] font-bold text-slate-600">{chosen.sub}</small>
        </span>
        <ChevronDownIcon
          className="size-5 shrink-0 text-slate-500 transition-transform group-data-[popup-open]:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner sideOffset={8} className="z-50 outline-none">
          <Base.Popup className="w-[var(--anchor-width)] overflow-hidden rounded-2xl border-2 border-b-4 border-[var(--ds-line)] bg-white shadow-[0_18px_40px_#0f172a2e] outline-none">
            <div className="relative px-2.5 pt-2.5 pb-1.5">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-6 size-[18px] -translate-y-[35%] text-slate-500"
                aria-hidden
              />
              <Base.Input
                aria-label={searchLabel}
                placeholder={searchPlaceholder}
                className="h-11 w-full rounded-xl border-2 border-transparent bg-slate-50 pr-3 pl-10 text-[15px] font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[var(--ds-action)] focus:bg-white"
              />
            </div>
            <Base.Empty className="px-4 pb-3.5 pt-2 text-sm font-bold text-slate-600 empty:hidden">{empty}</Base.Empty>
            <Base.List className="max-h-[min(300px,var(--available-height))] overflow-auto px-2 pb-2 empty:hidden">
              {(item: T) => {
                const r = render(item);
                const group = groupBefore?.(item);
                return (
                  <Fragment key={item}>
                    {item === separatorBefore ? (
                      <Base.Separator className="mx-1 my-1.5 h-px bg-[var(--ds-line)]" />
                    ) : null}
                    {group ? (
                      <div className="px-2 pt-2.5 pb-1 text-xs font-black text-slate-500" aria-hidden>
                        {group}
                      </div>
                    ) : null}
                    <Base.Item
                      value={item}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl p-2 outline-none data-[highlighted]:bg-[#f1f6fb] data-[selected]:bg-primary-50"
                    >
                      <Tile small tone={r.tone}>
                        {r.icon}
                      </Tile>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex flex-wrap items-center gap-1.5 font-extrabold text-slate-900">
                          {r.title}
                        </span>
                        <small className="text-[12.5px] font-bold text-slate-600">{r.sub}</small>
                      </span>
                      <Base.ItemIndicator className="text-[var(--ds-action)]">
                        <CheckIcon className="size-[18px]" strokeWidth={3} aria-hidden />
                      </Base.ItemIndicator>
                    </Base.Item>
                  </Fragment>
                );
              }}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

type Tone = "muted" | "outside";

function Tile({ small = false, tone, children }: { small?: boolean; tone?: Tone | undefined; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center",
        tone === "muted"
          ? "bg-slate-100 text-slate-600"
          : tone === "outside"
            ? "bg-[#fff7ed] text-[#c2410c]"
            : "bg-primary-50 text-primary",
        small ? "size-[34px] rounded-[10px] [&_svg]:size-[17px]" : "size-10 rounded-xl [&_svg]:size-5",
      )}
      aria-hidden
    >
      {children}
    </span>
  );
}
