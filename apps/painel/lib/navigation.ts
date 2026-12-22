import { type Action, can, type ScopedPermission } from "@fila-saude/domain";
import {
  Building2Icon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  ChartColumnIcon,
  ChartLineIcon,
  ClockIcon,
  DoorOpenIcon,
  type LucideIcon,
  MegaphoneIcon,
  QrCodeIcon,
  StethoscopeIcon,
  TvIcon,
  UsersIcon,
  UsersRoundIcon,
} from "lucide-react";

/** Seções da barra lateral: a gestão (AD-095), o dia a dia na unidade e a configuração. */
export type MenuGroup = "manager" | "care" | "configuration";
export type MenuItem = { label: string; href: string; group: MenuGroup };

/** Item aparece para quem pode alguma das ações. */
export type Candidate = MenuItem & { actions: Action[] };

const UNITS: Action = "create_units_and_rules";
const STAFF: Action = "register_staff";
const CONFIGURE: Action = "configure_queues_sessions_rooms_tv";
const SESSION: Action = "open_cancel_close_session";
const ATTENDANCE: Action = "verify_and_mark_attendance";
const OPERATE: Action = "operate_calls";
const SCHEDULE: Action = "allocate_confirm_refuse_for_patient";
const METRICS: Action = "view_unit_metrics";

// O primeiro item que a pessoa pode é onde o login cai: os Indicadores abrem o painel da gestão (AD-095).
export const MENU_ITEMS: Candidate[] = [
  { label: "Indicadores", href: "/indicadores", group: "manager", actions: [METRICS] },
  { label: "Unidades", href: "/unidades", group: "configuration", actions: [UNITS] },
  { label: "Equipe", href: "/equipe", group: "configuration", actions: [STAFF] },
  { label: "Filas", href: "/filas", group: "configuration", actions: [CONFIGURE] },
  { label: "Salas", href: "/salas", group: "configuration", actions: [CONFIGURE] },
  { label: "Sessões", href: "/sessoes", group: "configuration", actions: [CONFIGURE] },
  { label: "TVs", href: "/tvs", group: "configuration", actions: [CONFIGURE] },
  { label: "Atendimentos do dia", href: "/atendimentos", group: "care", actions: [SESSION, ATTENDANCE, OPERATE] },
  { label: "QR de entrada", href: "/qr", group: "care", actions: [ATTENDANCE, SESSION] },
  { label: "Estação", href: "/estacao", group: "care", actions: [OPERATE] },
  { label: "Agendamento", href: "/agendamento", group: "care", actions: [SCHEDULE] },
];

/** O ícone de cada item do menu (e do "Em breve"); todo item tem um. */
export const MENU_ICONS: Record<string, LucideIcon> = {
  "/resumo": ChartColumnIcon,
  "/indicadores": ChartLineIcon,
  "/atendimentos": UsersRoundIcon,
  "/estacao": MegaphoneIcon,
  "/agendamento": CalendarCheckIcon,
  "/qr": QrCodeIcon,
  "/unidades": Building2Icon,
  "/equipe": UsersIcon,
  "/filas": StethoscopeIcon,
  "/salas": DoorOpenIcon,
  "/sessoes": CalendarDaysIcon,
  "/tvs": TvIcon,
  "/em-breve": ClockIcon,
};

const COMING_SOON: MenuItem = { label: "Em breve", href: "/em-breve", group: "care" };

/**
 * Menu do painel (PD-09, `specs/permissoes`): cada item só aparece se `pode` permitir a ação dele.
 * As permissões se somam; quem tem alguma mas nenhum item ganha um único "Em breve" até as próximas fatias.
 */
export function panelMenu(access: ScopedPermission[]): MenuItem[] {
  const list = access.map((p) => p.permission);
  const menu: MenuItem[] = MENU_ITEMS.filter((c) => c.actions.some((a) => can(list, a))).map(
    ({ label, href, group }) => ({ label, href, group }),
  );
  if (menu.length === 0 && list.length > 0) menu.push(COMING_SOON);
  return menu;
}

/**
 * RN-PERF-01 no front: a página de um item do menu (e os subcaminhos dela) só abre para quem pode a ação
 * do item. "Em breve" é de quem está logado; caminho fora do menu segue (o 404 do Next responde).
 * A API confere de novo: isto só evita mostrar a tela.
 */
export function canAccess(path: string, access: ScopedPermission[]): boolean {
  const item = MENU_ITEMS.find((c) => path === c.href || path.startsWith(`${c.href}/`));
  if (!item) return true;
  const list = access.map((p) => p.permission);
  return item.actions.some((a) => can(list, a));
}

/** O menu começa recolhido? No celular, sempre: aberto, ele cobre a tela. Nas outras, como a pessoa deixou. */
export const menuStartsCollapsed = (width: number, stored: string | null): boolean => isNarrow(width) || stored === "1";
export const isNarrow = (width: number): boolean => width < 768;

/** As permissões que valem na unidade escolhida: as dela e as do município (unidade nula); sem unidade, todas. */
export function accessInUnit(access: ScopedPermission[], unitId: string | null): ScopedPermission[] {
  if (unitId === null) return access;
  return access.filter((p) => p.unitId === null || p.unitId === unitId);
}

/**
 * A página não vale na unidade escolhida, mas vale em outra unidade da pessoa (por exemplo, o destino
 * depois do login): a unidade para onde trocar, em vez de mostrar "Sem acesso". `null` = não troca.
 */
export function unitForPath(
  path: string,
  access: ScopedPermission[],
  unitIds: string[],
  current: string | null,
): string | null {
  if (canAccess(path, accessInUnit(access, current))) return null;
  return unitIds.find((id) => id !== current && canAccess(path, accessInUnit(access, id))) ?? null;
}
