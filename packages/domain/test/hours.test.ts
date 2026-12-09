import { describe, expect, it } from "vitest";
import {
  expandSpecialDate,
  replacedSpecialDates,
  SPECIAL_DATES_LIMIT,
  type SpecialDate,
  specialDateAt,
  specialDateGoneAt,
  visibleSpecialDates,
} from "../src/hours.ts";
import { instantToLocal, localToInstant } from "../src/time.ts";

const SP = "America/Sao_Paulo";
const at = (local: string) => localToInstant(local, SP);
const local = (instant: number) => instantToLocal(instant, SP);

const date = (partial: Partial<SpecialDate> = {}): SpecialDate => ({
  name: "Plantão",
  start: "2026-12-25T19:00",
  end: "2026-12-28T07:00",
  open: true,
  repeat: "weekly",
  until: null,
  ...partial,
});
const christmas = date({
  name: "Natal",
  start: "2025-12-25T00:00",
  end: "2025-12-26T00:00",
  open: false,
  repeat: "yearly",
});
const periods = (d: SpecialDate, from: string, until: string) =>
  expandSpecialDate(d, { de: at(from), until: at(until) }, SP).map((p) => `${local(p.start)} ${local(p.end)}`);

describe("expandir uma data especial", () => {
  it("D1-b: toda semana, no fuso da unidade, com o fim na hora local", () => {
    expect(periods(date(), "2026-12-24T00:00", "2027-01-05T00:00")).toEqual([
      "2026-12-25T19:00 2026-12-28T07:00",
      "2027-01-01T19:00 2027-01-04T07:00",
    ]);
    const first = expandSpecialDate(date(), { de: at("2026-12-24T00:00"), until: at("2026-12-26T00:00") }, SP)[0];
    expect(first?.start).toBe(Date.parse("2026-12-25T22:00:00Z"));
  });
  it("o período que já começou antes da janela entra", () =>
    expect(periods(date(), "2026-12-27T12:00", "2026-12-28T00:00")).toEqual(["2026-12-25T19:00 2026-12-28T07:00"]));
  it("o período que acabou no começo da janela não entra", () =>
    expect(periods(date(), "2026-12-28T07:00", "2026-12-29T00:00")).toEqual([]));
  it("D1-b: a cada 2 semanas, todo mês no dia do começo, todo ano e não repete", () => {
    const short = { start: "2026-12-04T08:00", end: "2026-12-04T12:00" };
    expect(periods(date({ ...short, repeat: "biweekly" }), "2026-12-01T00:00", "2027-01-01T00:00")).toEqual([
      "2026-12-04T08:00 2026-12-04T12:00",
      "2026-12-18T08:00 2026-12-18T12:00",
    ]);
    expect(periods(date({ ...short, repeat: "monthly" }), "2026-12-01T00:00", "2027-02-28T00:00")).toEqual([
      "2026-12-04T08:00 2026-12-04T12:00",
      "2027-01-04T08:00 2027-01-04T12:00",
      "2027-02-04T08:00 2027-02-04T12:00",
    ]);
    expect(periods(christmas, "2026-01-01T00:00", "2028-01-01T00:00")).toEqual([
      "2026-12-25T00:00 2026-12-26T00:00",
      "2027-12-25T00:00 2027-12-26T00:00",
    ]);
    expect(periods(date({ ...short, repeat: "none" }), "2026-12-01T00:00", "2028-01-01T00:00")).toEqual([
      "2026-12-04T08:00 2026-12-04T12:00",
    ]);
  });
  it("D2-a: o Até inclui o próprio dia; no dia seguinte já não repete", () => {
    expect(periods(date({ until: "2027-01-01" }), "2026-12-24T00:00", "2027-02-01T00:00")).toHaveLength(2);
    expect(periods(date({ until: "2026-12-31" }), "2026-12-24T00:00", "2027-02-01T00:00")).toHaveLength(1);
  });
  it("na troca do horário de verão, o começo e o fim seguem o relógio da unidade", () => {
    // SP adiantou o relógio em 04/11/2018, 00:00.
    const dst = date({ start: "2018-11-03T19:00", end: "2018-11-05T07:00", repeat: "none" });
    const [p] = expandSpecialDate(dst, { de: at("2018-11-01T00:00"), until: at("2018-11-10T00:00") }, SP);
    expect(p?.start).toBe(Date.parse("2018-11-03T22:00:00Z"));
    expect(p?.end).toBe(Date.parse("2018-11-05T09:00:00Z"));
  });
});

describe("D4-a: qual data vale quando duas se sobrepõem", () => {
  const campaign = date({ name: "Campanha", start: "2026-12-25T08:00", end: "2026-12-25T12:00", repeat: "none" });
  it("vale a que não repete, mesmo aberta contra fechada", () => {
    expect(specialDateAt([christmas, campaign], at("2026-12-25T10:00"), SP)?.name).toBe("Campanha");
    expect(specialDateAt([campaign, christmas], at("2026-12-25T10:00"), SP)?.name).toBe("Campanha");
  });
  it("fora da sobreposição vale a que cobre o instante", () => {
    expect(specialDateAt([christmas, campaign], at("2026-12-25T12:00"), SP)?.name).toBe("Natal");
    expect(specialDateAt([christmas, campaign], at("2026-12-24T23:59"), SP)).toBeNull();
  });
  it("se as duas repetem, vale a fechada", () => {
    const openYearly = date({ ...campaign, name: "Mutirão", repeat: "yearly" });
    expect(specialDateAt([openYearly, christmas], at("2026-12-25T10:00"), SP)?.name).toBe("Natal");
  });
  it("se nenhuma repete, vale a fechada", () => {
    const closedOnce = date({ ...campaign, name: "Dedetização", open: false, end: "2026-12-25T09:00" });
    expect(specialDateAt([campaign, closedOnce], at("2026-12-25T08:30"), SP)?.name).toBe("Dedetização");
    expect(specialDateAt([campaign, closedOnce], at("2026-12-25T09:00"), SP)?.name).toBe("Campanha");
  });
});

