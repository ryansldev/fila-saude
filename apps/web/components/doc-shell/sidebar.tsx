"use client";

import { NavGroup, NavItem, NavMenu } from "@fila-saude/ui/components/shell";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeTab, type NavGroup as Group, type NavTab } from "./types";

/** O menu lateral: os grupos da aba atual (ou todos), com a página atual marcada. */
export function Sidebar({ groups, tabs, onNavigate }: { groups?: Group[]; tabs: NavTab[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const shown = activeTab(tabs, pathname)?.groups ?? groups ?? [];
  return (
    <NavMenu aria-label="Páginas" className="gap-7">
      {shown.map((g, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: os grupos não mudam de ordem.
        <NavGroup key={i} title={g.title}>
          {g.items.map((item) => (
            <NavItem
              key={item.href}
              render={<Link href={item.href} onClick={onNavigate} />}
              current={pathname === item.href}
            >
              {item.icon}
              <span className="min-w-0 flex-1">{item.title}</span>
            </NavItem>
          ))}
        </NavGroup>
      ))}
    </NavMenu>
  );
}
