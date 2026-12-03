import { pendingOutage } from "./outage.ts";
import { lateness, type SessionDay } from "./queue.ts";

/** O que o giro guarda para ele mesmo a cada volta (a hora do giro e o sinal da unidade): nenhuma tela mostra. */
export const BOOKKEEPING = ["lastSweepAt", "liveSignalAt", "tvLiveAt", "unitSignalAt", "signalSource"] as const;

/** O que o giro guarda para ele mesmo (a hora do giro e o sinal da unidade). */
export type DayBookkeeping = Pick<SessionDay, (typeof BOOKKEEPING)[number]>;

const visible = (day: SessionDay): SessionDay => {
  const copy: Partial<SessionDay> = { ...day };
  for (const k of BOOKKEEPING) delete copy[k];
  return copy as SessionDay;
};

/**
 * Recursos: o giro de 5 s muda só a hora dele e o sinal; guardados à parte, o dia (o resto, que pode ser grande) só
 * é regravado quando muda. `visible`: o dia sem eles; `bookkeeping`: só eles. A API junta os dois de volta na
 * leitura (no SQL, com `BOOKKEEPING`).
 */
export function splitDay(day: SessionDay): { visible: SessionDay; bookkeeping: DayBookkeeping } {
  const bookkeeping: Partial<SessionDay> = {};
  for (const k of BOOKKEEPING) if (day[k] !== undefined) Object.assign(bookkeeping, { [k]: day[k] });
  return { visible: visible(day), bookkeeping: bookkeeping as DayBookkeeping };
}

/**
 * O que as telas mostram e muda só com o relógio, sem nada gravado: o sinal parado (a queda ainda não confirmada,
 * "em contingência") e o atraso de quem recebeu o "venha agora" (o prazo que vence).
 */
const byClock = (day: SessionDay, at: number) =>
  JSON.stringify([
    pendingOutage(day, at),
    day.items.filter((i) => i.state === "remote").map((i) => lateness(day, i, at)),
  ]);

/**
 * Tempo real (AD-082): a gravação do dia avisa as telas só quando muda algo que alguém vê. O giro de 5 s grava a
 * hora dele e o sinal da unidade em toda volta; sem esta regra, toda tela seria remontada a cada giro. Mas o que
 * muda com o relógio (o sinal parado, o prazo que venceu) também muda a tela: compara o giro anterior com agora.
 * Dia novo (`before` nulo) sempre avisa.
 */
export function visibleChange(before: SessionDay | null, after: SessionDay, now: number): boolean {
  if (before === null) return true;
  if (byClock(before, before.lastSweepAt ?? now) !== byClock(after, now)) return true;
  return JSON.stringify(visible(before)) !== JSON.stringify(visible(after));
}
