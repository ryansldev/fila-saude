import { type PathQueue, type QueueSetup, type SessionDay, sessionPath } from "@fila-saude/domain";
import { and, eq } from "drizzle-orm";
import { queue } from "infra/database/municipal/schema/queue";
import type { TenantDatabase } from "infra/database/tenants";

type QueueRow = typeof queue.$inferSelect;

/** A fila como o domínio a vê (AD-085). */
export const toSetup = (q: QueueRow): QueueSetup => ({
  id: q.id,
  name: q.name,
  prefix: q.prefix,
  channels: q.channels,
  classifiesRisk: q.classifiesRisk,
  occupations: q.occupations,
  destinations: q.destinations,
  mostCommon: q.mostCommon,
  averageTimeMin: q.averageTimeMin,
});

/** Todas as filas da unidade, inclusive as inativas (a letra da senha não se repete nem com elas). */
export async function unitQueues(db: TenantDatabase, unitId: string): Promise<QueueRow[]> {
  return db.select().from(queue).where(eq(queue.unitId, unitId));
}

/** As filas ativas da unidade: só elas entram no caminho de uma sessão. */
export async function activeUnitQueues(db: TenantDatabase, unitId: string): Promise<QueueRow[]> {
  return db
    .select()
    .from(queue)
    .where(and(eq(queue.unitId, unitId), eq(queue.active, true)));
}

/** O caminho que a sessão da fila de entrada abre (ela e as internas para onde manda), com o nome de cada fila. */
export async function pathOf(
  db: TenantDatabase,
  entry: QueueRow,
): Promise<{ path: PathQueue[]; names: Map<string, string> }> {
  // A de entrada vale mesmo se desativada depois de a sessão ser criada.
  const active = await activeUnitQueues(db, entry.unitId);
  const queues = active.some((q) => q.id === entry.id) ? active : [entry, ...active];
  const path = sessionPath(entry.id, queues.map(toSetup));
  return { path, names: new Map(queues.map((q) => [q.id, q.name])) };
}

/**
 * A etapa que as respostas da API ainda mostram (a fila que classifica é a "triagem"; as outras, o atendimento),
 * até as telas dizerem o nome da fila.
 */
export const stageOf = (day: Pick<SessionDay, "path"> | null, queueId: string): "triage" | "care" =>
  day?.path.find((q) => q.id === queueId)?.classifiesRisk ? "triage" : "care";
