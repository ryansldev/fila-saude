import type { ReactNode } from "react";
import { Header } from "./header";
import { Sidebar } from "./sidebar";
import type { NavGroup, NavTab } from "./types";

/**
 * A casca das páginas de documentação do site (as `/docs` e a vitrine `/design-system`): o topo, o menu lateral
 * e a área da página. Uma só, para as duas terem o mesmo layout.
 */
export function DocShell({
  home,
  label,
  search,
  actions,
  tabs,
  groups,
  children,
}: {
  home: string;
  label: ReactNode;
  search: ReactNode;
  actions?: ReactNode;
  tabs: NavTab[];
  groups?: NavGroup[];
  children: ReactNode;
}) {
  return (
    <>
      <Header home={home} label={label} search={search} actions={actions} tabs={tabs} groups={groups} />
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="sticky top-[6.25rem] hidden h-[calc(100vh-6.25rem)] overflow-y-auto py-8 lg:block">
          <Sidebar groups={groups} tabs={tabs} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}
