import { sql } from "drizzle-orm";
import type { TenantDatabase } from "infra/database/tenants";
import { patientTopic, unitTopic } from "./scope";

/** Tempo real: o canal do Postgres em que cada banco de município avisa o assunto que mudou (WS2). */
export const LIVE_CHANNEL = "fila_saude_live";

/**
 * Avisa que algo da unidade mudou (uma sessão, uma estação, uma TV). Numa transação, o Postgres só entrega depois do
 * commit (nada sai de um rollback) e junta os avisos iguais.
 */
export async function notifyUnit(db: TenantDatabase, unitId: string): Promise<void> {
  await db.execute(sql`select pg_notify(${LIVE_CHANNEL}, ${unitTopic(unitId)})`);
}

/**
 * Avisa que uma inscrição da conta mudou: o "meus" dela (em qualquer aparelho) é remontado mesmo quando a inscrição
 * é de uma unidade que a tela ainda não tinha.
 */
export async function notifyPatient(db: TenantDatabase, patientId: string): Promise<void> {
  await db.execute(sql`select pg_notify(${LIVE_CHANNEL}, ${patientTopic(patientId)})`);
}
