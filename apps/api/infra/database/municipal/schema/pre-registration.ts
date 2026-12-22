import type { Address } from "@fila-saude/schemas/unit";
import { customType, index, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { localPerson } from "./local-person";
import { unit } from "./unit";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

export const preRegistrationState = pgEnum("pre_registration_state", ["sent", "validated", "refused"]);

// RN-PRE-01..04: um por pessoa em cada unidade. `sent_by` é a conta (no central, sem chave estrangeira) que
// enviou; nulo, feito na recepção (AD-112).
export const preRegistration = pgTable(
  "pre_registration",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => unit.id),
    localPersonId: uuid("local_person_id")
      .notNull()
      .references(() => localPerson.id),
    sentBy: text("sent_by"),
    code: text("code").notNull(),
    state: preRegistrationState("state").notNull(),
    /** Nulo: sem endereço fixo, ou a unidade não pede. */
    address: jsonb("address").$type<Address>(),
    susCard: text("sus_card"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
    /** Quem conferiu e quando, para validar ou recusar. */
    checkedBy: text("checked_by"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("pre_registration_unit_person").on(t.unitId, t.localPersonId),
    uniqueIndex("pre_registration_code").on(t.code),
    index("pre_registration_sent_by").on(t.sentBy),
  ],
);

// AD-111: a foto cifrada, à parte para as listas não a lerem; a linha some na mesma transação da conferência.
export const preRegistrationPhoto = pgTable("pre_registration_photo", {
  preRegistrationId: uuid("pre_registration_id")
    .primaryKey()
    .references(() => preRegistration.id),
  content: bytea("content").notNull(),
});
