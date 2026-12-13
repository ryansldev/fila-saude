import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// AD-094: lista de espera do site (`siteWaitlist`, não a `waitlist` dos pacientes), só de quem decide pela saúde do município. Uma linha por e-mail: a mesma
// pessoa de novo atualiza os dados. Consultada pelo banco por enquanto (sem tela no painel).
export const siteWaitlistSignup = pgTable("site_waitlist_signup", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  city: text("city").notNull(),
  phone: text("phone"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
