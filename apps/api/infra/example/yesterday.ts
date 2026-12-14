import type { Answers, RiskLevel } from "@fila-saude/domain";
import { createSession } from "infra/config/sessions";
import type { TenantDb } from "infra/database/tenants";
import { ApiError } from "infra/errors";
import { type ActionContext, userContext } from "infra/panel/action";
import { cancelPatient } from "infra/queue/app";
import { readDay } from "infra/queue/day";
import { enterRoom, leaveRoom } from "infra/queue/occupancy";
import { closeDaySession, markAttendanceInQueue, openDaySession } from "infra/queue/panel";
import { commandInRoom } from "infra/queue/room";
import { signUp } from "infra/queue/sign-up";

const MIN = 60_000;
const ROUTINE = { alarms: [], reason: "follow_up", severity: null, conditions: [], groups: [] } as unknown as Answers;

/**
 * Quem veio ontem ao Acolhimento. `account`: o índice da conta do app que inscreveu (outra pessoa da família); sem
 * ela, inscrição pela recepção. `arrives`: o minuto depois das 7h em que chegou; `null`, não veio. `cancels`: o minuto
 * em que desistiu pelo app.
 */
const PEOPLE: { name: string; birthDate: string; account?: number; arrives: number | null; cancels?: number }[] = [
  { name: "Maria das Graças Silva", birthDate: "1951-03-14", arrives: 0 },
  { name: "Josefa Alves", birthDate: "1962-07-02", account: 0, arrives: 2 },
  { name: "Antônio Ferreira", birthDate: "1948-11-23", arrives: 6 },
  { name: "Luiza Barbosa", birthDate: "1989-05-30", account: 1, arrives: 9 },
  { name: "Francisco Costa", birthDate: "1975-01-17", arrives: 15 },
  { name: "Rita de Cássia Melo", birthDate: "1983-09-08", account: 2, arrives: 21 },
  { name: "Severino Araújo", birthDate: "1957-12-01", arrives: 28 },
  { name: "Paulo Henrique Dantas", birthDate: "1994-04-19", account: 3, arrives: 34 },
  { name: "Cícera Gomes", birthDate: "1969-06-25", arrives: 47 },
  { name: "João Batista Lira", birthDate: "1979-02-11", account: 4, arrives: 63 },
  { name: "Socorro Medeiros", birthDate: "1986-10-03", arrives: 82 },
  { name: "Raimundo Nonato", birthDate: "1960-08-29", arrives: 104 },
  { name: "Tereza Cavalcanti", birthDate: "1972-03-06", account: 5, arrives: null, cancels: 40 },
  { name: "Manoel Pereira", birthDate: "1965-05-12", arrives: null },
];

/** Para onde o acolhimento manda cada um, em rodízio (a consulta médica é a mais comum). */
const SENDS: ("medical" | "nursing")[] = ["medical", "medical", "nursing", "medical", "nursing"];
const RISKS: RiskLevel[] = ["routine", "attention", "routine", "urgent", "routine"];

type Station = { roomId: string; userId: string; minutes: number; triage: boolean };

/**
 * Exemplo de ontem para os Indicadores (AD-095): uma manhã de ontem no Acolhimento, das 7h às 12h, já encerrada. Cada passo vai
 * pela função da rota, com o relógio no passado (`at`); os avisos e a auditoria saem com a data de hoje.
 */
