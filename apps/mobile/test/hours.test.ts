import { localToInstant, type SpecialDate, type UnitHours } from "@fila-saude/domain";
import { describe, expect, it } from "vitest";
import { hoursCard, hoursLines } from "../src/lib/hours";

const TZ = "America/Sao_Paulo";
const at = (local: string) => localToInstant(local, TZ);
const weekdays = (intervals: { opens: string; closes: string }[]) =>
  Object.fromEntries(["1", "2", "3", "4", "5"].map((d) => [d, intervals]));
const date = (partial: Partial<SpecialDate>): SpecialDate => ({
  name: "x",
  start: "",
  end: "",
  open: false,
  repeat: "none",
  until: null,
  ...partial,
});

const ubsCentro: UnitHours = {
  timeZone: TZ,
  alwaysOpen: false,
  time: weekdays([
    { opens: "07:00", closes: "12:00" },
    { opens: "13:00", closes: "17:00" },
  ]),
  specialDates: [
    date({ name: "Véspera de Natal", start: "2026-12-24T12:00", end: "2026-12-24T17:00" }),
    date({ name: "Natal", start: "2025-12-25T00:00", end: "2025-12-26T00:00", repeat: "yearly" }),
  ],
};
const vilaNova: UnitHours = {
  timeZone: TZ,
  alwaysOpen: false,
  time: weekdays([{ opens: "07:00", closes: "17:00" }]),
  specialDates: [
    date({ name: "Plantão", start: "2027-01-01T19:00", end: "2027-01-04T07:00", open: true, repeat: "weekly" }),
  ],
};
const upaNorte: UnitHours = {
  timeZone: TZ,
  alwaysOpen: true,
  time: {},
  specialDates: [date({ name: "Dedetização", start: "2027-01-15T08:00", end: "2027-01-15T12:00" })],
};
const ubsRural: UnitHours = {
  ...ubsCentro,
  specialDates: [date({ name: "Recesso", start: "2026-12-20T00:00", end: "2027-01-05T00:00" })],
};

describe("RN-HOR-07, 21 e tela 7: o cartão da unidade", () => {
  it("aberta, fecha no mesmo dia: 'fecha às 12:00'", () => {
    expect(hoursCard(ubsCentro, at("2026-12-24T10:00"))).toEqual({
      openNow: true,
      status: "aberta agora",
      detail: "fecha às 12:00",
    });
  });
  it("fechada, abre outro dia: 'abre seg, 28, às 07:00'", () => {
    expect(hoursCard(ubsCentro, at("2026-12-24T20:00"))).toEqual({
      openNow: false,
      status: "fechada agora",
      detail: "abre seg, 28, às 07:00",
    });
  });
  it("fechada, abre ainda hoje: 'abre às 13:00'", () => {
    expect(hoursCard(ubsCentro, at("2026-12-28T12:30"))).toEqual({
      openNow: false,
      status: "fechada agora",
      detail: "abre às 13:00",
    });
  });
  it("3c: o plantão junta os períodos que se encostam e diz quando a porta fecha de fato", () => {
    expect(hoursCard(vilaNova, at("2027-01-09T15:00"))).toEqual({
      openNow: true,
      status: "aberta agora",
      detail: "fecha seg, 11, às 17:00",
    });
  });
  it("a unidade 24 h: 'aberta 24 horas', mesmo com uma data fechada daqui a mais de 24 h", () => {
    expect(hoursCard(upaNorte, at("2027-01-14T07:59"))).toEqual({
      openNow: true,
      status: "aberta agora",
      detail: "aberta 24 horas",
    });
  });
  it("2026-12-10: a unidade 24 h que fecha nas próximas 24 h diz quando, mesmo em outro dia", () => {
    expect(hoursCard(upaNorte, at("2027-01-14T08:01"))).toEqual({
      openNow: true,
      status: "aberta agora",
      detail: "fecha sex, 15, às 08:00",
    });
    const natal = {
      ...upaNorte,
      specialDates: [date({ name: "Natal", start: "2026-12-25T00:00", end: "2026-12-26T00:00" })],
    };
    expect(hoursCard(natal, at("2026-12-24T23:00")).detail).toBe("fecha sex, 25, às 00:00");
  });
  it("a unidade 24 h que fecha ainda hoje diz a hora", () => {
    expect(hoursCard(upaNorte, at("2027-01-15T07:00"))).toEqual({
      openNow: true,
      status: "aberta agora",
      detail: "fecha às 08:00",
    });
  });
  it("texto 4: sem abertura nos 7 dias", () => {
    expect(hoursCard(ubsRural, at("2026-12-24T10:00"))).toEqual({
      openNow: false,
      status: "fechada agora",
      detail: "não abre nos próximos 7 dias",
    });
  });
});

