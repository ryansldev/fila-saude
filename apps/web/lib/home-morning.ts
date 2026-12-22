// A manhã de exemplo da página inicial (horários inventados, só para mostrar o caminho).
// O aviso "venha agora" sai quando a vez fica mais perto que o prazo de chegada da unidade, e diz
// até que horas chegar: a hora do aviso mais o prazo (RN-ETA-03, RN-ETA-06).

export const DEFAULT_DEADLINE_MIN = 30;
export const DEADLINE_OPTIONS = [15, 30, 45, 60] as const;

/** "9h50" → minutos desde a meia-noite. */
export function toMinutes(hour: string): number {
  const [h, m] = hour.split("h").map(Number);
  return h * 60 + (m || 0);
}

/** Minutos desde a meia-noite → "9h50" (e "9h" na hora cheia, "9h05" com zero). */
export function toHour(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

/** Duração em minutos → "12 min" ou "2h50". */
export function toDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const m = minutes % 60;
  return m === 0 ? `${minutes / 60}h` : `${Math.floor(minutes / 60)}h${String(m).padStart(2, "0")}`;
}

/** Com a estimativa certa, quando sai o aviso e até quando chegar, para a vez em `turn` e o prazo da unidade. */
export function notice(turn: string, deadlineMin: number): { sendsAt: string; arriveBy: string } {
  const sendsAt = toMinutes(turn) - deadlineMin;
  return { sendsAt: toHour(sendsAt), arriveBy: toHour(sendsAt + deadlineMin) };
}

/** Onde a pessoa passa cada trecho da manhã, em % de uma régua de `from` a `to`. */
export function lane(
  stretches: readonly { from: string; to: string }[],
  from: string,
  to: string,
): { left: number; width: number }[] {
  const start = toMinutes(from);
  const span = toMinutes(to) - start;
  return stretches.map((s) => ({
    left: ((toMinutes(s.from) - start) / span) * 100,
    width: ((toMinutes(s.to) - toMinutes(s.from)) / span) * 100,
  }));
}
