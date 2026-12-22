import {
  type Assignments,
  canRegister,
  mergeAssignments,
  READY_ROLES,
  type RoleGrant,
  type StaffRole,
  staffProblems,
  TEAM_CAVEAT,
} from "@fila-saude/domain";
import type { AssignmentsInput, StaffUser, StaffUserInput } from "@fila-saude/schemas/user";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { createStaffUser } from "infra/auth/panel";
import { panelAccount, panelSession, staffUser } from "infra/database/municipal/schema/auth";
import { userRole } from "infra/database/municipal/schema/staff";
import { unit } from "infra/database/municipal/schema/unit";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { assignmentsOf, grantAssignments, replaceAssignments, staffRoles, userAssignments } from "infra/panel/access";
import { type ActionContext, runAction } from "infra/panel/action";
import { STAFF } from "./common";

// Forma (papel que existe, no lugar certo, ao menos um) e unidades existentes no tenant.
async function validateAssignments(db: TenantDatabase, a: Assignments, roles: StaffRole[]): Promise<void> {
  const fields: Record<string, string[]> = Object.fromEntries(
    Object.entries(staffProblems(a, roles)).map(([k, v]) => [k, [v]]),
  );
  const ids = [...new Set(a.roles.flatMap((g) => g.unitId ?? []))];
  if (ids.length > 0) {
    const found = new Set(
      // Unidade removida (arquivada) não recebe ninguém (R1).
      (
        await db
          .select({ id: unit.id })
          .from(unit)
          .where(and(inArray(unit.id, ids), isNull(unit.archivedAt)))
      ).map((u) => u.id),
    );
    a.roles.forEach((g, i) => {
      if (g.unitId && !found.has(g.unitId)) fields[`roles.${i}.unitId`] = ["unidade não encontrada"];
    });
  }
  if (Object.keys(fields).length > 0) throw new ApiError(400, "invalid_input", fields);
}

/** A unidade da ação (guard, auditoria e aviso às telas): uma da pessoa que o ator cuida; senão, a primeira dela. */
function targetUnit(ctx: ActionContext, ...targets: Assignments[]): string | null {
  const units = targets.flatMap((a) => a.roles.flatMap((g) => g.unitId ?? []));
  const cares = (u: string) => ctx.actor.permissions.some((p) => p.permission === "manage_team" && p.unitId === u);
  return units.find(cares) ?? units[0] ?? null;
}

const isManager = (g: RoleGrant) => g.roleId === READY_ROLES.sms_management.id;

/** `lock`: ninguém mais muda o acesso da pessoa até o fim da transação (quem só a referencia, como a auditoria, passa). */
async function userWithAssignments(db: TenantDatabase, id: string, lock = false): Promise<StaffUser> {
  const q = db
    .select()
    .from(staffUser)
    .where(and(eq(staffUser.id, id), isNull(staffUser.removedAt)));
  const [u] = lock ? await q.for("no key update") : await q;
  if (!u) throw new ApiError(404, "not_found");
  return { id: u.id, login: u.username ?? "", name: u.name, ...(await userAssignments(db, id)) };
}

// RN-PERF-04: quem cria quem passa pela matriz (gestão municipal livre; quem cuida da equipe, com a ressalva).
export async function createUser(ctx: ActionContext, data: StaffUserInput): Promise<StaffUser> {
  const target: Assignments = { occupation: data.occupation, roles: data.roles };
  const roles = await staffRoles(ctx.db);
  await validateAssignments(ctx.db, target, roles);
  const register = (now: StaffRole[]) => canRegister(ctx.actor.permissions, target, now);
  return runAction(
    ctx,
    {
      action: STAFF,
      target: { kind: "user", id: (u) => u.id },
      unitId: targetUnit(ctx, target),
      caveats: { [TEAM_CAVEAT]: () => register(roles) },
      data: (u) => ({ occupation: u.occupation, roles: u.roles }),
    },
    async (tx) => {
      // Um papel pode ter mudado depois da conferência: vale o de agora.
      const now = await staffRoles(tx, true);
      await validateAssignments(tx, target, now);
      if (!register(now)) throw new ApiError(403, "no_permission");
      const { id } = await createStaffUser(tx, { login: data.login, name: data.name, password: data.password });
      await grantAssignments(tx, id, target, ctx.actor.userId);
      return userWithAssignments(tx, id);
    },
  );
}

