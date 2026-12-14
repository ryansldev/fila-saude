"use client";

import { CircleIcon, LogOutIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { DialogsProvider } from "@/components/dialogs";
import { Logo } from "@/components/logo";
import { ProtectedContent } from "@/components/protected-content";
import { MenuCounter } from "@/components/scheduling/menu-counter";
import { SignalBand } from "@/components/signal-band";
import { Button } from "@/components/ui/button";
import { ToastProvider } from "@/components/ui/toast";
import { UnitInMenu } from "@/components/ui/unit-in-menu";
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

  if (me.state === "error") return <p className="p-8 text-gray-700">Não foi possível carregar. Tente de novo.</p>;
  if (me.state !== "authenticated") return <p className="p-8 text-gray-500">Carregando...</p>;

  const profiles = profilesInUnit(me.me.profiles, unitId);
  const menu = panelMenu(profiles, me.me.features);
  const groups = GROUPS.map((g) => ({ ...g, items: menu.filter((i) => i.group === g.id) })).filter(
    (g) => g.items.length > 0,
  );
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  const initials = me.me.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex min-h-screen flex-1 bg-slate-100/70">
      <nav
        aria-label="Menu do painel"
        className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white"
      >
        <div className="flex items-center gap-2.5 px-5 pt-6 pb-5">
          <Logo className="size-9 text-primary" />
          <span className="text-lg font-extrabold tracking-tight text-slate-900">fila saúde</span>
        </div>
        <UnitInMenu />
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-3">
          {groups.map((g) => (
            <div key={g.id} className="flex flex-col gap-1">
              <p className="px-3 pb-1 text-xs font-semibold text-slate-400">{g.title}</p>
              {g.items.map((item) => {
                const Icon = MENU_ICONS[item.href] ?? CircleIcon;
                const current = active(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={
                      current
                        ? "flex items-center gap-3 rounded-xl bg-primary px-3 py-2.5 font-bold text-white shadow-[0_3px_0_0_var(--color-primary-700)]"
                        : "flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    }
                  >
                    <Icon className="size-5 shrink-0" strokeWidth={current ? 2.4 : 2} />
                    {item.label}
                    {item.href === "/agendamento" ? <MenuCounter active={current} /> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="m-3 flex items-center gap-3 rounded-2xl border border-slate-200 p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-extrabold text-primary-600">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900">{me.me.name}</p>
            <p className="truncate text-xs text-slate-500">{me.me.login}</p>
          </div>
          <Button
            variant="text"
            size="icon"
            aria-label="Sair"
            title="Sair"
            onClick={async () => setLeaveError(await leave(api, (href) => window.location.replace(href)))}
          >
            <LogOutIcon />
          </Button>
        </div>
        {leaveError ? (
          <p role="alert" className="mx-3 mb-3 text-sm font-bold text-red-700">
            {leaveError}
          </p>
        ) : null}
      </nav>
      <main className="min-w-0 flex-1 px-10 py-8">
        <SignalBand unitId={unitId} profiles={profiles.map((p) => p.profile)} />
        <ToastProvider>
          <DialogsProvider>
            <ProtectedContent path={path} profiles={profiles} features={me.me.features}>
              {children}
            </ProtectedContent>
          </DialogsProvider>
        </ToastProvider>
      </main>
    </div>
  );
}
