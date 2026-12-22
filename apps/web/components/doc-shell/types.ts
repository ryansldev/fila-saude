import type { ReactNode } from "react";

/** Um link do menu lateral. */
export type NavItem = { title: ReactNode; href: string; icon?: ReactNode };
/** Um grupo do menu lateral, com o título acima dos links. */
export type NavGroup = { title?: ReactNode; items: NavItem[] };
/**
 * Uma aba do topo. Fica ativa quando o endereço é um dos `paths` (ou começa por um dos `prefixes`). Com `groups`,
 * o menu lateral mostra só os grupos dela.
 */
export type NavTab = { title: ReactNode; href: string; paths?: string[]; prefixes?: string[]; groups?: NavGroup[] };
/** Um passo da trilha acima do título. */
export type Crumb = { title: ReactNode; href?: string };
/** A página anterior ou a próxima, no fim. */
export type PagerLink = { title: ReactNode; href: string };

export function activeTab(tabs: NavTab[], pathname: string) {
  return (
    tabs.find((t) => t.paths?.includes(pathname)) ??
    tabs.find((t) => t.prefixes?.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
  );
}
