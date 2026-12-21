import { describe, expect, it } from "vitest";
import { addDays, calendarBlocks, dayLabel, hourRange, nowMinutes, weekOf, weekTitle } from "@/lib/calendar";

const TZ = "America/Sao_Paulo";
// 07:00 em São Paulo é 10:00 UTC.
const band = (day: string, from: string, to: string) => ({
  start: `${day}T${String(Number(from.slice(0, 2)) + 3).padStart(2, "0")}:${from.slice(3)}:00Z`,
  end: `${day}T${String(Number(to.slice(0, 2)) + 3).padStart(2, "0")}:${to.slice(3)}:00Z`,
});

describe("a semana da agenda", () => {
  it("vai de domingo a sábado e anda de 7 em 7 dias", () => {
    expect(weekOf("2026-12-23")).toEqual([
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
    ]);
    expect(addDays("2026-12-30", 7)).toBe("2027-01-06");
    expect(dayLabel("2026-12-21")).toEqual({ weekday: "seg.", date: 21 });
  });

  it("o título junta o mês e o ano quando a semana não muda de mês", () => {
    expect(weekTitle(weekOf("2026-12-23"))).toBe("20 – 26 de dez. de 2026");
    expect(weekTitle(weekOf("2026-11-30"))).toBe("29 de nov. – 5 de dez. de 2026");
    expect(weekTitle(weekOf("2026-12-31"))).toBe("27 de dez. de 2026 – 2 de jan. de 2027");
  });
});

describe("os blocos da agenda", () => {
  const days = weekOf("2026-12-21");

  it("cada faixa vira um bloco no seu dia; o almoço fica vazio", () => {
    const b = calendarBlocks(
      [{ id: "a", bands: [band("2026-12-21", "07:00", "12:00"), band("2026-12-21", "13:00", "17:00")] }],
      days,
      TZ,
    );
    expect(b.get("2026-12-21")).toEqual([
      { id: "a", start: 420, end: 720, lane: 0, lanes: 1 },
      { id: "a", start: 780, end: 1020, lane: 0, lanes: 1 },
    ]);
    expect(b.get("2026-12-22")).toEqual([]);
  });

  it("sessões que se cruzam dividem a largura; a que vem depois do cruzamento volta a ocupar tudo", () => {
    const b = calendarBlocks(
      [
        { id: "a", bands: [band("2026-12-21", "07:00", "11:00")] },
        { id: "b", bands: [band("2026-12-21", "08:00", "10:00")] },
        { id: "c", bands: [band("2026-12-21", "14:00", "16:00")] },
      ],
      days,
      TZ,
    );
    expect(b.get("2026-12-21")?.map((x) => [x.id, x.lane, x.lanes])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 1],
    ]);
  });

  it("as horas vão das 7h às 19h, ou mais se uma sessão sai disso", () => {
    const empty = calendarBlocks([], days, TZ);
    expect(hourRange(empty)).toEqual({ first: 7, last: 19 });
    const late = calendarBlocks([{ id: "a", bands: [band("2026-12-21", "06:00", "20:30")] }], days, TZ);
    expect(hourRange(late)).toEqual({ first: 6, last: 21 });
  });
});

it("agora, em minutos no fuso da unidade", () => {
  expect(nowMinutes(TZ, Date.parse("2026-12-21T17:45:00Z"))).toBe(14 * 60 + 45);
});
