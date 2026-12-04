import { describe, expect, it } from "vitest";
import { splitDay, visibleChange } from "../src/live.ts";
import { alreadyNotified, dayWith, freeze } from "./fixtures.ts";

const T = Date.UTC(2026, 11, 1, 15, 0);

describe("tempo real: o giro só avisa as telas quando muda algo que alguém vê", () => {
  it("dia novo (a sessão acabou de abrir): avisa", () => {
    expect(visibleChange(null, dayWith(["ana"]), T)).toBe(true);
  });

  it("o giro que só guarda a hora dele e o sinal da unidade não avisa", () => {
    const before = freeze(dayWith(["ana"], { lastSweepAt: T - 5_000, unitSignalAt: T - 20_000 }));
    const after = {
      ...before,
      lastSweepAt: T,
      unitSignalAt: T - 3_000,
      liveSignalAt: T - 3_000,
      tvLiveAt: T - 3_000,
      signalSource: "tv" as const,
    };
    expect(visibleChange(before, after, T)).toBe(false);
  });

  it("o 'venha agora' do giro avisa", () => {
    const before = freeze(dayWith(["ana"], { lastSweepAt: T - 5_000 }));
    const after = { ...before, lastSweepAt: T, comeNow: [{ itemId: "ana", queueId: "care" as const, at: T }] };
    expect(visibleChange(before, after, T)).toBe(true);
  });

  it("uma queda que o giro abre avisa (a tela mostra o modo manual)", () => {
    const before = freeze(dayWith(["ana"]));
    expect(visibleChange(before, { ...before, outages: [{ start: T - 60_000, end: null }] }, T)).toBe(true);
  });

  it("o giro que percebe o sinal parado avisa: quem está atrasado passa a 'em contingência' na tela", () => {
    const sweep = { liveSignalAt: T - 50_000, signalSource: "tv" as const };
    const before = freeze(dayWith(["ana"], { ...sweep, lastSweepAt: T - 5_000, unitSignalAt: T - 50_000 }));
    const after = { ...before, lastSweepAt: T, unitSignalAt: T - 50_000 };
    expect(visibleChange(before, after, T)).toBe(true);
  });

  it("o prazo que vence entre dois giros avisa: a tela passa a mostrar o atraso sem nada gravado", () => {
    // João recebeu o "venha agora" e o prazo (30 min) vence às T - 2 s; Ana ainda está na frente (UN3: "overdue").
    const config = { ...dayWith([]).config, arrivalDeadlineMin: 30 };
    const notified = alreadyNotified(dayWith(["ana", "joao"], { config }), "joao", T - 30 * 60_000 - 2_000);
    const before = freeze({ ...notified, lastSweepAt: T - 5_000 });
    expect(visibleChange(before, { ...before, lastSweepAt: T }, T)).toBe(true);
  });

  it("o giro seguinte, sem nada vencendo, não avisa de novo", () => {
    const config = { ...dayWith([]).config, arrivalDeadlineMin: 30 };
    const notified = alreadyNotified(dayWith(["ana", "joao"], { config }), "joao", T - 30 * 60_000 - 7_000);
    const before = freeze({ ...notified, lastSweepAt: T - 5_000 });
    expect(visibleChange(before, { ...before, lastSweepAt: T }, T)).toBe(false);
  });
});

describe("recursos: o que o giro guarda a cada 5 s fica fora do dia (o dia só é regravado quando muda)", () => {
  const day = dayWith(["ana"], { lastSweepAt: T, unitSignalAt: T - 3_000, liveSignalAt: T - 3_000 });

  it("separa a hora do giro e o sinal do resto do dia", () => {
    const { visible, bookkeeping } = splitDay(day);
    expect(bookkeeping).toEqual({ lastSweepAt: T, unitSignalAt: T - 3_000, liveSignalAt: T - 3_000 });
    expect(visible).not.toHaveProperty("lastSweepAt");
    expect(visible).not.toHaveProperty("unitSignalAt");
    expect({ ...visible, ...bookkeeping }).toEqual(day);
  });
});
