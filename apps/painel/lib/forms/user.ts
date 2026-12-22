import {
  type Assignments,
  canRegister,
  OCCUPATIONS,
  type Occupation,
  ROLES,
  type Role,
  staffProblems,
} from "@fila-saude/domain";

export type { Assignments, Occupation, Role };
export { canRegister, OCCUPATIONS, ROLES };

const ALL_ROLES = Object.keys(ROLES) as Role[];
export const ALL_OCCUPATIONS = Object.keys(OCCUPATIONS) as Occupation[];

const isSms = (a: Assignments) => a.roles.some((f) => f.role === "sms_management");
const manages = (a: Assignments) => new Set(a.roles.filter((f) => f.role === "unit_manager").map((f) => f.unitId));

/** RN-PERF-04: SMS concede qualquer função; o gerente, só "agendar"; os outros, nada. */
export function grantableRoles(actor: Assignments): Role[] {
  if (isSms(actor)) return ALL_ROLES;
  return manages(actor).size > 0 ? ["scheduler"] : [];
}

/** SMS atribui em qualquer unidade; o gerente, só nas que ele gerencia. */
export function assignableUnits<U extends { id: string }>(actor: Assignments, units: U[]): U[] {
  if (isSms(actor)) return units;
  const mine = manages(actor);
  return units.filter((u) => mine.has(u.id));
}

/** Problemas de forma (escopo) e de permissão, antes de enviar. */
export function registrationProblems(actor: Assignments, target: Assignments): Record<string, string> {
  const shape = staffProblems(target);
  if (Object.keys(shape).length > 0) return shape;
  if (!canRegister(actor, target)) return { _: "Você só cadastra a equipe da sua unidade, sem função de gestão." };
  return {};
}

/** Uma função da pessoa e onde ela vale; `units: null` é o município todo. */
export type AccessLine = { key: Occupation | Role; label: string; management: boolean; units: string[] | null };

/** O acesso de uma pessoa, uma linha por função: a mesma função em duas unidades é uma linha só. */
export function accessLines(a: Assignments, unitName: (id: string) => string): AccessLine[] {
  const lines = new Map<string, AccessLine>();
  const add = (key: Occupation | Role, label: string, management: boolean, unitId: string | null) => {
    const line = lines.get(key) ?? { key, label, management, units: unitId ? [] : null };
    if (unitId) line.units?.push(unitName(unitId));
    lines.set(key, line);
  };
  for (const r of a.roles.filter((r) => ROLES[r.role].management)) add(r.role, ROLES[r.role].label, true, r.unitId);
  for (const l of a.unitLinks) add(l.occupation, OCCUPATIONS[l.occupation].label, false, l.unitId);
  for (const r of a.roles.filter((r) => !ROLES[r.role].management)) add(r.role, ROLES[r.role].label, false, r.unitId);
  return [...lines.values()];
}

/** As unidades numa linha só: até duas pelo nome; com mais, a primeira e quantas faltam. */
export function unitsText(units: string[] | null): string {
  if (!units) return "Todo o município";
  const [first, second, ...rest] = units;
  if (!second) return first ?? "";
  return rest.length === 0 ? `${first} e ${second}` : `${first} e mais ${units.length - 1}`;
}

export type StaffFilter = { term: string; unit: string; access: string };

/** A lista da equipe em ordem alfabética, com a busca e os filtros (vazio = todos). */
export function filterStaff<T extends Assignments & { name: string; login: string }>(users: T[], f: StaffFilter): T[] {
  return searchStaff(users, f.term)
    .filter((u) => !f.unit || [...u.unitLinks, ...u.roles].some((x) => x.unitId === f.unit))
    .filter((u) => !f.access || accessLines(u, String).some((l) => l.key === f.access))
    .toSorted((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** As funções que alguém da equipe tem, para o filtro. */
export function accessOptions(users: Assignments[]): { value: string; label: string }[] {
  const all = new Map(users.flatMap((u) => accessLines(u, String).map((l) => [l.key as string, l.label] as const)));
  return [...all]
    .map(([value, label]) => ({ value, label }))
    .toSorted((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

export const STAFF_PAGE = 20;

/** Um pedaço da lista; a página volta para a última que existe quando a lista encolhe. */
export function staffPage<T>(list: T[], page: number) {
  const last = Math.max(0, Math.ceil(list.length / STAFF_PAGE) - 1);
  const current = Math.min(page, last);
  const from = current * STAFF_PAGE;
  const rows = list.slice(from, from + STAFF_PAGE);
  return { rows, current, last, text: `Mostrando ${from + 1} a ${from + rows.length} de ${list.length}` };
}

const plain = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** A busca da equipe, na hora: pelo nome (sem acento nem maiúscula) ou pelo login. */
export function searchStaff<T extends { name: string; login: string }>(users: T[], term: string): T[] {
  const t = plain(term);
  if (!t) return users;
  return users.filter((u) => plain(u.name).includes(t) || u.login.includes(t));
}

/** As iniciais do avatar: a primeira letra das duas primeiras palavras do nome. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
