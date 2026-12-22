import { isFixedRole, type StaffRole } from "@fila-saude/domain";
import type { StaffRoleInput } from "@fila-saude/schemas/user";
import { and, eq, ne, sql } from "drizzle-orm";
import { staffRole, userRole } from "infra/database/municipal/schema/staff";
import type { TenantDatabase } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { releaseLostRooms, staffRoles } from "infra/panel/access";
import { type ActionContext, runAction } from "infra/panel/action";
import { ROLES } from "./common";

const COLUMNS = { id: staffRole.id, name: staffRole.name, permissions: staffRole.permissions };

// RN-PERF-06: a gestão municipal e quem cuida da equipe (que dá os papéis) veem a lista.
export async function listRoles(ctx: ActionContext): Promise<StaffRole[]> {
  const sees = ctx.actor.permissions.some((p) => ["manage_municipality", "manage_team"].includes(p.permission));
  if (!sees) throw new ApiError(403, "no_permission");
  return staffRoles(ctx.db);
}

// Dois pedidos ao mesmo tempo com o mesmo nome param no índice único (`duplicate`).
async function requireFreeName(db: TenantDatabase, name: string, except?: string) {
  const same = sql`lower(${staffRole.name}) = lower(${name})`;
  const [taken] = await db
    .select({ id: staffRole.id })
    .from(staffRole)
    .where(except ? and(same, ne(staffRole.id, except)) : same);
  if (taken) throw new ApiError(409, "role_name_in_use");
}

const summary = (r: StaffRole) => ({ name: r.name, permissions: r.permissions });

export async function createRole(ctx: ActionContext, data: StaffRoleInput): Promise<StaffRole> {
  return runAction(ctx, { action: ROLES, target: { kind: "role", id: (r) => r.id }, data: summary }, async (tx) => {
    await requireFreeName(tx, data.name);
    const [r] = await tx.insert(staffRole).values(data).returning(COLUMNS);
    return r as StaffRole;
  });
}

export async function editRole(ctx: ActionContext, id: string, data: StaffRoleInput): Promise<StaffRole> {
  return runAction(ctx, { action: ROLES, target: { kind: "role", id }, data: summary }, async (tx) => {
    if (isFixedRole(id)) throw new ApiError(409, "fixed_role");
    await requireFreeName(tx, data.name, id);
    const [r] = await tx.update(staffRole).set(data).where(eq(staffRole.id, id)).returning(COLUMNS);
    if (!r) throw new ApiError(404, "not_found");
    await releaseLostRooms(tx);
    return r;
  });
}

// Excluir em uso tira o papel de quem o tem (a tela avisa antes); a auditoria guarda quem o perdeu.
export async function removeRole(ctx: ActionContext, id: string): Promise<void> {
  await runAction(
    ctx,
    { action: ROLES, target: { kind: "role", id }, data: (r: Record<string, unknown>) => r },
    async (tx) => {
      if (isFixedRole(id)) throw new ApiError(409, "fixed_role");
      // Trava o papel antes de tirá-lo das pessoas, na mesma ordem de quem o está dando agora.
      await tx.select({ id: staffRole.id }).from(staffRole).where(eq(staffRole.id, id)).for("update");
      const lost = await tx.delete(userRole).where(eq(userRole.roleId, id)).returning({ userId: userRole.userId });
      const [r] = await tx.delete(staffRole).where(eq(staffRole.id, id)).returning(COLUMNS);
      if (!r) throw new ApiError(404, "not_found");
      await releaseLostRooms(tx);
      return { removed: true, ...summary(r), users: [...new Set(lost.map((l) => l.userId))] };
    },
  );
}