describe("D4-b: qual data a nova substitui", () => {
  const campaign = date({ name: "Campanha", start: "2026-12-25T08:00", end: "2026-12-25T12:00", repeat: "none" });
  it("a que não repete substitui o Natal no dia dela", () =>
    expect(replacedSpecialDates(campaign, [christmas, date()], SP)).toEqual([{ date: christmas, day: "2026-12-25" }]));
  it("a nova que perde não substitui nada", () => {
    const openYearly = date({ ...campaign, name: "Mutirão", repeat: "yearly" });
    expect(replacedSpecialDates(openYearly, [christmas], SP)).toEqual([]);
  });
  it("as que só se encostam não se substituem", () => {
    const eve = date({ name: "Véspera", start: "2026-12-24T19:00", end: "2026-12-25T00:00", repeat: "none" });
    expect(replacedSpecialDates(eve, [christmas], SP)).toEqual([]);
  });
  it("entre duas que repetem, a fechada substitui a aberta no primeiro dia em que se encontram", () => {
    const closedWeekly = date({ name: "Reforma", start: "2027-01-02T08:00", end: "2027-01-02T12:00", open: false });
    expect(replacedSpecialDates(closedWeekly, [date()], SP)).toEqual([{ date: date(), day: "2027-01-02" }]);
  });
});

describe("P1-a e decisão 2: quando a data some da lista", () => {
  it("a que não repete some à meia-noite seguinte ao fim, no fuso da unidade", () => {
    const eve = date({ name: "Véspera de Natal", start: "2026-12-24T07:00", end: "2026-12-24T12:00", repeat: "none" });
    expect(local(specialDateGoneAt(eve, SP) ?? 0)).toBe("2026-12-25T00:00");
    expect(visibleSpecialDates([eve], at("2026-12-24T23:59"), SP)).toEqual([eve]);
    expect(visibleSpecialDates([eve], at("2026-12-25T00:00"), SP)).toEqual([]);
  });
  it("a que termina à meia-noite some nessa mesma meia-noite", () =>
    expect(local(specialDateGoneAt(date({ ...christmas, repeat: "none" }), SP) ?? 0)).toBe("2025-12-26T00:00"));
  it("decisão 2: a que repete some à meia-noite seguinte ao fim da última ocorrência", () => {
    const until = date({ until: "2027-01-01" });
    expect(local(specialDateGoneAt(until, SP) ?? 0)).toBe("2027-01-05T00:00");
    expect(visibleSpecialDates([until], at("2027-01-04T23:59"), SP)).toEqual([until]);
    expect(visibleSpecialDates([until], at("2027-01-05T00:00"), SP)).toEqual([]);
  });
  it("a que repete sempre nunca some", () => {
    expect(specialDateGoneAt(date(), SP)).toBeNull();
    expect(visibleSpecialDates([date()], at("2035-06-01T00:00"), SP)).toEqual([date()]);
  });
  it("B6-a: a conta das 50 é das que não sumiram", () => {
    const past = date({ start: "2026-01-02T08:00", end: "2026-01-02T12:00", repeat: "none" });
    const many = [...Array.from({ length: SPECIAL_DATES_LIMIT }, () => christmas), past];
    expect(SPECIAL_DATES_LIMIT).toBe(50);
    expect(visibleSpecialDates(many, at("2026-12-20T10:00"), SP)).toHaveLength(50);
  });
});

describe("P3-a: a lista é ordenada pela próxima ocorrência", () => {
  it("o que está acontecendo vem antes, e a repetição conta pela próxima vez, não pelo começo", () => {
    const now = at("2026-12-20T10:00");
    const onCall = date({ start: "2026-12-18T19:00", end: "2026-12-21T07:00" });
    const eve = date({ name: "Véspera de Natal", start: "2026-12-24T07:00", end: "2026-12-24T12:00", repeat: "none" });
    const newYear = date({ ...christmas, name: "Ano-Novo", start: "2025-01-01T00:00", end: "2025-01-02T00:00" });
    expect(visibleSpecialDates([newYear, christmas, eve, onCall], now, SP).map((d) => d.name)).toEqual([
      "Plantão",
      "Véspera de Natal",
      "Natal",
      "Ano-Novo",
    ]);
  });
  it("a que já acabou hoje e ainda aparece fica pela vez que passou", () => {
    const morning = date({ name: "Manhã", start: "2026-12-20T07:00", end: "2026-12-20T09:00", repeat: "none" });
    const eve = date({ name: "Véspera de Natal", start: "2026-12-24T07:00", end: "2026-12-24T12:00", repeat: "none" });
    expect(visibleSpecialDates([eve, morning], at("2026-12-20T10:00"), SP).map((d) => d.name)).toEqual([
      "Manhã",
      "Véspera de Natal",
    ]);
  });
});
