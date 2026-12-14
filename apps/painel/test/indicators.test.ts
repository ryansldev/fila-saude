import { describe, expect, it } from "vitest";
import { change, type PRESETS, periodFromQuery, periodLabel, presetRange, rate } from "@/lib/indicators";

const TODAY = "2026-12-16"; // quarta-feira

describe("atalhos de período", () => {
  it("cada atalho vira as datas certas, com hoje no fim", () => {
    const r = (id: string) => presetRange(id as (typeof PRESETS)[number]["id"], TODAY);
    expect(r("hoje")).toEqual({ from: TODAY, to: TODAY });
    expect(r("ontem")).toEqual({ from: "2026-12-15", to: "2026-12-15" });
    expect(r("esta-semana")).toEqual({ from: "2026-12-14", to: TODAY });
    expect(r("ultimos-7-dias")).toEqual({ from: "2026-12-10", to: TODAY });
    expect(r("este-mes")).toEqual({ from: "2026-12-01", to: TODAY });
    expect(r("mes-passado")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(r("ultimos-90-dias")).toEqual({ from: "2026-09-18", to: TODAY });
    expect(r("este-ano")).toEqual({ from: "2026-01-01", to: TODAY });
  });

  it("mês passado em janeiro é dezembro do ano anterior; esta semana numa segunda é só ela", () => {
    expect(presetRange("mes-passado", "2027-01-10")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(presetRange("esta-semana", "2026-12-14")).toEqual({ from: "2026-12-14", to: "2026-12-14" });
  });

  it("o endereço sem atalho, ou com um que não existe, abre nos últimos 7 dias", () => {
    expect(periodFromQuery(null)).toBe("ultimos-7-dias");
    expect(periodFromQuery("semana-que-vem")).toBe("ultimos-7-dias");
    expect(periodFromQuery("este-mes")).toBe("este-mes");
  });

  it("o rótulo das datas: um dia só ou o intervalo, com o ano só quando muda", () => {
    expect(periodLabel({ from: TODAY, to: TODAY })).toBe("16 de dez.");
    expect(periodLabel({ from: "2026-12-10", to: TODAY })).toBe("10 de dez. a 16 de dez.");
    expect(periodLabel({ from: "2025-12-01", to: "2026-01-31" })).toBe("1 de dez. de 2025 a 31 de jan. de 2026");
  });
});

describe("porcentagens e variação", () => {
  it("a porcentagem é sobre quem entrou; sem ninguém, sem medida", () => {
    expect(rate(1, 8)).toBe(13);
    expect(rate(0, 0)).toBeNull();
  });

  it("espera: a diferença em minutos; subir é ruim", () => {
    expect(change(20, 14, "wait")).toEqual({ text: "+6 min", tone: "bad" });
    expect(change(10, 14, "wait")).toEqual({ text: "−4 min", tone: "good" });
  });

  it("atendidos: a variação em %; subir é bom", () => {
    expect(change(120, 100, "count")).toEqual({ text: "+20%", tone: "good" });
    expect(change(80, 100, "count")).toEqual({ text: "−20%", tone: "bad" });
  });

  it("desistência e falta: a diferença em pontos percentuais; subir é ruim", () => {
    expect(change(12, 9, "rate")).toEqual({ text: "+3 p.p.", tone: "bad" });
  });

  it("igual é neutro; sem medida em um dos lados, ou atendidos sem base, não há variação", () => {
    expect(change(14, 14, "wait")).toEqual({ text: "igual", tone: "neutral" });
    expect(change(null, 14, "wait")).toBeNull();
    expect(change(14, null, "rate")).toBeNull();
    expect(change(5, 0, "count")).toBeNull();
  });
});
