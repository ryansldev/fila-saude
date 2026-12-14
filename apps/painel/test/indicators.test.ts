import { describe, expect, it } from "vitest";
import {
  bucketLabel,
  cardValue,
  change,
  outcomes,
  type PRESETS,
  periodErrors,
  periodFromQuery,
  periodLabel,
  presetRange,
  rate,
  reading,
  versus,
} from "@/lib/indicators";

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
    const q = (search: string) => {
      const params = new URLSearchParams(search);
      return periodFromQuery((k) => params.get(k), TODAY);
    };
    expect(q("")).toEqual({ choice: "ultimos-7-dias", period: { from: "2026-12-10", to: TODAY } });
    expect(q("periodo=semana-que-vem").choice).toBe("ultimos-7-dias");
    expect(q("periodo=este-mes")).toEqual({ choice: "este-mes", period: { from: "2026-12-01", to: TODAY } });
  });

  it("personalizado vem com as datas do endereço; datas inválidas abrem nos últimos 7 dias", () => {
    const q = (search: string) => {
      const params = new URLSearchParams(search);
      return periodFromQuery((k) => params.get(k), TODAY);
    };
    expect(q("periodo=personalizado&de=2026-03-01&ate=2026-03-15")).toEqual({
      choice: "personalizado",
      period: { from: "2026-03-01", to: "2026-03-15" },
    });
    expect(q("periodo=personalizado&de=2026-03-15&ate=2026-03-01").choice).toBe("ultimos-7-dias");
    expect(q("periodo=personalizado&de=2026-02-30&ate=2026-03-01").choice).toBe("ultimos-7-dias");
    expect(q("periodo=personalizado").choice).toBe("ultimos-7-dias");
    expect(q("periodo=personalizado&de=2027-01-01&ate=2027-03-01").choice).toBe("ultimos-7-dias");
  });

  it("os erros do período à mão ficam no campo certo", () => {
    expect(periodErrors({ from: "2026-03-01", to: "2026-03-15" }, TODAY)).toEqual({});
    expect(periodErrors({ from: "2026-03-02", to: "2026-03-01" }, TODAY)).toEqual({ to: "O início vem depois do fim" });
    expect(periodErrors({ from: "2024-01-01", to: "2025-01-01" }, TODAY)).toEqual({ to: "Escolha até 366 dias" });
    expect(periodErrors({ from: "", to: "2026-03-01" }, TODAY).from).toBeDefined();
    expect(periodErrors({ from: "2026-12-10", to: "2026-12-20" }, TODAY)).toEqual({ to: "Escolha até hoje" });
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

describe("tendência e frase de leitura (IND-03)", () => {
  const t = (p: Partial<Record<string, number>>, averageMin: number | null) => ({
    people: {
      entered: 0,
      attended: 0,
      noShows: 0,
      cancelled: 0,
      reassigned: 0,
      otherExits: 0,
      inQueue: 0,
      viaApp: 0,
      ...p,
    },
    wait: { averageMin, calledFromHome: 0 },
  });

  it("o número de cada cartão numa faixa; a faixa sem ninguém fica sem medida", () => {
    const busy = t({ entered: 10, attended: 8, cancelled: 1, noShows: 2 }, 22);
    expect([
      cardValue(busy, "wait"),
      cardValue(busy, "attended"),
      cardValue(busy, "cancelled"),
      cardValue(busy, "noShows"),
    ]).toEqual([22, 8, 10, 20]);
    expect(cardValue(t({}, null), "cancelled")).toBeNull();
    expect(cardValue(t({}, null), "attended")).toBe(0);
  });

  it("o nome de cada faixa", () => {
    expect(bucketLabel("07", "hour")).toBe("07h");
    expect(bucketLabel("2026-12-04", "day")).toBe("4/12");
    expect(bucketLabel("2026-12-07", "week")).toBe("semana de 7/12");
    expect(bucketLabel("2026-03", "month")).toBe("mar. de 2026");
  });

  it("a frase diz para onde o número foi, com a medida de cada cartão", () => {
    expect(reading("wait", 14, 20, false)).toBe("A espera caiu 6 min em relação ao período anterior.");
    expect(reading("attended", 120, 100, false)).toBe("Os atendimentos subiram 20% em relação ao período anterior.");
    expect(reading("cancelled", 9, 12, true)).toBe(
      "A desistência caiu 3 pontos em relação ao mesmo dia da semana passada.",
    );
    expect(reading("noShows", 5, 5, false)).toBe("As faltas não mudaram em relação ao período anterior.");
  });

  it("sem base para comparar, sem frase", () => {
    expect(reading("wait", null, 10, false)).toBeNull();
    expect(reading("attended", 5, 0, false)).toBeNull();
  });
});

describe("comparação e desfecho (IND-03, IND-05)", () => {
  it("um dia compara com o mesmo dia da semana passada; um período, com as datas do anterior", () => {
    expect(versus({ from: "2026-12-14", to: "2026-12-14", previousFrom: "2026-12-07", previousTo: "2026-12-07" })).toBe(
      "que no mesmo dia da semana passada",
    );
    expect(versus({ from: "2026-12-08", to: "2026-12-14", previousFrom: "2026-12-01", previousTo: "2026-12-07" })).toBe(
      "que em 1 de dez. a 7 de dez.",
    );
  });

  it("desfecho só com o que teve alguém, somando quem entrou", () => {
    const p = {
      entered: 8,
      attended: 5,
      noShows: 1,
      cancelled: 2,
      reassigned: 0,
      otherExits: 0,
      inQueue: 0,
      viaApp: 3,
    };
    const list = outcomes(p);
    expect(list.map((o) => o.label)).toEqual(["Atendidos", "Faltas", "Desistências"]);
    expect(list.reduce((n, o) => n + o.count, 0)).toBe(8);
    expect(list[0]).toMatchObject({ count: 5, pct: "62,5%" });
    expect(outcomes({ ...p, entered: 0, attended: 0, noShows: 0, cancelled: 0 })).toEqual([]);
  });
});