describe("RN-HOR-07, 21, decisão 3, 3b e texto 8: os próximos 7 dias", () => {
  it("tela 7: a véspera e o Natal mostram o nome da data; o resto segue a grade", () => {
    expect(hoursLines(ubsCentro, at("2026-12-24T10:00"))).toEqual([
      { label: "hoje", hours: "07:00 às 12:00", note: "Véspera de Natal", today: true, different: true },
      { label: "sex, 25", hours: "fechada", note: "Natal", today: false, different: true },
      { label: "sáb, 26", hours: "fechada", note: null, today: false, different: false },
      { label: "dom, 27", hours: "fechada", note: null, today: false, different: false },
      ...["seg, 28", "ter, 29", "qua, 30"].map((label) => ({
        label,
        hours: "07:00 às 12:00 e 13:00 às 17:00",
        note: null,
        today: false,
        different: false,
      })),
    ]);
  });
  it("decisão 3: o plantão inteiro numa linha só, sem linha para o sábado e o domingo", () => {
    const lines = hoursLines(vilaNova, at("2027-01-07T10:00"));
    expect(lines.map((l) => [l.label, l.hours])).toEqual([
      ["hoje", "07:00 às 17:00"],
      ["sex, 08", "07:00 às 17:00"],
      [null, "de sex, 08, às 19:00 até seg, 11, às 07:00"],
      ["seg, 11", "07:00 às 17:00"],
      ["ter, 12", "07:00 às 17:00"],
      ["qua, 13", "07:00 às 17:00"],
    ]);
    expect(lines[2]).toMatchObject({ note: "Plantão", different: true, today: false });
  });
  it("3b: o plantão que já começou mostra só o fim, e é a linha de hoje", () => {
    expect(hoursLines(vilaNova, at("2027-01-09T15:00"))[0]).toEqual({
      label: null,
      hours: "até seg, 11, às 07:00",
      note: "Plantão",
      today: true,
      different: true,
    });
  });
  it("texto 8: a unidade 24 h diz 'aberta o dia todo' e o que fecha num dia", () => {
    const lines = hoursLines(upaNorte, at("2027-01-14T10:00"));
    expect(lines[0]).toMatchObject({ label: "hoje", hours: "aberta o dia todo", note: null });
    expect(lines[1]).toEqual({
      label: "sex, 15",
      hours: "fechada das 08:00 às 12:00",
      note: "Dedetização",
      today: false,
      different: true,
    });
    expect(lines).toHaveLength(7);
  });
  it("2026-12-10: a unidade 24 h com o dia inteiro fechado diz só 'fechada'", () => {
    const natal = {
      ...upaNorte,
      specialDates: [date({ name: "Natal", start: "2026-12-25T00:00", end: "2026-12-26T00:00" })],
    };
    expect(hoursLines(natal, at("2026-12-24T10:00"))[1]).toEqual({
      label: "sex, 25",
      hours: "fechada",
      note: "Natal",
      today: false,
      different: true,
    });
  });
  it("recesso: todos os dias 'fechada', com o nome", () => {
    const lines = hoursLines(ubsRural, at("2026-12-24T10:00"));
    expect(lines.every((l) => l.hours === "fechada" && l.note === "Recesso")).toBe(true);
    expect(lines).toHaveLength(7);
  });
});
