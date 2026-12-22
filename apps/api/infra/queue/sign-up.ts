import { randomUUID } from "node:crypto";
import { type Answers, type Entry, INACTIVE_ENTRY_STATES, signUpPublic } from "@fila-saude/domain";
import { eq } from "drizzle-orm";
import { queue } from "infra/database/municipal/schema/queue";
import { ApiError } from "infra/errors";
import { requirePreRegistration } from "infra/pre-registration";
import { inSession, unitConfig } from "./day";
import { attendedPerson, type InformedPerson, insertEntry, personByCpf, queueActiveEntries } from "./entries";

export type CmdSignUp = {
  person: InformedPerson;
  guardianPatientId: string | null;
  answers: Answers;
  now: number;
  /** RN-ID-07: quantas pessoas a conta responsável inscreve por sessão (o app manda; o balcão não). */
  limitPerAccount?: number;
  /** RN-LE-01: o app exige o pré-cadastro que a unidade pede; o balcão confere na hora. */
  requiresPreRegistration?: boolean;
};

// RN-PUB-01/02 (T3.3): inscrição na sessão pública; aberta → direto na fila; lotada → reserva (S2).
export async function signUp(db: Parameters<typeof inSession>[0], sessionId: string, cmd: CmdSignUp): Promise<Entry> {
  return inSession(db, sessionId, async (c) => {
    if (c.row.state !== "planned" && c.row.state !== "open") throw new ApiError(409, "session_closed");
    // Passou do fim: ninguém mais seria atendido nela, mesmo que ninguém tenha encerrado.
    if (c.row.end.getTime() <= cmd.now)
      throw new ApiError(409, "session_closed", undefined, "Este atendimento já terminou.");
    if (!c.rowQueue.active) throw new ApiError(404, "not_found");
    // INV-01 / L-003: a trava do serviço (depois da da sessão) põe em fila as inscrições do mesmo serviço
    // em sessões diferentes e na lista de espera; sem ela a mesma pessoa entraria duas vezes.
    await c.tx.select({ id: queue.id }).from(queue).where(eq(queue.id, c.queue.id)).for("update");
    const { limitPerAccount: limit, guardianPatientId: guardian } = cmd;
    if (limit !== undefined && guardian !== null) {
      // Contado sob a trava da sessão: dois pedidos ao mesmo tempo não passam juntos do limite.
      const mine = c.entries.filter((e) => e.guardianId === guardian && !INACTIVE_ENTRY_STATES.includes(e.state));
      if (mine.length >= limit)
        throw new ApiError(
          409,
          "limit_per_account",
          undefined,
          `Uma conta inscreve até ${limit} pessoas por atendimento. Para mais, procure a recepção.`,
        );
    }
    await personByCpf(c.tx, cmd.person);
    const r = signUpPublic(
      c.session,
      c.day,
      {
        queue: c.queue,
        person: { name: cmd.person.name, birthDate: cmd.person.birthDate, cpf: cmd.person.cpf },
        answers: cmd.answers,
        id: randomUUID(),
        activeEntries: await queueActiveEntries(c.tx, c.queue.id),
        guardianId: cmd.guardianPatientId,
        acceptedPhoto: false,
      },
      cmd.now,
      c.day?.config ?? unitConfig(c.rowUnit),
    );
    if (!r.ok) throw new ApiError(409, r.error);
    // Por último: quem já está inscrito ou chegou tarde não é mandado fotografar o documento à toa.
    if (cmd.requiresPreRegistration) await requirePreRegistration(c.tx, c.rowUnit, cmd.person, c.row);
    const { id } = await attendedPerson(c.tx, cmd.person);
    await insertEntry(c.tx, r.state.entry, id, cmd.person.relationship ?? null);
    return { day: r.state.day, session: r.state.session, result: r.state.entry };
  });
}
