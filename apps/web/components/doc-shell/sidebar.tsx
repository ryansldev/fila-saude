"use client";

import { cn } from "@fila-saude/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeTab, type NavGroup, type NavTab } from "./types";

/** O menu lateral: os grupos da aba atual (ou todos), com a página atual marcada. */
export function Sidebar({
  groups,
  tabs,
  onNavigate,
}: {
  groups?: NavGroup[];
  tabs: NavTab[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const shown = activeTab(tabs, pathname)?.groups ?? groups ?? [];
  return (
    <nav aria-label="Páginas" className="flex flex-col gap-7">
      {shown.map((g, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: os grupos não mudam de ordem.
        <div key={i} className="flex flex-col gap-0.5">
          {g.title ? <div className="mb-2 px-2.5 text-sm font-semibold text-foreground">{g.title}</div> : null}
          {g.items.map((item) => {
            const current = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-base text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-foreground [&_svg]:size-4 [&_svg]:shrink-0",
                  current && "bg-neutral-100 font-medium text-foreground",
                )}
              >
                {item.icon}
                <span className="min-w-0 flex-1">{item.title}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
