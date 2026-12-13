import { describe, expect, it } from "vitest";
import {
  SPECIAL_DATES_STORED_MAX,
  specialDateSchema,
  unitEditSchema,
  unitInputSchema,
  unitKindSchema,
  unitSchema,
} from "../unit.ts";

const unit = {
  name: "Unidade Mista São José",
  kind: "mixed",
  address: { postalCode: "01001-000", street: "Rua A", number: "1", neighborhood: "Centro" },
  timeZone: "America/Sao_Paulo",
  time: { "1": [{ opens: "07:00", closes: "19:00" }] },
};

// O plantão da tela 5: sex 19:00 até seg 07:00, aberta, toda semana.
const onCall = {
  name: "Plantão",
  start: "2026-12-25T19:00",
  end: "2026-12-28T07:00",
  open: true,
  repeat: "weekly",
  until: null,
};

const issues = (v: unknown) => specialDateSchema.safeParse(v).error?.issues ?? [];
const messageAt = (v: unknown, field: string) => issues(v).find((i) => i.path[0] === field)?.message;

describe("RN-HOR-01: unidade mista e 24 horas", () => {
  it("o tipo aceita a unidade mista", () => {
    expect(unitKindSchema.options).toEqual(["ubs", "polyclinic", "mixed", "upa"]);
    expect(unitInputSchema.safeParse(unit).success).toBe(true);
  });
  it("B1: a unidade tem aberta 24 horas e as datas especiais", () => {
    const r = unitInputSchema.safeParse({ ...unit, alwaysOpen: true, specialDates: [onCall] });
    expect(r.success && r.data.alwaysOpen).toBe(true);
    expect(r.success && r.data.specialDates).toEqual([onCall]);
    const read = unitSchema.safeParse({ ...unit, id: "6f1c1f0e-8f0a-4b5e-9d0e-1c2b3a4d5e6f", config: {} });
    expect(read.success).toBe(false);
  });
  it("B6-a: o dia aceita até 4 intervalos, e o 5º é recusado", () => {
    const day = ["07:00", "09:00", "11:00", "13:00", "15:00"].map((opens, k) => ({
      opens,
      closes: `${String(8 + 2 * k).padStart(2, "0")}:00`,
    }));
    expect(unitInputSchema.safeParse({ ...unit, time: { "1": day.slice(0, 4) } }).success).toBe(true);
    expect(unitInputSchema.safeParse({ ...unit, time: { "1": day } }).success).toBe(false);
  });
});

describe("RN-HOR-03: o total guardado tem um teto, contra o abuso", () => {
  it("até 1000 datas guardadas (as que já passaram contam); a 1001ª é recusada", () => {
    const many = (n: number) => Array.from({ length: n }, () => ({ ...onCall, repeat: "none" }));
    expect(SPECIAL_DATES_STORED_MAX).toBe(1000);
    expect(unitEditSchema.safeParse({ specialDates: many(1000) }).success).toBe(true);
    expect(unitEditSchema.safeParse({ specialDates: many(1001) }).success).toBe(false);
  });
});

describe("RN-HOR-03: data especial", () => {
  it("B1: começa e termina com data e hora, aberta ou fechada, e pode repetir", () => {
    expect(specialDateSchema.safeParse(onCall).success).toBe(true);
    expect(specialDateSchema.safeParse({ ...onCall, open: false }).success).toBe(true);
    expect(specialDateSchema.safeParse({ ...onCall, start: "2026-12-25" }).success).toBe(false);
    expect(specialDateSchema.safeParse({ ...onCall, end: "2026-02-30T07:00" }).success).toBe(false);
  });
  it("D1-b: repete tem as 5 opções", () => {
    for (const repeat of ["none", "weekly", "biweekly", "monthly", "yearly"])
      expect(specialDateSchema.safeParse({ ...onCall, repeat }).success).toBe(true);
    expect(specialDateSchema.safeParse({ ...onCall, repeat: "daily" }).success).toBe(false);
  });
  it("D2-a: o Até é opcional (sempre) ou uma data", () => {
    const { until: _until, ...withoutUntil } = onCall;
    expect(specialDateSchema.safeParse(withoutUntil).success).toBe(true);
    expect(specialDateSchema.safeParse({ ...onCall, until: "2027-06-30" }).success).toBe(true);
    expect(specialDateSchema.safeParse({ ...onCall, until: "30/06/2027" }).success).toBe(false);
  });
  it("B6-a: o nome tem de 1 a 40 letras", () => {
    expect(specialDateSchema.safeParse({ ...onCall, name: "a".repeat(40) }).success).toBe(true);
    expect(specialDateSchema.safeParse({ ...onCall, name: "a".repeat(41) }).success).toBe(false);
    expect(specialDateSchema.safeParse({ ...onCall, name: "   " }).success).toBe(false);
  });
  it("E1-b: o fim antes do começo, ou igual, é recusado com o texto aprovado", () => {
    const at = (end: string) => ({ ...onCall, start: "2026-12-24T13:00", end, repeat: "none" });
    expect(messageAt(at("2026-12-24T12:00"), "end")).toBe("O fim precisa ser depois do começo.");
    expect(messageAt(at("2026-12-24T13:00"), "end")).toBe("O fim precisa ser depois do começo.");
    expect(issues(at("2026-12-24T13:01"))).toEqual([]);
  });
  it("D3-a: o período vai até 31 dias; um minuto a mais é recusado", () => {
    const at = (end: string) => ({ ...onCall, start: "2027-01-05T17:00", end, repeat: "none" });
    expect(issues(at("2027-02-05T17:00"))).toEqual([]);
    expect(messageAt(at("2027-02-05T17:01"), "end")).toBe("Um período vai até 31 dias.");
  });
  it("B3-a: todo ano em 29/02 é recusado; as outras repetições em 29/02 valem", () => {
    const leap = { ...onCall, start: "2028-02-29T08:00", end: "2028-02-29T12:00" };
    expect(messageAt({ ...leap, repeat: "yearly" }, "repeat")).toBe(
      "29/02 só existe em ano bissexto. Escolha 28/02 ou 01/03 para repetir todo ano.",
    );
    expect(issues({ ...leap, repeat: "none" })).toEqual([]);
    expect(issues({ ...leap, repeat: "weekly" })).toEqual([]);
    expect(issues({ ...onCall, start: "2028-02-28T08:00", end: "2028-02-28T12:00", repeat: "yearly" })).toEqual([]);
  });
  it('texto 6: o "Até" antes do dia do começo é recusado; o próprio dia vale', () => {
    const repeats = { ...onCall, start: "2027-01-15T08:00", end: "2027-01-15T12:00" };
    expect(messageAt({ ...repeats, until: "2027-01-10" }, "until")).toBe('O "Até" precisa ser depois do começo.');
    expect(messageAt({ ...repeats, until: "2027-01-14" }, "until")).toBe('O "Até" precisa ser depois do começo.');
    expect(issues({ ...repeats, until: "2027-01-15" })).toEqual([]);
  });
});
