"use client";

import { BrandMark, Logo } from "@fila-saude/ui/components/brand";
import { Button } from "@fila-saude/ui/components/button";
import { PageSearch } from "@fila-saude/ui/components/page-search";
import {
  NavGroup,
  NavItem,
  NavMenu,
  Shell,
  ShellBar,
  ShellMain,
  ShellSidebar,
  ShellUser,
} from "@fila-saude/ui/components/shell";
import { Toaster } from "@fila-saude/ui/components/sonner";
import { Spinner } from "@fila-saude/ui/components/spinner";
import { CircleIcon, LogOutIcon, PanelLeftIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { DialogsProvider } from "@/components/dialogs";
import { Notice } from "@/components/form";
import { ProtectedContent } from "@/components/protected-content";
import { MenuCounter } from "@/components/scheduling/menu-counter";
import { SignalBand } from "@/components/signal-band";
import { UnitInMenu } from "@/components/unit-in-menu";
import { useApi } from "@/lib/api-context";
import { UnitProvider, usePanelUnit } from "@/lib/current-unit";
import { MENU_ICONS, type MenuGroup, panelMenu, profilesInUnit, unitForPath } from "@/lib/navigation";
import { useUntilNextAction } from "@/lib/next-action";
import { leave, MeProvider, useMe } from "@/lib/session";

const GROUPS: { id: MenuGroup; title: string }[] = [
  { id: "manager", title: "Gestão" },
  { id: "care", title: "Atendimento" },
  { id: "configuration", title: "Configuração" },
];

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <MeProvider>
      <UnitProvider>
        <Frame>{children}</Frame>
      </UnitProvider>
    </MeProvider>
  );
}

/** Menu e conteúdo pela unidade escolhida no topo do menu (o que a pessoa pode fazer nela). */
function Frame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const api = useApi();
  const [leaveError, setLeaveError] = useState<string | null>(null);
  // "Finalize o atendimento antes de sair" some na próxima ação (AD-087), não fica em todas as telas.
  useUntilNextAction(
    leaveError !== null,
    useCallback(() => setLeaveError(null), []),
  );
  const path = usePathname();
  const me = useMe();
  const { current: unitId, all: units, choose } = usePanelUnit();
  const [collapsed, setCollapsed] = useCollapsedMenu();

  useEffect(() => {
    if (me.state === "anonymous") router.replace("/login");
  }, [me.state, router]);

  // A página vale em outra unidade da pessoa (o destino do login, um link): troca para ela.
  const allProfiles = me.state === "authenticated" ? me.me.profiles : null;
  useEffect(() => {
    if (!allProfiles || units.length === 0) return;
    const other = unitForPath(
      path,
      allProfiles,
      units.map((u) => u.id),
      unitId,
    );
    if (other) choose(other);
  }, [path, allProfiles, units, unitId, choose]);

  if (me.state === "error")
    return (
      <div className="p-8">
        <Notice text="Não foi possível carregar. Tente de novo." />
      </div>
    );
  if (me.state !== "authenticated")
    return (
      <div className="flex items-center gap-2 p-8 text-muted-foreground">
        <Spinner /> Carregando…
      </div>
    );

  const profiles = profilesInUnit(me.me.profiles, unitId);
  const menu = panelMenu(profiles);
  const groups = GROUPS.map((g) => ({ ...g, items: menu.filter((i) => i.group === g.id) })).filter(
    (g) => g.items.length > 0,
  );
  const active = (href: string) => path === href || path.startsWith(`${href}/`);

  return (
    <Shell>
      <ShellSidebar collapsed={collapsed}>
        {collapsed ? <Logo className="mx-auto size-7 text-primary" /> : <BrandMark className="px-5" />}
        {collapsed ? null : <UnitInMenu />}
        <NavMenu aria-label="Menu do painel" className={`flex-1 overflow-y-auto ${collapsed ? "px-2" : "px-3"}`}>
          {groups.map((g) => (
            <NavGroup key={g.id} title={g.title}>
              {g.items.map((item) => {
                const Icon = MENU_ICONS[item.href] ?? CircleIcon;
                const current = active(item.href);
                return (
                  <NavItem
                    key={item.href}
                    render={<Link href={item.href} />}
                    current={current}
                    title={collapsed ? item.label : undefined}
                    className={collapsed ? "justify-center" : undefined}
                  >
                    <Icon aria-hidden />
                    <span className={collapsed ? "sr-only" : "contents"}>
                      {item.label}
                      {item.href === "/agendamento" ? <MenuCounter /> : null}
                    </span>
                  </NavItem>
                );
              })}
            </NavGroup>
          ))}
        </NavMenu>
        <ShellUser
          name={me.me.name}
          detail={me.me.login}
          action={
            <Button
              variant="text"
              size="iconCompact"
              icon={LogOutIcon}
              aria-label="Sair"
              title="Sair"
              onClick={async () => setLeaveError(await leave(api, (href) => window.location.replace(href)))}
            />
          }
        />
        {leaveError ? <Notice text={leaveError} className="mx-3" /> : null}
      </ShellSidebar>
      <ShellMain>
        <ShellBar>
          <Button
            variant="text"
            size="iconCompact"
            icon={PanelLeftIcon}
            aria-label={collapsed ? "Abrir o menu" : "Recolher o menu"}
            aria-expanded={!collapsed}
            title={collapsed ? "Abrir o menu" : "Recolher o menu"}
            onClick={() => setCollapsed(!collapsed)}
          />
          <PageSearch
            className="ml-auto"
            items={menu.map((i) => ({
              value: i.href,
              label: i.label,
              group: GROUPS.find((g) => g.id === i.group)?.title,
            }))}
            pick={(href) => router.push(href)}
          />
        </ShellBar>
        <SignalBand unitId={unitId} profiles={profiles.map((p) => p.profile)} />
        <DialogsProvider>
          <ProtectedContent path={path} profiles={profiles}>
            {children}
          </ProtectedContent>
        </DialogsProvider>
        <Toaster />
      </ShellMain>
    </Shell>
  );
}

const COLLAPSED_KEY = "painel:menu-recolhido";

/** Menu recolhido ou aberto, guardado no navegador: volta como a pessoa deixou. */
function useCollapsedMenu(): [boolean, (v: boolean) => void] {
  const [collapsed, set] = useState(false);
  useEffect(() => set(localStorage.getItem(COLLAPSED_KEY) === "1"), []);
  const change = useCallback((v: boolean) => {
    set(v);
    localStorage.setItem(COLLAPSED_KEY, v ? "1" : "0");
  }, []);
  return [collapsed, change];
}
