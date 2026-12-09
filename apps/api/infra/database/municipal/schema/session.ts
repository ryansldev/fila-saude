import type { Channel } from "@fila-saude/domain";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { queue } from "./queue";
import { room } from "./room";

export const sessionVisibility = pgEnum("session_visibility", ["public", "private"]);
export const sessionState = pgEnum("session_state", ["planned", "open", "cancelled", "closed"]);

// INV-02 / PD-37: `ocupadas` é contador gravado, com trava otimista em `versao`. AD-016: dispensa só em pública.
export const session = pgTable(
  "session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    queueId: uuid("queue_id")
      .notNull()
      .references(() => queue.id),
    start: timestamp("start", { withTimezone: true }).notNull(),
    end: timestamp("end", { withTimezone: true }).notNull(),
    // RN-SES-06: os vãos entre as faixas do horário (ISO); vazio, uma faixa só.
    breaks: jsonb("breaks").$type<{ start: string; end: string }[]>().notNull().default([]),
    slots: integer("slots"),
    // AD-085: as vagas de cada canal (somam `slots`); a sobra de um canal passa aos outros na fatia 8.
    channelSlots: jsonb("channel_slots").$type<Partial<Record<Channel, number>>>().notNull().default({}),
    taken: integer("taken").notNull().default(0),
    visibility: sessionVisibility("visibility").notNull().default("private"),
    waivesPreRegistration: boolean("waives_pre_registration").notNull().default(false),
    professional: text("professional"),
    state: sessionState("state").notNull().default("planned"),
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("session_end_after_start", sql`${t.end} > ${t.start}`),
    check("session_min_slots", sql`${t.slots} is null or ${t.slots} >= 1`),
    check("session_taken_within_slots", sql`${t.taken} >= 0 and (${t.slots} is null or ${t.taken} <= ${t.slots})`),
    check("session_waiver_only_public", sql`not ${t.waivesPreRegistration} or ${t.visibility} = 'public'`),
  ],
);

export const sessionRoom = pgTable(
  "session_room",
  {
    sessionId: uuid("session_id")
      .notNull()
      .references(() => session.id, { onDelete: "cascade" }),
    roomId: uuid("room_id")
      .notNull()
      .references(() => room.id),
    // AD-085: a fila do caminho que a sala chama nesta sessão.
    queueId: uuid("queue_id")
      .notNull()
      .references(() => queue.id),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.roomId] })],
);
