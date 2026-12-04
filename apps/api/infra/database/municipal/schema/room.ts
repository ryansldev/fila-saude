import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { unit } from "./unit";

// AD-085: a sala é só o nome; a fila que ela chama vem da sessão daquela hora (`session_room`).
export const room = pgTable("room", {
  id: uuid("id").primaryKey().defaultRandom(),
  unitId: uuid("unit_id")
    .notNull()
    .references(() => unit.id),
  name: text("name").notNull(),
  open: boolean("open").notNull().default(false),
  lastSignalAt: timestamp("last_signal_at", { withTimezone: true }),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
