import type { Channel, ReleaseBefore } from "@fila-saude/domain";
import { sql } from "drizzle-orm";
import { boolean, check, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { occupation } from "./occupation";
import { unit } from "./unit";

// specs/modelo · AD-085: a fila da unidade; a letra da senha é única na unidade.
export const queue = pgTable(
  "queue",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => unit.id),
    name: text("name").notNull(),
    description: text("description"),
    // A fila interna (só encaminhamento) não tem letra: a senha é a de quem encaminhou.
    prefix: text("prefix"),
    // AD-085: por onde se entra, com o prazo de cada canal.
    channels: jsonb("channels").$type<{ channel: Channel; releaseBefore: ReleaseBefore }[]>().notNull().default([]),
    classifiesRisk: boolean("classifies_risk").notNull().default(false),
    occupations: occupation("occupations").array().notNull().default([]),
    destinations: uuid("destinations").array().notNull().default([]),
    mostCommon: uuid("most_common"),
    averageTimeMin: integer("average_time_min").notNull().default(15),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("unique_prefix_queue").on(t.unitId, t.prefix),
    check("queue_prefix_format", sql`${t.prefix} ~ '^[A-Z]{1,3}$'`),
  ],
);
