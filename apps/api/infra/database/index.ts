import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import env from "../env";
import * as attempt from "./central/schema/attempt";
import * as auth from "./central/schema/auth";
import * as municipality from "./central/schema/municipality";
import * as push from "./central/schema/push";
import * as siteWaitlist from "./central/schema/site-waitlist";

// Banco central (`fila_central`, PD-14/PD-16). Os bancos dos municípios ficam em outro módulo.
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

export const schemaCentral = { ...attempt, ...auth, ...municipality, ...push, ...siteWaitlist };

const database = drizzle(pool, { schema: schemaCentral });

export type Db = typeof database;

export default database;