// A gestão municipal vê todos; quem cuida da equipe, quem tem algum papel nas unidades dele; os outros, ninguém.
export async function listUsers(ctx: ActionContext): Promise<StaffUser[]> {
  const everyone = ctx.actor.permissions.some((p) => p.permission === "manage_municipality");
  const cares = new Set(ctx.actor.permissions.filter((p) => p.permission === "manage_team").map((p) => p.unitId));
  if (!everyone && cares.size === 0) throw new ApiError(403, "no_permission");
  const users = await ctx.db
    .select()
    .from(staffUser)
    .where(isNull(staffUser.removedAt))
    .orderBy(asc(staffUser.createdAt));
  const assignments = await assignmentsOf(
    ctx.db,
    users.map((u) => u.id),
  );
  const all: StaffUser[] = users.map((u) => ({
    id: u.id,
    login: u.username ?? "",
    name: u.name,
    ...(assignments.get(u.id) ?? { occupation: null, roles: [] }),
  }));
  return everyone ? all : all.filter((u) => u.roles.some((g) => cares.has(g.unitId)));
}

// Tira a gestão municipal de alguém só se sobrar outra. A trava de transação põe em fila as remoções
// simultâneas: sem ela, os dois últimos gestores removendo um ao outro veriam dois cada um.
async function requireAnotherManager(db: TenantDatabase) {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('fila-saude:last-manager'))`);
  const sms = await db
    .selectDistinct({ id: userRole.userId })
    .from(userRole)
    .where(eq(userRole.roleId, READY_ROLES.sms_management.id));
  if (sms.length <= 1) throw new ApiError(409, "last_manager");
}

// RN-PERF-04: nas unidades que o ator não cuida, o acesso da pessoa fica como está. Ninguém muda o próprio.
export async function switchAssignments(
  ctx: ActionContext,
  userId: string,
  fresh: AssignmentsInput,
): Promise<StaffUser> {
  if (userId === ctx.actor.userId) throw new ApiError(409, "own_access");
  const resolve = async (db: TenantDatabase, lock: boolean) => {
    const current = await userWithAssignments(db, userId, lock);
    const roles = await staffRoles(db, lock);
    const target = mergeAssignments(ctx.actor.permissions, current, fresh, roles);
    if (!target) throw new ApiError(403, "no_permission");
    await validateAssignments(db, target, roles);
    return { current, target };
  };
  const seen = await resolve(ctx.db, false);
  return runAction(
    ctx,
    {
      action: STAFF,
      target: { kind: "user", id: userId },
      unitId: targetUnit(ctx, seen.current, seen.target),
      // `mergeAssignments` já conferiu a pessoa.
      caveats: { [TEAM_CAVEAT]: () => true },
      data: (u) => ({ occupation: u.occupation, roles: u.roles }),
    },
    async (tx) => {
      // De novo, com a pessoa travada: outra mudança no meio seria desfeita por esta, que regrava o acesso inteiro.
      const { current, target } = await resolve(tx, true);
      if (current.roles.some(isManager) && !target.roles.some(isManager)) await requireAnotherManager(tx);
      await replaceAssignments(tx, userId, target, ctx.actor.userId);
      return userWithAssignments(tx, userId);
    },
  );
}

// Remover da equipe: quem pode cadastrar a pessoa pode removê-la (RN-PERF-04). Ela perde a senha, as
// sessões e as atribuições; o registro fica, marcado, para a auditoria e para o login não ser reusado.
export async function removeUser(ctx: ActionContext, userId: string): Promise<void> {
  if (userId === ctx.actor.userId) throw new ApiError(409, "remove_self");
  const current = await userWithAssignments(ctx.db, userId);
  const roles = await staffRoles(ctx.db);
  const register = (who: Assignments, now: StaffRole[]) => canRegister(ctx.actor.permissions, who, now);
  await runAction(
    ctx,
    {
      action: STAFF,
      target: { kind: "user", id: userId },
      unitId: targetUnit(ctx, current),
      caveats: { [TEAM_CAVEAT]: () => register(current, roles) },
      data: () => ({ removed: true }),
    },
    async (tx) => {
      const locked = await userWithAssignments(tx, userId, true);
      if (!register(locked, await staffRoles(tx, true))) throw new ApiError(403, "no_permission");
      if (locked.roles.some(isManager)) await requireAnotherManager(tx);
      await replaceAssignments(tx, userId, { occupation: null, roles: [] }, ctx.actor.userId);
      await tx.delete(panelSession).where(eq(panelSession.userId, userId));
      await tx.delete(panelAccount).where(eq(panelAccount.userId, userId));
      await tx
        .update(staffUser)
        .set({ removedAt: new Date(ctx.now) })
        .where(eq(staffUser.id, userId));
    },
  );
}
