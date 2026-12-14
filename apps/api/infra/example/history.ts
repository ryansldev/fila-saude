import { randomUUID } from "node:crypto";
import { type Call, localDate, localToInstant, type QueueItem } from "@fila-saude/domain";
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

/**
 * IND-03: uns 6 meses de manhãs já atendidas numa fila, de segunda a sexta, para os Indicadores abrirem com histórico.
 * Os dias são montados direto no banco (sessão encerrada, inscrições e o dia da sessão), sem passar por cada clique:
 * a espera cai devagar ao longo dos meses, e há desistências, faltas e entradas pelo app. Ontem e hoje ficam de fora
 * (ontem é o `simulateYesterday`).
 */
export async function simulateHistory(
  db: TenantDb,
  s: { queueId: string; timeZone: string; now: number; accounts: string[]; days?: number },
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
    const start = localToInstant(`${date}T07:00`, s.timeZone);
    const count = 10 + Math.floor(rnd() * 10) + Math.round(progress * 4);
    const [row] = await db
      .insert(session)
      .values({
        queueId: s.queueId,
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
    const entries: (typeof entry.$inferInsert)[] = [];
    for (let i = 0; i < count; i++) {
      const id = randomUUID();
      const arrived = start + Math.floor(i * (240 / count) + rnd() * 10) * MIN;
      const signedUp = arrived - Math.floor(rnd() * 90) * MIN;
      const roll = rnd();
      const outcome = roll < 0.07 ? "cancelled" : roll < 0.15 ? "no_show" : "attended";
      const wait = Math.max(3, Math.round(35 - progress * 17 + (rnd() - 0.5) * 20));
      const app = rnd() < 0.4;
      entries.push({
        id,
        queueId: s.queueId,
        localPersonId: (people[(i + back) % people.length] as { id: string }).id,
        guardianPatientId: app ? pick(s.accounts) : null,
        state: outcome === "attended" ? "completed" : outcome === "cancelled" ? "cancelled" : "closed_without_care",
        originalEntryDate: new Date(signedUp),
        classification: { level: "routine", rule: "rotina", support: false },
        priority: { groups: [], verified: false, verifiedAt: null },
        sessionId,
        createdAt: new Date(signedUp),
      });
      items.push({
        id: `h${i}`,
        entryId: id,
        ticket: `A${String(i + 1).padStart(3, "0")}`,
        number: i + 1,
        queueId: s.queueId,
        state: outcome === "attended" ? "done_in_queue" : "left_queue",
        pendingChecks: [],
        confirmedUrgency: false,
        risk: "routine",
        priority: { groups: [], verified: false, verifiedAt: null },
        skips: 0,
        lockedBehind: [],
        leftAt: null,
        presentSince: null,
        arrivals: outcome === "cancelled" ? [] : [{ queueId: s.queueId, at: arrived }],
        attendedIn: outcome === "attended" ? [s.queueId] : [],
        exitReason: outcome === "attended" ? null : outcome,
      });
      if (outcome === "attended")
        calls.push({ itemId: `h${i}`, queueId: s.queueId, roomId: "", at: arrived + wait * MIN });
    }
    await db.insert(entry).values(entries);
    const day = await buildDay(db, sessionId);
    await db
      .insert(sessionDay)
      .values({ sessionId, day: { ...day, state: "closed", items, calls, nextNumber: count + 1 } });
  }
}
