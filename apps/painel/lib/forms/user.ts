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
export { OCCUPATIONS, ROLES };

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

/** Resumo legível: "Enfermeiro(a) · UBS Centro; Gerente da UBS · UBS Centro". */
export type AccessPill = { key: string; label: string; unit: string | null; kind: "occupation" | "role" };

/**
 * O acesso de uma pessoa em pílulas: cada ocupação (azul) e cada função (verde). A unidade só aparece quando o
 * município tem mais de uma (com uma só, ela não diz nada).
 */
export function accessPills(a: Assignments, unitName: (id: string | null) => string, manyUnits: boolean): AccessPill[] {
  const unit = (id: string | null) => (manyUnits && id ? unitName(id) : null);
  return [
    ...a.unitLinks.map((v, i) => ({
      key: `o${i}`,
      label: OCCUPATIONS[v.occupation].label,
      unit: unit(v.unitId),
      kind: "occupation" as const,
    })),
    ...a.roles.map((f, i) => ({
      key: `r${i}`,
      label: ROLES[f.role].label,
      unit: unit(f.unitId),
      kind: "role" as const,
    })),
  ];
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
