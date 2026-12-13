import type { PartialConfig, SpecialDate } from "@fila-saude/domain";
import { boolean, doublePrecision, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const unitKind = pgEnum("unit_kind", ["ubs", "polyclinic", "mixed", "upa"]);

export type Time = Partial<Record<"0" | "1" | "2" | "3" | "4" | "5" | "6", { opens: string; closes: string }[]>>;

// specs/modelo · PD-35: a configuração própria da unidade é o mesmo `PartialConfig` do domínio.
export const unit = pgTable("unit", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  kind: unitKind("kind").notNull().default("ubs"),
  cnes: text("cnes"),
  postalCode: text("postal_code").notNull().default(""),
  street: text("street").notNull().default(""),
  number: text("number").notNull().default(""),
  complement: text("complement"),
  neighborhood: text("neighborhood").notNull().default(""),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  timeZone: text("time_zone").notNull(),
  time: jsonb("time").$type<Time>().notNull().default({}),
  // B1: aberta 24 horas (a grade fica guardada) e as datas especiais, com as que já passaram (P2-a).
  alwaysOpen: boolean("always_open").notNull().default(false),
  specialDates: jsonb("special_dates").$type<SpecialDate[]>().notNull().default([]),
  config: jsonb("config").$type<PartialConfig>().notNull().default({}),
  // Unidade removida pela SMS: fica no banco pelo histórico e some das listas.
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
