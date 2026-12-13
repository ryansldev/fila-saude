import { describe, expect, it } from "vitest";
import {
  defaultHours,
  expandSpecialDate,
  type HoursLine,
  hoursNow,
  nextSevenDays,
  replacedSpecialDates,
  replacingSpecialDates,
  SPECIAL_DATES_LIMIT,
  type SpecialDate,
  sessionFit,
  specialDateAt,
  specialDateGoneAt,
  type UnitHours,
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

describe("RN-HOR-03: expandir uma data especial", () => {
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
  it("RN-HOR-03: todo mês no dia 31 pula os meses sem esse dia (fevereiro e abril)", () => {
    const last = date({ start: "2027-01-31T08:00", end: "2027-01-31T12:00", repeat: "monthly" });
    expect(periods(last, "2027-01-01T00:00", "2027-06-01T00:00")).toEqual([
      "2027-01-31T08:00 2027-01-31T12:00",
      "2027-03-31T08:00 2027-03-31T12:00",
      "2027-05-31T08:00 2027-05-31T12:00",
    ]);
  });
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

describe("RN-HOR-03: todo mês mantém a duração nos meses curtos", () => {
  it("de 25 a 31: em fevereiro vai de 25/02 a 03/03, e em abril termina em 01/05", () => {
    const month = date({ name: "Mutirão", start: "2027-01-25T08:00", end: "2027-01-31T17:00", repeat: "monthly" });
    const periods = expandSpecialDate(month, { de: at("2027-01-01T00:00"), until: at("2027-05-01T00:00") }, SP);
    expect(periods).toEqual([
      { start: at("2027-01-25T08:00"), end: at("2027-01-31T17:00") },
      { start: at("2027-02-25T08:00"), end: at("2027-03-03T17:00") },
      { start: at("2027-03-25T08:00"), end: at("2027-03-31T17:00") },
      { start: at("2027-04-25T08:00"), end: at("2027-05-01T17:00") },
    ]);
  });
});

describe("RN-HOR-04, D4-a: qual data vale quando duas se sobrepõem", () => {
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

// "Agora" dos testes do D4-b: antes de todas as datas deles.
const BEFORE = at("2026-12-01T00:00");

describe("RN-HOR-04, D4-b: qual data a nova substitui", () => {
  const campaign = date({ name: "Campanha", start: "2026-12-25T08:00", end: "2026-12-25T12:00", repeat: "none" });
  it("a que não repete substitui o Natal no dia dela", () =>
    expect(replacedSpecialDates(campaign, [christmas, date()], SP, BEFORE)).toEqual([
      { date: christmas, day: "2026-12-25" },
    ]));
  it("a nova que perde não substitui nada", () => {
    const openYearly = date({ ...campaign, name: "Mutirão", repeat: "yearly" });
    expect(replacedSpecialDates(openYearly, [christmas], SP, BEFORE)).toEqual([]);
  });
  it("as que só se encostam não se substituem", () => {
    const eve = date({ name: "Véspera", start: "2026-12-24T19:00", end: "2026-12-25T00:00", repeat: "none" });
    expect(replacedSpecialDates(eve, [christmas], SP, BEFORE)).toEqual([]);
  });
  it("entre duas que repetem, a fechada substitui a aberta no primeiro dia em que se encontram", () => {
    const closedWeekly = date({ name: "Reforma", start: "2027-01-02T08:00", end: "2027-01-02T12:00", open: false });
    expect(replacedSpecialDates(closedWeekly, [date()], SP, BEFORE)).toEqual([{ date: date(), day: "2027-01-02" }]);
  });
});

describe('RN-HOR-04, D4-b, a nova que perde (2026-12-10, "avisa também"): quais datas vencem a nova', () => {
  const recess = date({
    name: "Recesso",
    start: "2026-12-22T00:00",
    end: "2027-01-02T00:00",
    repeat: "none",
    open: false,
  });
  it("o recesso vence o plantão no primeiro dia em que se encontram", () =>
    expect(replacingSpecialDates(date(), [recess, christmas], SP, BEFORE)).toEqual([
      { date: recess, day: "2026-12-25" },
      { date: christmas, day: "2026-12-25" },
    ]));
  it("a nova que vence não é vencida", () => {
    const campaign = date({ name: "Campanha", start: "2026-12-25T08:00", end: "2026-12-25T12:00", repeat: "none" });
    expect(replacingSpecialDates(campaign, [christmas], SP, BEFORE)).toEqual([]);
  });
  it("o Natal de anos atrás ainda vence a nova, olhando a partir do começo dela", () => {
    const party = date({ name: "Festa", start: "2030-12-25T08:00", end: "2030-12-25T12:00", repeat: "yearly" });
    expect(replacingSpecialDates(party, [christmas], SP, BEFORE)).toEqual([{ date: christmas, day: "2030-12-25" }]);
  });
  it("as que só se encostam não se vencem", () => {
    const eve = date({ name: "Véspera", start: "2026-12-24T19:00", end: "2026-12-25T00:00", repeat: "yearly" });
    expect(replacingSpecialDates(eve, [christmas], SP, BEFORE)).toEqual([]);
  });
});

describe("RN-HOR-04, D4-b: o aviso olha a partir de hoje e só para as datas que ainda aparecem", () => {
  const now = at("2026-12-10T10:00");
  const oldPlantao = date({ name: "Plantão de sábado", start: "2025-01-04T08:00", end: "2025-01-04T12:00" });
  const recess = date({
    name: "Recesso",
    start: "2026-12-26T00:00",
    end: "2026-12-27T00:00",
    repeat: "none",
    open: false,
  });
  it("a data que repete desde mais de um ano atrás ainda acha a que a vence agora", () =>
    expect(replacingSpecialDates(oldPlantao, [recess], SP, now)).toEqual([{ date: recess, day: "2026-12-26" }]));
  it("a que não repete daqui a mais de um ano também conta", () => {
    const far = date({ ...recess, start: "2028-06-03T00:00", end: "2028-06-04T00:00" });
    expect(replacingSpecialDates(oldPlantao, [far], SP, now)).toEqual([{ date: far, day: "2028-06-03" }]);
  });
  it("a data que já sumiu da lista não avisa", () => {
    const gone = date({ ...recess, start: "2025-03-01T00:00", end: "2025-03-02T00:00" });
    expect(replacingSpecialDates(oldPlantao, [gone], SP, now)).toEqual([]);
  });
});

describe("RN-HOR-05, P1-a e decisão 2: quando a data some da lista", () => {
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

describe("RN-HOR-05, P3-a: a lista é ordenada pela próxima ocorrência", () => {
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

// T3: aberta agora e os próximos 7 dias (21, decisão 3, 3b, 3c, textos 4 e 8; aberta soma, fechada tira).
const weekdays = (intervals: { opens: string; closes: string }[]) =>
  Object.fromEntries(["1", "2", "3", "4", "5"].map((d) => [d, intervals]));
const ubsCentro: UnitHours = {
  timeZone: SP,
  alwaysOpen: false,
  time: weekdays([
    { opens: "07:00", closes: "12:00" },
    { opens: "13:00", closes: "17:00" },
  ]),
  specialDates: [
    date({ name: "Véspera de Natal", start: "2026-12-24T12:00", end: "2026-12-24T17:00", open: false, repeat: "none" }),
    christmas,
  ],
};
const vilaNova: UnitHours = {
  timeZone: SP,
  alwaysOpen: false,
  time: weekdays([{ opens: "07:00", closes: "17:00" }]),
  specialDates: [date({ start: "2027-01-01T19:00", end: "2027-01-04T07:00" })],
};
const upaNorte: UnitHours = {
  timeZone: SP,
  alwaysOpen: true,
  time: {},
  specialDates: [
    date({ name: "Dedetização", start: "2027-01-15T08:00", end: "2027-01-15T12:00", open: false, repeat: "none" }),
  ],
};
const ubsRural: UnitHours = {
  ...ubsCentro,
  specialDates: [
    date({ name: "Recesso", start: "2026-12-20T00:00", end: "2027-01-11T00:00", open: false, repeat: "none" }),
  ],
};
const clock = (periods: { start: number; end: number }[]) =>
  periods.map((p) => `${local(p.start).slice(11)}-${local(p.end).slice(11)}`);
const describeLine = (l: HoursLine) =>
  l.kind === "day"
    ? `${l.day} ${l.allDay ? "o dia todo" : clock(l.open).join(" ") || "fechada"}${l.names.length ? ` [${l.names.join(", ")}]` : ""}`
    : `${l.started ? "até" : `de ${local(l.start)}`} ${local(l.end)} [${l.name}]`;
const week = (unit: UnitHours, now: string) => nextSevenDays(unit, at(now)).map(describeLine);

describe("RN-HOR-07: aberta agora, quando fecha e quando abre", () => {
  it("21: aberta agora, fecha às 12:00 na véspera de Natal (a fechada tira a tarde)", () => {
    expect(hoursNow(ubsCentro, at("2026-12-24T10:00"))).toEqual({
      openNow: true,
      closesAt: at("2026-12-24T12:00"),
      opensAt: null,
    });
  });
  it("os dois lados do fechamento: 11:59 aberta, 12:00 fechada", () => {
    expect(hoursNow(ubsCentro, at("2026-12-24T11:59")).openNow).toBe(true);
    expect(hoursNow(ubsCentro, at("2026-12-24T12:00")).openNow).toBe(false);
  });
  it("fechada às 20:00 da véspera: abre seg, 28, às 07:00 (Natal e fim de semana fechados)", () => {
    expect(hoursNow(ubsCentro, at("2026-12-24T20:00"))).toEqual({
      openNow: false,
      closesAt: null,
      opensAt: at("2026-12-28T07:00"),
    });
  });
  it("3c: no plantão, fecha quando a porta fecha de fato, juntando o plantão e a segunda", () => {
    expect(hoursNow(vilaNova, at("2027-01-09T15:00"))).toEqual({
      openNow: true,
      closesAt: at("2027-01-11T17:00"),
      opensAt: null,
    });
  });
  it("aberta soma: a data aberta abre a unidade num sábado fechado", () => {
    const campaign = date({ name: "Vacina", start: "2027-01-09T08:00", end: "2027-01-09T12:00", repeat: "none" });
    const unit = { ...ubsCentro, specialDates: [campaign] };
    expect(hoursNow(unit, at("2027-01-09T07:59")).opensAt).toBe(at("2027-01-09T08:00"));
    expect(hoursNow(unit, at("2027-01-09T08:00"))).toEqual({
      openNow: true,
      closesAt: at("2027-01-09T12:00"),
      opensAt: null,
    });
  });
  it("D4-a: entre duas datas, a que não repete vence também no horário", () => {
    const campaign = date({ name: "Vacina", start: "2026-12-25T08:00", end: "2026-12-25T12:00", repeat: "none" });
    expect(hoursNow({ ...ubsCentro, specialDates: [christmas, campaign] }, at("2026-12-25T09:00")).openNow).toBe(true);
    expect(hoursNow({ ...ubsCentro, specialDates: [christmas, campaign] }, at("2026-12-25T12:00")).openNow).toBe(false);
  });
  it("texto 4: sem abertura nos próximos 7 dias, não diz quando abre", () => {
    expect(hoursNow(ubsRural, at("2026-12-24T10:00"))).toEqual({ openNow: false, closesAt: null, opensAt: null });
  });
  it("abre no 7º dia ainda conta; no 8º, não", () => {
    const recess = (end: string) => ({
      ...ubsCentro,
      specialDates: [date({ name: "Recesso", start: "2026-12-20T00:00", end, open: false, repeat: "none" })],
    });
    // Hoje é qui, 24: o 7º dia é qua, 30.
    expect(hoursNow(recess("2026-12-30T00:00"), at("2026-12-24T10:00")).opensAt).toBe(at("2026-12-30T07:00"));
    expect(hoursNow(recess("2026-12-31T00:00"), at("2026-12-24T10:00")).opensAt).toBeNull();
  });
  it("na 24 h, a hora de fechar é a da data fechada", () =>
    expect(hoursNow(upaNorte, at("2027-01-14T10:00")).closesAt).toBe(at("2027-01-15T08:00")));
});

describe("RN-HOR-07: os próximos 7 dias", () => {
  it("21: dia a dia a partir de hoje, com o nome da data no dia diferente", () => {
    expect(week(ubsCentro, "2026-12-24T10:00")).toEqual([
      "2026-12-24 07:00-12:00 [Véspera de Natal]",
      "2026-12-25 fechada [Natal]",
      "2026-12-26 fechada",
      "2026-12-27 fechada",
      "2026-12-28 07:00-12:00 13:00-17:00",
      "2026-12-29 07:00-12:00 13:00-17:00",
      "2026-12-30 07:00-12:00 13:00-17:00",
    ]);
  });
  it("decisão 3: o plantão numa linha só, e o fim de semana coberto não ganha linha", () => {
    expect(week(vilaNova, "2027-01-07T10:00")).toEqual([
      "2027-01-07 07:00-17:00",
      "2027-01-08 07:00-17:00",
      "de 2027-01-08T19:00 2027-01-11T07:00 [Plantão]",
      "2027-01-11 07:00-17:00",
      "2027-01-12 07:00-17:00",
      "2027-01-13 07:00-17:00",
    ]);
  });
  it("3b: o plantão que já começou mostra só o fim", () => {
    expect(week(vilaNova, "2027-01-09T15:00")).toEqual([
      "até 2027-01-11T07:00 [Plantão]",
      "2027-01-11 07:00-17:00",
      "2027-01-12 07:00-17:00",
      "2027-01-13 07:00-17:00",
      "2027-01-14 07:00-17:00",
      "2027-01-15 07:00-17:00",
      "de 2027-01-15T19:00 2027-01-18T07:00 [Plantão]",
    ]);
  });
  it("o plantão que perde um dia para uma data fechada não aparece aberto nesse dia", () => {
    const pest = date({
      name: "Dedetização",
      start: "2027-01-09T00:00",
      end: "2027-01-10T00:00",
      open: false,
      repeat: "none",
    });
    const lines = week({ ...vilaNova, specialDates: [...vilaNova.specialDates, pest] }, "2027-01-07T10:00");
    expect(lines).toContain("2027-01-09 fechada [Dedetização]");
    expect(lines).toContain("de 2027-01-10T00:00 2027-01-11T07:00 [Plantão]");
    expect(lines.some((l) => l.startsWith("de 2027-01-08T19:00"))).toBe(false);
  });
  it("o plantão que já acabou hoje não aparece", () =>
    expect(week(vilaNova, "2027-01-11T10:00")[0]).toBe("2027-01-11 07:00-17:00"));
  it("o plantão que encosta no horário do dia fica separado dele", () => {
    const mixed = { ...vilaNova, time: weekdays([{ opens: "07:00", closes: "19:00" }]) };
    expect(week(mixed, "2027-01-07T10:00").slice(1, 3)).toEqual([
      "2027-01-08 07:00-19:00",
      "de 2027-01-08T19:00 2027-01-11T07:00 [Plantão]",
    ]);
  });
  it("texto 8: a 24 h fica aberta o dia todo, e o dia de exceção diz o que fecha", () => {
    const lines = nextSevenDays(upaNorte, at("2027-01-14T10:00"));
    expect(lines.map(describeLine)).toEqual([
      "2027-01-14 o dia todo",
      "2027-01-15 00:00-08:00 12:00-00:00 [Dedetização]",
      "2027-01-16 o dia todo",
      "2027-01-17 o dia todo",
      "2027-01-18 o dia todo",
      "2027-01-19 o dia todo",
      "2027-01-20 o dia todo",
    ]);
    const day = lines[1];
    expect(day?.kind === "day" && clock(day.closed)).toEqual(["08:00-12:00"]);
  });
  it("texto 4: o recesso mostra todos os dias fechados, com o nome", () =>
    expect(week(ubsRural, "2026-12-24T10:00")).toEqual(
      ["24", "25", "26", "27", "28", "29", "30"].map((d) => `2026-12-${d} fechada [Recesso]`),
    ));
});

// T4: a sessão está fora do horário? (decisão 1, textos 1 e 2)
const band = (start: string, end: string) => ({ start: at(start), end: at(end) });

describe("RN-HOR-08: a sessão e o horário da unidade", () => {
  it("decisão 1: a vacina de sábado na UBS que não abre aos sábados fica toda fora", () =>
    expect(sessionFit(ubsCentro, [band("2027-01-09T08:00", "2027-01-09T12:00")])).toEqual({ fit: "outside" }));
  it("dentro do horário, nada muda; encostar no fechamento ainda é dentro", () => {
    expect(sessionFit(ubsCentro, [band("2027-01-11T08:00", "2027-01-11T12:00")])).toEqual({ fit: "inside" });
    expect(sessionFit(ubsCentro, [band("2027-01-11T16:00", "2027-01-11T17:00")])).toEqual({ fit: "inside" });
  });
  it("texto 2: com parte fora, diz a hora em que a unidade fecha; um minuto além já é parte fora", () => {
    expect(sessionFit(ubsCentro, [band("2027-01-11T16:00", "2027-01-11T18:00")])).toEqual({
      fit: "partial",
      closesAt: at("2027-01-11T17:00"),
      opensAt: null,
    });
    expect(sessionFit(ubsCentro, [band("2027-01-11T16:00", "2027-01-11T17:01")])).toEqual({
      fit: "partial",
      closesAt: at("2027-01-11T17:00"),
      opensAt: null,
    });
  });
  it("as faixas da sessão contam: o intervalo do almoço da sessão no almoço da unidade é dentro", () => {
    const bands = [band("2027-01-11T08:00", "2027-01-11T12:00"), band("2027-01-11T13:00", "2027-01-11T17:00")];
    expect(sessionFit(ubsCentro, bands)).toEqual({ fit: "inside" });
    expect(sessionFit(ubsCentro, [band("2027-01-11T08:00", "2027-01-11T17:00")])).toEqual({
      fit: "partial",
      closesAt: at("2027-01-11T12:00"),
      opensAt: null,
    });
  });
  it("2026-12-10: a sessão que começa antes de a unidade abrir diz a hora em que ela abre", () => {
    expect(sessionFit(ubsCentro, [band("2027-01-11T06:00", "2027-01-11T08:00")])).toEqual({
      fit: "partial",
      closesAt: null,
      opensAt: at("2027-01-11T07:00"),
    });
    // A volta do almoço não é "abrir depois do começo": a sessão começou com a unidade aberta.
    expect(sessionFit(ubsCentro, [band("2027-01-11T08:00", "2027-01-11T17:00")])).toMatchObject({ opensAt: null });
    expect(sessionFit(ubsCentro, [band("2027-01-11T06:00", "2027-01-11T18:00")])).toEqual({
      fit: "partial",
      closesAt: at("2027-01-11T12:00"),
      opensAt: at("2027-01-11T07:00"),
    });
  });
  it("uma faixa toda fora numa sessão com outra dentro também avisa, com a hora real em que a unidade fecha ou abre", () => {
    const monday = (a: string, b: string) => band(`2027-01-11T${a}`, `2027-01-11T${b}`);
    // A noite: a unidade fecha às 17:00, entre as duas faixas.
    expect(sessionFit(ubsCentro, [monday("08:00", "11:00"), monday("18:00", "20:00")])).toEqual({
      fit: "partial",
      closesAt: at("2027-01-11T17:00"),
      opensAt: null,
    });
    // O almoço: a segunda faixa cai inteira no almoço da unidade.
    expect(sessionFit(ubsCentro, [monday("08:00", "11:00"), monday("12:00", "12:30")])).toEqual({
      fit: "partial",
      closesAt: at("2027-01-11T12:00"),
      opensAt: null,
    });
    // A madrugada: a primeira faixa acaba antes de a unidade abrir.
    expect(sessionFit(ubsCentro, [monday("05:00", "06:00"), monday("08:00", "11:00")])).toEqual({
      fit: "partial",
      closesAt: null,
      opensAt: at("2027-01-11T07:00"),
    });
  });
  it("as datas especiais contam: a aberta soma e a fechada tira", () => {
    const campaign = date({ name: "Vacina", start: "2027-01-09T08:00", end: "2027-01-09T12:00", repeat: "none" });
    expect(
      sessionFit({ ...ubsCentro, specialDates: [campaign] }, [band("2027-01-09T08:00", "2027-01-09T12:00")]),
    ).toEqual({
      fit: "inside",
    });
    expect(sessionFit(ubsCentro, [band("2026-12-25T08:00", "2026-12-25T12:00")])).toEqual({ fit: "outside" });
    expect(sessionFit(ubsCentro, [band("2026-12-24T10:00", "2026-12-24T14:00")])).toEqual({
      fit: "partial",
      closesAt: at("2026-12-24T12:00"),
      opensAt: null,
    });
  });
  it("a 24 h: dentro, salvo a data fechada", () => {
    expect(sessionFit(upaNorte, [band("2027-01-14T22:00", "2027-01-15T02:00")])).toEqual({ fit: "inside" });
    expect(sessionFit(upaNorte, [band("2027-01-15T07:00", "2027-01-15T09:00")])).toEqual({
      fit: "partial",
      closesAt: at("2027-01-15T08:00"),
      opensAt: null,
    });
  });
});

describe("RN-HOR-02: o horário com que a unidade nasce", () => {
  const lunch = [
    { opens: "07:00", closes: "12:00" },
    { opens: "13:00", closes: "17:00" },
  ];
  it("9a e 9b-a: UBS e policlínica, seg a sex, das 07:00 às 12:00 e das 13:00 às 17:00", () => {
    expect(defaultHours("ubs")).toEqual({ alwaysOpen: false, time: weekdays(lunch) });
    expect(defaultHours("polyclinic")).toEqual({ alwaysOpen: false, time: weekdays(lunch) });
  });
  it("unidade mista 24 h (substitui a D6-a): a unidade mista nasce aberta 24 h, como a UPA", () =>
    expect(defaultHours("mixed")).toEqual({ alwaysOpen: true, time: {} }));
  it("9a: a UPA nasce aberta 24 h", () => expect(defaultHours("upa")).toEqual({ alwaysOpen: true, time: {} }));
  it("o padrão devolvido é uma cópia: mexer nele não muda o do tipo", () => {
    const fresh = defaultHours("ubs");
    fresh.time["1"]?.pop();
    expect(defaultHours("ubs").time["1"]).toHaveLength(2);
  });
});
