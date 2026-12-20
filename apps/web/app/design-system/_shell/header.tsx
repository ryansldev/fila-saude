"use client";

import { Badge } from "@fila-saude/ui/components/badge";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@fila-saude/ui/components/combobox";
import { Kbd } from "@fila-saude/ui/components/kbd";
import { cn } from "@fila-saude/ui/lib/utils";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { GROUPS, PAGES } from "./nav";

const TABS = [{ id: "inicio", title: "Visão geral", href: "/design-system" }].concat(
  GROUPS.map((g) => ({ id: g.id, title: g.title, href: `/design-system/${g.pages[0].slug}` })),
);

type Item = { value: string; label: string; group: string };
const ITEMS: Item[] = PAGES.map((p) => ({ value: p.slug, label: p.title, group: p.group.title }));

/** A busca do topo: escolhe uma página pelo nome. `Ctrl K` (ou `⌘ K`) leva o foco para ela. */
function Search() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Combobox<Item>
      items={ITEMS}
      itemToStringLabel={(i) => i.label}
      onValueChange={(i) => i && router.push(`/design-system/${i.value}`)}
      value={null}
    >
      <div className="relative w-full max-w-sm">
        <ComboboxInput
          ref={input}
          placeholder="Buscar no design system"
          aria-label="Buscar no design system"
          showTrigger={false}
          className="w-full bg-neutral-50 shadow-none"
        />
        <Kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2">Ctrl K</Kbd>
      </div>
      <ComboboxContent>
        <ComboboxEmpty>Nada com esse nome.</ComboboxEmpty>
        <ComboboxList>
          {(i: Item) => (
            <ComboboxItem key={i.value} value={i}>
              <span>{i.label}</span>
              <span className="ml-auto text-sm text-muted-foreground">{i.group}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** O topo da vitrine: a marca, a busca e as abas dos grupos. */
export function Header() {
  const pathname = usePathname();
  const active =
    pathname === "/design-system"
      ? "inicio"
      : (PAGES.find((p) => pathname === `/design-system/${p.slug}`)?.group.id ?? "inicio");

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-6">
        <Link href="/design-system" className="flex shrink-0 items-center gap-2.5">
          <span className="font-brand text-xl font-black text-foreground">fila saúde</span>
          <Badge variant="outline">design system</Badge>
        </Link>
        <div className="flex flex-1 justify-center">
          <Search />
        </div>
        <Badge variant="warning" className="shrink-0">
          só em dev
        </Badge>
      </div>
      <nav aria-label="Grupos" className="mx-auto flex h-11 max-w-[1400px] items-center gap-1 px-6">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={active === t.id ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-base font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-foreground",
              active === t.id && "bg-neutral-100 text-foreground",
            )}
          >
            {t.title}
          </Link>
        ))}
      </nav>
    </header>
  );
}
