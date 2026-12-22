import { GRANTABLE, isFixedRole, READY_ROLE_LIST } from "@fila-saude/domain";
import { sql } from "drizzle-orm";
import { check, pgEnum, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { staffUser } from "./auth";
import { unit } from "./unit";

const FIXED_IDS = READY_ROLE_LIST.filter((r) => isFixedRole(r.id))
  .map((r) => `'${r.id}'`)
  .join(", ");

export const permission = pgEnum("permission", GRANTABLE);

// RN-PERF-06: os papéis do município. Os que vêm prontos (`READY_ROLES`) entram pela migração 0012.
export const staffRole = pgTable(
  "staff_role",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    permissions: permission("permissions").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("staff_role_name_idx").on(sql`lower(${t.name})`)],
);

// RN-PERF-04: os papéis da pessoa. Os fixos do município vão sem unidade; os outros, cada um numa unidade.
export const userRole = pgTable(
  "user_role",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => staffUser.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => staffRole.id, { onDelete: "cascade" }),
    unitId: uuid("unit_id").references(() => unit.id),
    grantedBy: text("granted_by"),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("single_user_role").on(t.userId, t.roleId, t.unitId).nullsNotDistinct(),
    check("user_role_scope", sql`(${t.roleId} in (${sql.raw(FIXED_IDS)})) = (${t.unitId} is null)`),
  ],
);
