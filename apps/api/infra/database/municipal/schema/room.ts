import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { staffUser } from "./auth";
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

// AD-086: quem está na sala (uma pessoa, uma sala por vez); só ela chama, pausa e fecha. A última ação de gente
// (não o sinal da aba aberta) diz se a sala está parada para ser assumida.
export const roomOccupant = pgTable("room_occupant", {
  roomId: uuid("room_id")
    .primaryKey()
    .references(() => room.id),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => staffUser.id),
  since: timestamp("since", { withTimezone: true }).notNull(),
  lastActionAt: timestamp("last_action_at", { withTimezone: true }).notNull(),
});
