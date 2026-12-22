// Quem é quem na equipe (RN-PERF-04, RN-PERF-06): a pessoa tem papéis, por unidade; o papel tem permissões. A
// profissão (alinhada ao CBO do vínculo no CNES) é um dado da pessoa: decide as filas que ela chama e os atos que a
// lei reserva a ela.

import type { GrantablePermission, MunicipalPermission, OccupationPermission, Permission } from "./permissions.ts";

export type Occupation =
  | "physician"
  | "nurse"
  | "nursing_technician"
  | "dentist"
  | "oral_health_assistant"
  | "community_health_agent"
  | "pharmacist"
  | "psychologist"
  | "physiotherapist"
  | "nutritionist"
  | "social_worker";

/** `calls`: pode ser escolhida em "quem atende nesta fila". `permissions`: o que é só dela, com `call_patients`. */
export const OCCUPATIONS: Readonly<
  Record<Occupation, { label: string; calls: boolean; permissions: readonly OccupationPermission[] }>
> = Object.freeze({
  physician: { label: "Médico(a)", calls: true, permissions: ["refer_outside"] },
  nurse: { label: "Enfermeiro(a)", calls: true, permissions: ["classify_risk", "nursing_answers"] },
  nursing_technician: {
    label: "Técnico(a) ou auxiliar de enfermagem",
    calls: true,
    permissions: ["nursing_answers"],
  },
  dentist: { label: "Cirurgião(ã)-dentista", calls: true, permissions: [] },
  oral_health_assistant: { label: "Técnico(a) ou auxiliar em saúde bucal", calls: false, permissions: [] },
  community_health_agent: { label: "Agente comunitário de saúde", calls: false, permissions: [] },
  pharmacist: { label: "Farmacêutico(a)", calls: true, permissions: [] },
  psychologist: { label: "Psicólogo(a)", calls: true, permissions: [] },
  physiotherapist: { label: "Fisioterapeuta", calls: true, permissions: [] },
  nutritionist: { label: "Nutricionista", calls: true, permissions: [] },
  social_worker: { label: "Assistente social", calls: true, permissions: [] },
});

export type StaffRole = { id: string; name: string; permissions: GrantablePermission[] };
/** Um papel da pessoa e onde ele vale; `unitId: null` é o município todo (só os papéis fixos). */
export type RoleGrant = { roleId: string; unitId: string | null };
export type Assignments = { occupation: Occupation | null; roles: RoleGrant[] };
export type ScopedPermission = { permission: Permission; unitId: string | null };

export type ReadyRole = "sms_management" | "sms_regulation" | "unit_manager" | "reception" | "scheduler" | "care";

/** Os papéis com que todo município começa. Os ids são os mesmos em todos (a migração 0012 os grava). */
export const READY_ROLES: Readonly<Record<ReadyRole, StaffRole>> = Object.freeze({
  sms_management: { id: "00000000-0000-4000-8000-000000000001", name: "Administrador(a) municipal", permissions: [] },
  sms_regulation: { id: "00000000-0000-4000-8000-000000000002", name: "Regulação municipal", permissions: [] },
  unit_manager: {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Gerente da unidade",
    permissions: ["manage_sessions", "configure_unit", "view_metrics", "manage_team"],
  },
  reception: { id: "00000000-0000-4000-8000-000000000004", name: "Recepção", permissions: ["receive_patients"] },
  scheduler: { id: "00000000-0000-4000-8000-000000000005", name: "Agendamento", permissions: ["schedule_waitlist"] },
  care: { id: "00000000-0000-4000-8000-000000000006", name: "Atendimento", permissions: ["call_patients"] },
});
export const READY_ROLE_LIST: readonly StaffRole[] = Object.values(READY_ROLES);

// Os papéis do município: a permissão está aqui, e não no banco, para nenhum ajuste deixar o município sem gestão.
const FIXED: ReadonlyMap<string, MunicipalPermission> = new Map([
  [READY_ROLES.sms_management.id, "manage_municipality"],
  [READY_ROLES.sms_regulation.id, "regulate"],
]);

/** Papel do município: vale em todas as unidades e ninguém o ajusta nem exclui. */
export const isFixedRole = (id: string): boolean => FIXED.has(id);

const permissionsOf = (roleId: string, roles: readonly StaffRole[]): Permission[] => {
  const fixed = FIXED.get(roleId);
  return fixed ? [fixed] : (roles.find((r) => r.id === roleId)?.permissions ?? []);
};

