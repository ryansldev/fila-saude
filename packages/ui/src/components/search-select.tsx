"use client";

import { Combobox as Base } from "@base-ui/react/combobox";
import { cn } from "@fila-saude/ui/lib/utils";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import { Fragment, type ReactNode, useId } from "react";

/**
 * O select com busca (o destino na Estação, design-system/estacao-encaminhar.md): um campo só, com a escolhida
 * (ícone, nome e uma linha embaixo). Tocar abre a lista com a busca no topo: digitar filtra, setas andam, Enter escolhe,
 * Esc fecha. `separatorBefore` põe uma linha antes de um item (ex.: "não encaminhar", no fim); `groupBefore`, o rótulo
 * do grupo que começa num item (ex.: "fora da unidade"). `tone: "outside"` pinta o ícone de laranja.
 */
function SearchSelect<T extends string>({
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
          "group flex w-full max-w-[480px] cursor-pointer items-center gap-3 rounded-md border border-input bg-card py-2 pr-3 pl-2 text-left shadow-xs transition-colors outline-none",
          "hover:bg-neutral-50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40",
          "data-[popup-open]:border-ring data-[popup-open]:ring-3 data-[popup-open]:ring-ring/40",
        )}
      >
        <Tile tone={chosen.tone}>{chosen.icon}</Tile>
        <span className="flex min-w-0 flex-1 flex-col">
          <span id={current} className="flex flex-wrap items-center gap-2 text-base font-semibold text-foreground">
            {chosen.title}
          </span>
          <small className="text-sm text-muted-foreground">{chosen.sub}</small>
        </span>
        <ChevronDownIcon
          className="size-4 shrink-0 text-neutral-500 transition-transform group-data-[popup-open]:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner sideOffset={8} className="z-50 outline-none">
          <Base.Popup className="ds-pop w-[var(--anchor-width)] overflow-hidden rounded-lg border border-border bg-popover shadow-md outline-none">
            <div className="relative border-b border-border">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500"
                aria-hidden
              />
              <Base.Input
                aria-label={searchLabel}
                placeholder={searchPlaceholder}
                className="h-10 w-full bg-transparent pr-3 pl-9 text-base text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
            <Base.Empty className="px-3 py-3 text-sm text-muted-foreground empty:hidden">{empty}</Base.Empty>
            <Base.List className="max-h-[min(300px,var(--available-height))] overflow-auto p-1 empty:hidden">
              {(item: T) => {
                const r = render(item);
                const group = groupBefore?.(item);
                return (
                  <Fragment key={item}>
                    {item === separatorBefore ? <Base.Separator className="mx-1 my-1.5 h-px bg-border" /> : null}
                    {group ? (
                      <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground" aria-hidden>
                        {group}
                      </div>
                    ) : null}
                    <Base.Item
                      value={item}
                      className="flex cursor-pointer items-center gap-2.5 rounded-md p-2 outline-none data-[highlighted]:bg-muted data-[selected]:bg-brand-50"
                    >
                      <Tile small tone={r.tone}>
                        {r.icon}
                      </Tile>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex flex-wrap items-center gap-1.5 text-base font-medium text-foreground">
                          {r.title}
                        </span>
                        <small className="text-sm text-muted-foreground">{r.sub}</small>
                      </span>
                      <Base.ItemIndicator className="text-brand-700">
                        <CheckIcon className="size-4" aria-hidden />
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
          ? "bg-neutral-100 text-neutral-600"
          : tone === "outside"
            ? "bg-warning-bg text-warning-ink"
            : "bg-brand-50 text-brand-700",
        small ? "size-8 rounded-md [&_svg]:size-4" : "size-9 rounded-md [&_svg]:size-4.5",
      )}
      aria-hidden
    >
      {children}
    </span>
  );
}

export { SearchSelect };
