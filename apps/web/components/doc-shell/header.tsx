"use client";

import { Badge } from "@fila-saude/ui/components/badge";
import { BrandMark } from "@fila-saude/ui/components/brand";
import { Button } from "@fila-saude/ui/components/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@fila-saude/ui/components/sheet";
import { cn } from "@fila-saude/ui/lib/utils";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Sidebar } from "./sidebar";
import { activeTab, type NavGroup, type NavTab } from "./types";

/** O topo: a marca com a pílula, a busca no centro, as ações à direita e as abas embaixo. */
export function Header({
  home,
  label,
  search,
  actions,
  tabs,
  groups,
}: {
  home: string;
  label: ReactNode;
  search: ReactNode;
  actions?: ReactNode;
  tabs: NavTab[];
  groups?: NavGroup[];
}) {
  const pathname = usePathname();
  const active = activeTab(tabs, pathname);
  const [menu, setMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4 sm:gap-6 sm:px-6">
        <Sheet open={menu} onOpenChange={setMenu}>
          <SheetTrigger
            render={
              <Button variant="text" size="icon" icon={MenuIcon} aria-label="Abrir o menu" className="lg:hidden" />
            }
          />
          <SheetContent side="left" className="w-72 overflow-y-auto p-5">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="mt-8">
              <Sidebar groups={groups} tabs={tabs} onNavigate={() => setMenu(false)} />
            </div>
          </SheetContent>
        </Sheet>
        <Link href={home} className="flex shrink-0 items-center gap-2.5">
          <BrandMark />
          <Badge variant="outline" className="max-sm:hidden">
            {label}
          </Badge>
        </Link>
        <div className="flex min-w-0 flex-1 justify-center max-md:justify-end">{search}</div>
        {actions ? <div className="flex shrink-0 items-center gap-2 max-md:hidden">{actions}</div> : null}
      </div>
      <nav
        aria-label="Seções"
        className="mx-auto flex h-11 max-w-[1400px] items-center gap-1 overflow-x-auto px-4 sm:px-6"
      >
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active === t ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-md px-3 py-1.5 text-base font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-foreground",
              active === t && "bg-neutral-100 text-foreground",
            )}
          >
            {t.title}
          </Link>
        ))}
      </nav>
    </header>
  );
}
