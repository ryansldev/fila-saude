"use client";

import { cn } from "@fila-saude/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GROUPS } from "./nav";

/** O menu lateral: os grupos com as páginas, a atual marcada. */
export function Sidebar() {
  const pathname = usePathname();
  return (
    <nav aria-label="Páginas" className="flex flex-col gap-7">
      {GROUPS.map((g) => (
        <div key={g.id} className="flex flex-col gap-0.5">
          <div className="mb-2 px-2.5 text-sm font-semibold text-foreground">{g.title}</div>
          {g.pages.map((p) => {
            const href = `/design-system/${p.slug}`;
            const current = pathname === href;
            return (
              <Link
                key={p.slug}
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-base text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-foreground",
                  current && "bg-neutral-100 font-medium text-foreground",
                )}
              >
                <p.icon className="size-4 shrink-0" aria-hidden />
                {p.title}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
