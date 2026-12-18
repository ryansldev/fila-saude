import { randomUUID } from "node:crypto";
import {
  type Call,
  localDate,
  localToInstant,
  OUTSIDE_KINDS,
  type OutsideKind,
  type QueueItem,
} from "@fila-saude/domain";
import { entry } from "infra/database/municipal/schema/entry";
import { localPerson } from "infra/database/municipal/schema/local-person";
import { session } from "infra/database/municipal/schema/session";
import { sessionDay } from "infra/database/municipal/schema/session-day";
import type { TenantDb } from "infra/database/tenants";
import { buildDay } from "infra/queue/day";

const MIN = 60_000;
const DAY = 86_400_000;

/** Sorteio com semente: o exemplo sai igual a cada `dev:seed`. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uma fila do histórico: quantas pessoas por manhã (`min` a `min + spread`) e a espera do começo ao fim. */
export type HistoryQueue = { id: string; min: number; spread: number; waitFrom: number; waitTo: number };

/**
 * IND-03: uns 6 meses de manhãs já atendidas nas filas dadas, de segunda a sexta, para os Indicadores abrirem com
 * histórico. Os dias são montados direto no banco (sessão encerrada, inscrições e o dia da sessão), sem passar por cada
 * clique: a espera cai devagar ao longo dos meses; há desistências, faltas, entradas pelo app, inscrições de dias
 * antes, risco e prioridade legal. Ontem e hoje ficam de fora (ontem é o `simulateYesterday`).
 */