export async function simulateYesterday(
  db: TenantDb,
  s: {
    unitId: string;
    start: number;
    admin: string;
    reception: string;
    queues: { general: string; medical: string; nursing: string; medication: string };
    rooms: { triage: string; medical: string; nursing: string; medication: string };
    staff: { nurse: string; physician: string; nurse2: string };
    accounts: string[];
  },
): Promise<void> {
  const at = (m: number) => s.start + m * MIN;
  const as = (userId: string, m: number): Promise<ActionContext> => userContext(db, userId, at(m));
  const session = await createSession(await as(s.admin, -120), s.unitId, {
    queueId: s.queues.general,
    bands: [{ start: new Date(s.start).toISOString(), end: new Date(at(300)).toISOString() }],
    slots: 20,
    visibility: "public",
    waivesPreRegistration: false,
    channelSlots: {},
    professional: null,
    rooms: [
      { roomId: s.rooms.triage, queueId: s.queues.general },
      { roomId: s.rooms.medical, queueId: s.queues.medical },
      { roomId: s.rooms.nursing, queueId: s.queues.nursing },
      // O caminho pede uma sala por fila; ninguém é mandado para a medicação neste exemplo.
      { roomId: s.rooms.medication, queueId: s.queues.medication },
    ],
  });
  const entryOf = new Map<string, string>();
  for (const p of PEOPLE) {
    const guardian = p.account === undefined ? null : (s.accounts[p.account] ?? null);
    const e = await signUp(db, session.id, {
      person: { name: p.name, birthDate: p.birthDate, cpf: null, patientId: null },
      guardianPatientId: guardian,
      answers: ROUTINE,
      now: at(-90),
    });
    entryOf.set(p.name, e.id);
  }
  await openDaySession(await as(s.admin, 0), session.id);

  const stations: Station[] = [
    { roomId: s.rooms.triage, userId: s.staff.nurse, minutes: 7, triage: true },
    { roomId: s.rooms.medical, userId: s.staff.physician, minutes: 18, triage: false },
    { roomId: s.rooms.nursing, userId: s.staff.nurse2, minutes: 15, triage: false },
  ];
  for (const st of stations) await enterRoom(await as(st.userId, 0), st.roomId, false);
  const busyUntil = new Map<string, number>();
  let sent = 0;

  // Até as 12h chama quem está na unidade; depois só termina quem já foi chamado (encerrar pede ninguém chamado).
  for (let m = 0; m < 420; m++) {
    for (const p of PEOPLE) {
      const entryId = entryOf.get(p.name) as string;
      if (p.arrives === m) {
        await markAttendanceInQueue(await as(s.reception, m), session.id, { entryId, result: "matches" });
      }
      if (p.cancels === m && p.account !== undefined) {
        await cancelPatient(db, s.accounts[p.account] as string, entryId, at(m));
      }
    }
    let calling = 0;
    for (const st of stations) {
      if (m < (busyUntil.get(st.roomId) ?? 0)) {
        calling++;
        continue;
      }
      const day = await readDay(db, session.id);
      const room = day?.rooms.find((r) => r.id === st.roomId);
      const ctx = await as(st.userId, m);
      if (room?.calledItemId) {
        const i = sent++;
        await commandInRoom(
          ctx,
          st.roomId,
          "finish",
          st.triage
            ? { confirmedRisk: RISKS[i % RISKS.length], destination: s.queues[SENDS[i % SENDS.length] ?? "medical"] }
            : {},
        );
      }
      const after = await readDay(db, session.id);
      const waiting = after?.items.some((i) => i.state === "present" && i.queueId === room?.queueId);
      if (m >= 300 || !waiting) continue;
      try {
        await commandInRoom(ctx, st.roomId, "call");
        // Entrou na sala um minuto depois da chamada ("Compareceu"); finalizar pede essa marcação.
        await commandInRoom(await as(st.userId, m + 1), st.roomId, "showed-up");
        busyUntil.set(st.roomId, m + st.minutes);
        calling++;
      } catch (e) {
        // Ninguém para chamar nesta sala agora (a ordem segura alguém): tenta no minuto seguinte.
        if (!(e instanceof ApiError)) throw e;
      }
    }
    if (m >= 300 && calling === 0) break;
  }
  for (const st of stations) await leaveRoom(await as(st.userId, 420), st.roomId);
  await closeDaySession(await as(s.admin, 420), session.id);
}