/** O acesso de uma pessoa: a soma dos papéis em cada unidade e, onde ela chama pacientes, o que é da profissão. */
export function accessOf(a: Assignments, roles: readonly StaffRole[]): ScopedPermission[] {
  const access = a.roles.flatMap(({ roleId, unitId }) =>
    permissionsOf(roleId, roles).map((permission) => ({ permission, unitId })),
  );
  const own = a.occupation ? OCCUPATIONS[a.occupation].permissions : [];
  const fromOccupation = access
    .filter((p) => p.permission === "call_patients")
    .flatMap(({ unitId }) => own.map((permission) => ({ permission, unitId })));
  const seen = new Set<string>();
  return [...access, ...fromOccupation].filter((p) => {
    const key = `${p.permission} ${p.unitId}`;
    return !seen.has(key) && seen.add(key);
  });
}

/** Erros de forma: ao menos um papel, que exista; o do município sem unidade, os outros com unidade. */
export function staffProblems(a: Assignments, roles: readonly StaffRole[]): Record<string, string> {
  if (a.roles.length === 0) return { _: "Marque ao menos uma função." };
  const errors: Record<string, string> = {};
  a.roles.forEach((g, i) => {
    if (!isFixedRole(g.roleId) && !roles.some((r) => r.id === g.roleId))
      errors[`roles.${i}.roleId`] = "Esta função não existe mais.";
    else if (isFixedRole(g.roleId) && g.unitId !== null)
      errors[`roles.${i}.unitId`] = "Função do município, sem unidade.";
    else if (!isFixedRole(g.roleId) && g.unitId === null) errors[`roles.${i}.unitId`] = "Escolha a unidade.";
  });
  return errors;
}

/** RN-PERF-04: as unidades em que o ator mexe no acesso desta pessoa: as que ele cuida, se ela não cuida também. */
export function manageableUnits(
  actor: readonly ScopedPermission[],
  target: Assignments,
  roles: readonly StaffRole[],
): "all" | string[] {
  if (actor.some((p) => p.permission === "manage_municipality")) return "all";
  const peers = accessOf(target, roles).filter((p) => p.permission === "manage_team");
  return actor
    .filter((p) => p.permission === "manage_team" && !peers.some((x) => x.unitId === p.unitId))
    .flatMap((p) => p.unitId ?? []);
}

/** RN-PERF-04: o papel que quem cuida da equipe pode dar: qualquer um de unidade que não cuide da equipe. */
export const isGrantableRole = (role: StaffRole): boolean =>
  !isFixedRole(role.id) && !role.permissions.includes("manage_team");

/** O ator pode cadastrar (ou excluir) a pessoa inteira: todos os papéis dela ficam nas unidades que ele cuida. */
export function canRegister(
  actor: readonly ScopedPermission[],
  target: Assignments,
  roles: readonly StaffRole[],
): boolean {
  const units = manageableUnits(actor, target, roles);
  if (units === "all") return true;
  return target.roles.length > 0 && target.roles.every((g) => g.unitId !== null && units.includes(g.unitId));
}

/**
 * O acesso que fica quando o ator salva `fresh` sobre `current`: nas unidades que ele não cuida, o que já estava.
 * `null` se ele tentou mudar algo fora do alcance dele. A profissão vale em todas as unidades, então só muda quem
 * cuida de todas.
 */
export function mergeAssignments(
  actor: readonly ScopedPermission[],
  current: Assignments,
  fresh: Assignments,
  roles: readonly StaffRole[],
): Assignments | null {
  const units = manageableUnits(actor, current, roles);
  if (units === "all") return fresh;
  if (units.length === 0) return null;
  const mine = (g: RoleGrant) => g.unitId !== null && units.includes(g.unitId);
  const kept = current.roles.filter((g) => !mine(g));
  if (kept.length > 0 && fresh.occupation !== current.occupation) return null;
  const outside = fresh.roles.filter((g) => !mine(g));
  if (!outside.every((g) => kept.some((k) => k.roleId === g.roleId && k.unitId === g.unitId))) return null;
  const given = fresh.roles.filter(mine);
  if (!given.every((g) => roles.some((r) => r.id === g.roleId && isGrantableRole(r)))) return null;
  return { occupation: fresh.occupation, roles: [...kept, ...given] };
}