export async function simulateHistory(
  db: TenantDb,
  s: { queues: HistoryQueue[]; timeZone: string; now: number; accounts: string[]; days?: number },
): Promise<void> {
  const rnd = random(96);
  const pick = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)] as T;
  const people = await db
    .insert(localPerson)
    .values(
      Array.from({ length: 40 }, (_, i) => ({
        name: `Pessoa do Histórico ${i + 1}`,
        birthDate: `${1945 + ((i * 7) % 60)}-0${1 + (i % 9)}-1${i % 9}`,
      })),
    )
    .returning({ id: localPerson.id });
  const today = localDate(s.now, s.timeZone);
  const total = s.days ?? 182;

  for (let back = total; back >= 2; back--) {
    const date = localDate(Date.parse(`${today}T12:00:00Z`) - back * DAY, "UTC");
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const progress = 1 - back / total; // 0 no começo do histórico, 1 ontem
    // A segunda recebe mais gente (o fim de semana acumula).
    const monday = weekday === 1 ? 1.4 : 1;
    for (const q of s.queues) {
      const start = localToInstant(`${date}T07:00`, s.timeZone);
      const count = Math.round((q.min + Math.floor(rnd() * q.spread) + Math.round(progress * 3)) * monday);
      const [row] = await db
        .insert(session)
        .values({
          queueId: q.id,
          start: new Date(start),
          end: new Date(start + 5 * 60 * MIN),
          slots: count + 5,
          taken: count,
          visibility: "public",
          state: "closed",
        })
        .returning({ id: session.id });
      const sessionId = row?.id as string;

      const items: QueueItem[] = [];
      const calls: Call[] = [];
      const comeNow: { itemId: string; queueId: string; at: number; turnLostAt?: number }[] = [];
      // De vez em quando a internet cai: 15 a 40 min em modo manual.
      const contingencies =
        rnd() < 0.05
          ? [{ start: start + 60 * MIN, end: start + (75 + Math.floor(rnd() * 25)) * MIN, reason: "sem internet" }]
          : [];
      const entries: (typeof entry.$inferInsert)[] = [];
      for (let i = 0; i < count; i++) {
        const id = randomUUID();
        // Mais gente cedo: o horário de chegada se concentra nas primeiras horas.
        const arrived = start + Math.floor((i / count) ** 1.6 * 240 + rnd() * 10) * MIN;
        const ahead = rnd();
        const daysBefore =
          ahead < 0.4 ? 0 : ahead < 0.72 ? 1 : ahead < 0.9 ? 2 + Math.floor(rnd() * 2) : 4 + Math.floor(rnd() * 4);
        const signedUp = arrived - daysBefore * DAY - Math.floor(rnd() * 90) * MIN;
        const roll = rnd();
        // Quem se inscreve no próprio dia desiste mais.
        const outcome = roll < (daysBefore === 0 ? 0.11 : 0.05) ? "cancelled" : roll < 0.15 ? "no_show" : "attended";
        const wait = Math.max(3, Math.round(q.waitFrom + (q.waitTo - q.waitFrom) * progress + (rnd() - 0.5) * 16));
        const app = rnd() < 0.3 + progress * 0.3;
        const r = rnd();
        const risk = r < 0.03 ? "urgent" : r < 0.2 ? "attention" : "routine";
        // RN-CHAM-04: uns 4% dos atendidos o médico encaminha para fora (o mesmo sorteio do risco: não muda os outros).
        const kind = OUTSIDE_KINDS[i % OUTSIDE_KINDS.length] as OutsideKind;
        const outside =
          outcome === "attended" && r > 0.96 ? { kind, place: kind === "other" ? "Policlínica" : null } : null;
        const priority =
          rnd() < 0.12
            ? { groups: ["elderly" as const], verified: true, verifiedAt: signedUp }
            : { groups: [], verified: false, verifiedAt: null };
        entries.push({
          id,
          queueId: q.id,
          localPersonId: (people[(i + back) % people.length] as { id: string }).id,
          guardianPatientId: app ? pick(s.accounts) : null,
          state: outcome === "attended" ? "completed" : outcome === "cancelled" ? "cancelled" : "closed_without_care",
          originalEntryDate: new Date(signedUp),
          classification: { level: risk, rule: risk === "routine" ? "rotina" : risk, support: false },
          priority,
          sessionId,
          createdAt: new Date(signedUp),
        });
        items.push({
          id: `h${i}`,
          entryId: id,
          ticket: `A${String(i + 1).padStart(3, "0")}`,
          number: i + 1,
          queueId: q.id,
          state: outcome === "attended" ? "done_in_queue" : "left_queue",
          pendingChecks: [],
          confirmedUrgency: risk === "urgent",
          risk,
          priority,
          skips: rnd() < 0.05 ? 1 : 0,
          lockedBehind: [],
          leftAt: null,
          presentSince: null,
          arrivals: outcome === "cancelled" ? [] : [{ queueId: q.id, at: arrived }],
          attendedIn: outcome === "attended" ? [q.id] : [],
          exitReason: outcome === "attended" ? null : outcome,
          ...(outside ? { referredOutside: outside } : {}),
        });
        // Quem entrou pelo app esperou em casa: recebeu o "venha agora" antes de chegar (quase todos a tempo).
        if (app && outcome !== "cancelled") {
          const late = rnd() < 0.08;
          const notice = arrived - (late ? 25 + Math.floor(rnd() * 15) : 5 + Math.floor(rnd() * 14)) * MIN;
          comeNow.push({
            itemId: `h${i}`,
            queueId: q.id,
            at: notice,
            ...(late ? { turnLostAt: notice + 20 * MIN } : {}),
          });
        }
        if (outcome === "attended") {
          const at = arrived + wait * MIN;
          const recalls = rnd() < 0.08 ? { recalls: [at + 2 * MIN] } : {};
          calls.push({ itemId: `h${i}`, queueId: q.id, roomId: `sala-${i % 3}`, at, ...recalls });
        }
      }
      await db.insert(entry).values(entries);
      const day = await buildDay(db, sessionId);
      await db.insert(sessionDay).values({
        sessionId,
        day: { ...day, state: "closed", items, calls, comeNow, contingencies, nextNumber: count + 1 },
      });
    }
  }
}
