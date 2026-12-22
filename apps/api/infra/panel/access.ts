import { type Assignments, accessOf, type RoleGrant, type ScopedPermission, type StaffRole } from "@fila-saude/domain";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { staffUser } from "infra/database/municipal/schema/auth";
import { roomOccupant } from "infra/database/municipal/schema/room";
import { staffRole, userRole } from "infra/database/municipal/schema/staff";
import type { TenantDatabase } from "infra/database/tenants";
import { notifyUnit } from "infra/live/notify";

/** Os papéis do município, na ordem em que foram criados (RN-PERF-06). `lock`: ninguém os muda até o fim da transação. */
export async function staffRoles(db: TenantDatabase, lock = false): Promise<StaffRole[]> {
  const q = db
    .select({ id: staffRole.id, name: staffRole.name, permissions: staffRole.permissions })
    .from(staffRole)
    .orderBy(asc(staffRole.createdAt), asc(staffRole.id));
  return lock ? await q.for("share") : await q;
}

/** A profissão e os papéis de várias pessoas em duas consultas (a tela Equipe lista todo o município). */
export async function assignmentsOf(db: TenantDatabase, userIds: string[]): Promise<Map<string, Assignments>> {
  const byUser = new Map<string, Assignments>(userIds.map((id) => [id, { occupation: null, roles: [] }]));
  if (userIds.length === 0) return byUser;
  const people = await db
    .select({ id: staffUser.id, occupation: staffUser.occupation })
    .from(staffUser)
    .where(inArray(staffUser.id, userIds));
  for (const { id, occupation } of people) byUser.set(id, { occupation, roles: [] });
  const grants = await db
    .select({ userId: userRole.userId, roleId: userRole.roleId, unitId: userRole.unitId })
    .from(userRole)
    .innerJoin(staffRole, eq(userRole.roleId, staffRole.id))
    .where(inArray(userRole.userId, userIds))
    .orderBy(asc(userRole.grantedAt), asc(staffRole.createdAt), asc(staffRole.id));
  for (const { userId, ...g } of grants) byUser.get(userId)?.roles.push(g);
  return byUser;
}

export async function userAssignments(db: TenantDatabase, userId: string): Promise<Assignments> {
  return (await assignmentsOf(db, [userId])).get(userId) as Assignments;
}

/** O que a pessoa pode fazer e onde: o que o guard confere. */
export async function userAccess(db: TenantDatabase, userId: string): Promise<ScopedPermission[]> {
  return accessOf(await userAssignments(db, userId), await staffRoles(db));
}

const grantRoles = (db: TenantDatabase, userId: string, roles: RoleGrant[], grantedBy: string | null) =>
  db
    .insert(userRole)
    .values(roles.map((g) => ({ userId, roleId: g.roleId, unitId: g.unitId, grantedBy })))
    .onConflictDoNothing();

/** O acesso de quem acabou de entrar na equipe (repetir não duplica nada). */
export async function grantAssignments(
  db: TenantDatabase,
  userId: string,
  a: Assignments,
  grantedBy: string | null,
): Promise<void> {
  await db.update(staffUser).set({ occupation: a.occupation }).where(eq(staffUser.id, userId));
  if (a.roles.length > 0) await grantRoles(db, userId, a.roles, grantedBy);
}

/**
 * AD-086: quem não chama mais pacientes na unidade sai da sala que ocupava (em pausa, ninguém mais a assumiria). Vale
 * para toda mudança de acesso: da pessoa ou das permissões de um papel.
 */
export async function releaseLostRooms(db: TenantDatabase): Promise<void> {
  const released = await db.execute<{ unit_id: string }>(sql`
    delete from room_occupant o using room r
    where r.id = o.room_id and not exists (
      select 1 from user_role ur join staff_role sr on sr.id = ur.role_id
      where ur.user_id = o.user_id and ur.unit_id = r.unit_id and 'call_patients' = any(sr.permissions)
    )
    returning r.unit_id
  `);
  for (const unitId of new Set(released.rows.map((r) => r.unit_id))) await notifyUnit(db, unitId);
}

export async function replaceAssignments(
  db: TenantDatabase,
  userId: string,
  a: Assignments,
  grantedBy: string | null,
): Promise<void> {
  const before = await userAssignments(db, userId);
  await db.delete(userRole).where(eq(userRole.userId, userId));
  await grantAssignments(db, userId, a, grantedBy);
  // RN-PERF-07: com outra profissão, a fila da sala pode não aceitar mais a pessoa; ela escolhe a sala de novo.
  if (before.occupation !== a.occupation) await db.delete(roomOccupant).where(eq(roomOccupant.userId, userId));
  await releaseLostRooms(db);
}
