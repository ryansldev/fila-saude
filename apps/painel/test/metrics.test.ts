import { describe, expect, it } from "vitest";
import { appShare, dayLabel, outcomes, shiftDay, waitingNowText } from "@/lib/metrics";

const people = {
  entered: 14,
  attended: 10,
  noShows: 2,
  cancelled: 1,
  reassigned: 0,
  otherExits: 0,
  inQueue: 1,
  viaApp: 6,
};

describe("resumo do dia (AD-095)", () => {
  it("os desfechos que aconteceram, na ordem da legenda, com singular e plural; a soma fecha com quem entrou", () => {
    const list = outcomes(people);
    expect(list.map((o) => [o.key, o.count, o.label])).toEqual([
      ["attended", 10, "atendidos"],
      ["inQueue", 1, "na fila"],
      ["noShows", 2, "faltas"],
      ["cancelled", 1, "desistência"],
    ]);
    expect(list.reduce((a, o) => a + o.count, 0)).toBe(people.entered);
  });

  it("a parte que entrou pelo app, em %; sem ninguém, nada", () => {
    expect(appShare(people)).toBe(43);
    expect(appShare({ ...people, entered: 0, viaApp: 0 })).toBeNull();
  });

  it("o dia em palavras: hoje, ontem ou o dia da semana; o ano só quando não é o de hoje", () => {
    expect(dayLabel("2026-12-14", "2026-12-14")).toBe("hoje, 14 de dezembro");
    expect(dayLabel("2026-12-13", "2026-12-14")).toBe("ontem, 13 de dezembro");
    expect(dayLabel("2026-12-11", "2026-12-14")).toBe("sexta-feira, 11 de dezembro");
    expect(dayLabel("2025-12-31", "2026-01-01")).toBe("ontem, 31 de dezembro de 2025");
  });

  it("anda um dia para trás ou para a frente, virando o mês e o ano", () => {
    expect(shiftDay("2026-12-01", -1)).toBe("2026-11-30");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("quem espera agora no dia aberto", () => {
    expect(waitingNowText({ count: 8, oldestMin: 40 })).toBe("8 esperando agora, a mais antiga há 40 min");
    expect(waitingNowText({ count: 1, oldestMin: 5 })).toBe("1 esperando agora, há 5 min");
    expect(waitingNowText({ count: 0, oldestMin: null })).toBe("ninguém esperando agora");
  });
});
