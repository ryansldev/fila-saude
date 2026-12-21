import { describe, expect, it } from "vitest";
import { lane, notice, toDuration, toHour, toMinutes } from "@/lib/home-morning";

describe("a manhã de exemplo da página inicial", () => {
  it("lê e escreve as horas no jeito da página", () => {
    expect(toMinutes("9h50")).toBe(590);
    expect(toMinutes("7h")).toBe(420);
    expect(toHour(425)).toBe("7h05");
    expect(toHour(540)).toBe("9h");
  });

  it("escreve a espera em minutos ou em horas", () => {
    expect(toDuration(12)).toBe("12 min");
    expect(toDuration(170)).toBe("2h50");
    expect(toDuration(120)).toBe("2h");
  });

  it("RN-ETA-03: com prazo de 30 min e a vez às 9h50, o aviso sai às 9h20 e pede chegar até 9h50", () => {
    expect(notice("9h50", 30)).toEqual({ sendsAt: "9h20", arriveBy: "9h50" });
  });

  it("um prazo maior manda o aviso mais cedo, e a hora de chegar não muda", () => {
    expect(notice("9h50", 60)).toEqual({ sendsAt: "8h50", arriveBy: "9h50" });
    expect(notice("9h50", 15)).toEqual({ sendsAt: "9h35", arriveBy: "9h50" });
  });

  it("põe cada trecho na régua da manhã", () => {
    expect(
      lane(
        [
          { from: "7h", to: "8h" },
          { from: "9h", to: "10h" },
        ],
        "7h",
        "11h",
      ),
    ).toEqual([
      { left: 0, width: 25 },
      { left: 50, width: 25 },
    ]);
  });
});
