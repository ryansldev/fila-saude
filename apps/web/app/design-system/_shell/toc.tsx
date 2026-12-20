"use client";

import { cn } from "@fila-saude/ui/lib/utils";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Entry = { id: string; title: string; level: 2 | 3 };

/** "Nesta página": lê os títulos marcados com `data-toc` e acompanha o que está na tela. */
export function Toc() {
  const pathname = usePathname();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: relê os títulos a cada página nova.
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>("[data-toc]")];
    setEntries(els.map((el) => ({ id: el.id, title: el.dataset.toc ?? "", level: el.tagName === "H2" ? 2 : 3 })));
    setActive(els[0]?.id ?? null);
    const observer = new IntersectionObserver(
      (seen) => {
        const top = seen
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-120px 0px -65% 0px" },
    );
    for (const el of els) observer.observe(el);
    return () => observer.disconnect();
  }, [pathname]);

  if (entries.length === 0) return null;
  return (
    <nav aria-label="Nesta página" className="flex flex-col gap-3">
      <div className="text-sm font-semibold text-foreground">Nesta página</div>
      <ul className="flex flex-col border-l border-border">
        {entries.map((e) => (
          <li key={e.id}>
            <a
              href={`#${e.id}`}
              aria-current={active === e.id ? "location" : undefined}
              className={cn(
                "-ml-px block border-l py-1 text-sm text-neutral-600 transition-colors hover:text-foreground",
                e.level === 2 ? "pl-3 font-medium" : "pl-6",
                active === e.id ? "border-foreground text-foreground" : "border-transparent",
              )}
            >
              {e.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
