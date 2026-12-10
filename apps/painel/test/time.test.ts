import type { SpecialDate } from "@fila-saude/domain";
import { unitInputSchema } from "@fila-saude/schemas/unit";
import { describe, expect, it } from "vitest";
import { validateClient } from "@/lib/forms/errors";
import {
  addInterval,
  canAddInterval,
  DAYS,
  hoursForKind,
  hoursForSending,
  hoursView,
  intervalKey,
  setAlwaysOpen,
  specialDateLine,
  specialDateRows,
  specialDatesCount,
  type Time,
  timeProblems,
  timeSummary,
  weekRows,
} from "@/lib/forms/time";

/** Seg a sex, 07:00 às 17:00: a grade de exemplo dos testes. */
const WEEKDAYS: Time = Object.fromEntries(
  ["1", "2", "3", "4", "5"].map((d) => [d, [{ opens: "07:00", closes: "17:00" }]]),
);

describe("RN-HOR-01 e RN-HOR-06: horário de funcionamento", () => {
  it("os dias vão de segunda a domingo, com a chave da API (0 = domingo)", () => {
    expect(DAYS.map((d) => d.key)).toEqual(["1", "2", "3", "4", "5", "6", "0"]);
  });

  it("novo intervalo começa depois do último do dia", () => {
    const h = addInterval({ "1": [{ opens: "07:00", closes: "12:00" }] }, "1");
    expect(h["1"]).toEqual([
      { opens: "07:00", closes: "12:00" },
      { opens: "13:00", closes: "17:00" },
    ]);
    expect(addInterval({}, "6")["6"]).toEqual([{ opens: "07:00", closes: "12:00" }]);
  });

  it("fim antes do início e intervalos sobrepostos aparecem no intervalo certo", () => {
    expect(timeProblems({ "1": [{ opens: "12:00", closes: "08:00" }] })).toEqual({
      "time.1.0": "O fim deve ser depois do início.",
    });
    expect(
      timeProblems({
        "2": [
          { opens: "07:00", closes: "12:00" },
          { opens: "11:00", closes: "17:00" },
        ],
      }),
    ).toEqual({ "time.2.1": "Sobrepõe outro intervalo do dia." });
    expect(timeProblems(WEEKDAYS)).toEqual({});
  });

  it("P5-a e texto 7: o resumo agrupa dias seguidos iguais e separa os grupos com ';'", () => {
    const ubs = {
      ...Object.fromEntries(
        ["1", "2", "3", "4", "5"].map((d) => [
          d,
          [
            { opens: "13:00", closes: "17:00" },
            { opens: "07:00", closes: "12:00" },
          ],
        ]),
      ),
      "6": [{ opens: "08:00", closes: "12:00" }],
    };
    expect(timeSummary(ubs)).toBe("seg a sex, 07:00 às 12:00 e 13:00 às 17:00; sáb, 08:00 às 12:00");
    expect(timeSummary(WEEKDAYS)).toBe("seg a sex, 07:00 às 17:00");
    expect(
      timeSummary({ "6": [{ opens: "08:00", closes: "12:00" }], "0": [{ opens: "08:00", closes: "12:00" }] }),
    ).toBe("sáb e dom, 08:00 às 12:00");
    expect(timeSummary({})).toBe("Sem horário definido");
  });

  it("P5-a: a unidade 24 h mostra 'aberta 24 horas', mesmo com a grade guardada", () => {
    expect(timeSummary(WEEKDAYS, true)).toBe("aberta 24 horas");
  });

  it("tela 2: a semana em grupos de dias seguidos, com os fechados", () => {
    expect(weekRows(WEEKDAYS, false)).toEqual([
      { days: "seg a sex", hours: "07:00 às 17:00" },
      { days: "sáb e dom", hours: "fechada" },
    ]);
    expect(
      weekRows(
        {
          "1": [{ opens: "07:00", closes: "12:00" }],
          "3": [
            { opens: "07:00", closes: "09:00" },
            { opens: "10:00", closes: "12:00" },
            { opens: "13:00", closes: "17:00" },
          ],
        },
        false,
      ),
    ).toEqual([
      { days: "seg", hours: "07:00 às 12:00" },
      { days: "ter", hours: "fechada" },
      { days: "qua", hours: "07:00 às 09:00, 10:00 às 12:00 e 13:00 às 17:00" },
      { days: "qui a dom", hours: "fechada" },
    ]);
  });

  it("Q4: na unidade 24 h, 'Ver horários' mostra os 7 dias, cada um 'aberta o dia todo'", () => {
    expect(weekRows(WEEKDAYS, true)).toEqual(
      ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((days) => ({ days, hours: "aberta o dia todo" })),
    );
  });
});

const date = (start: string, end: string, repeat: SpecialDate["repeat"], until: string | null = null): SpecialDate => ({
  name: "x",
  start,
  end,
  open: true,
  repeat,
  until,
});

describe("RN-HOR-06, P4-a: o horário da data especial escrito na linha", () => {
  it("as linhas das telas, sem repetir 'aberta' ou 'fechada' (Q1: a pílula mostra)", () => {
    expect(specialDateLine(date("2026-12-11T19:00", "2026-12-14T07:00", "weekly"))).toBe(
      "toda semana, de sex 19:00 a seg 07:00",
    );
    expect(specialDateLine(date("2026-12-24T12:00", "2026-12-24T17:00", "none"))).toBe(
      "qui, 24/12/2026, das 12:00 às 17:00",
    );
    expect(specialDateLine(date("2026-12-25T00:00", "2026-12-26T00:00", "yearly"))).toBe("25/12, todo ano");
  });

  it("Q2: o 'Até' vai no fim da linha; sem ele, nada", () => {
    expect(specialDateLine(date("2026-12-12T08:00", "2026-12-12T12:00", "weekly", "2027-03-31"))).toBe(
      "toda semana, sáb, das 08:00 às 12:00, até 31/03/2027",
    );
    expect(specialDateLine(date("2026-12-12T08:00", "2026-12-12T12:00", "weekly"))).toBe(
      "toda semana, sáb, das 08:00 às 12:00",
    );
  });

  it("Q3: as outras combinações aprovadas", () => {
    expect(specialDateLine(date("2026-12-12T08:00", "2026-12-12T12:00", "biweekly"))).toBe(
      "a cada 2 semanas, sáb, das 08:00 às 12:00",
    );
    expect(specialDateLine(date("2026-12-10T08:00", "2026-12-10T12:00", "monthly"))).toBe(
      "todo mês, no dia 10, das 08:00 às 12:00",
    );
    expect(specialDateLine(date("2026-05-01T00:00", "2026-05-02T00:00", "none"))).toBe("sex, 01/05/2026");
    expect(specialDateLine(date("2026-12-23T19:00", "2026-12-25T07:00", "none"))).toBe(
      "de qua, 23/12/2026, 19:00 a sex, 25/12/2026, 07:00",
    );
  });
});

describe("RN-HOR-05 e RN-HOR-06: as datas especiais de 'Ver horários'", () => {
  const TZ = "America/Sao_Paulo";
  const NOW = Date.parse("2026-12-10T13:00:00Z");
  const natal = { ...date("2026-12-25T00:00", "2026-12-26T00:00", "yearly"), name: "Natal", open: false };
  const vespera = { ...date("2026-12-24T12:00", "2026-12-24T17:00", "none"), name: "Véspera de Natal", open: false };
  const plantao = { ...date("2026-12-11T19:00", "2026-12-14T07:00", "weekly"), name: "Plantão" };
  const passada = { ...date("2026-11-02T00:00", "2026-11-03T00:00", "none"), name: "Finados" };

  it("P3-a e P1-a: na ordem da próxima vez, sem as que já passaram, com o nome, a linha e o estado", () => {
    expect(specialDateRows([natal, passada, vespera, plantao], NOW, TZ)).toEqual([
      { index: 3, name: "Plantão", line: "toda semana, de sex 19:00 a seg 07:00", open: true },
      { index: 2, name: "Véspera de Natal", line: "qui, 24/12/2026, das 12:00 às 17:00", open: false },
      { index: 0, name: "Natal", line: "25/12, todo ano", open: false },
    ]);
  });

  it("P2-a: a linha leva a posição na lista guardada, para remover a certa sem perder as que sumiram", () => {
    const dates = [natal, passada, vespera, plantao];
    const [first] = specialDateRows(dates, NOW, TZ);
    expect(dates[first?.index ?? -1]).toBe(plantao);
  });

  it("B6-a e decisão 2: 'N de 50' conta só as que aparecem; na 50ª o botão fica desligado", () => {
    const yearly = (i: number) => ({ ...natal, name: `D${i}`, start: "2026-12-25T00:00", end: "2026-12-26T00:00" });
    const many = (n: number) => [passada, ...Array.from({ length: n }, (_, i) => yearly(i))];
    expect(specialDatesCount(many(49), NOW, TZ)).toEqual({ text: "49 de 50", full: false, limit: null });
    expect(specialDatesCount(many(50), NOW, TZ)).toEqual({
      text: "50 de 50",
      full: true,
      limit: "Chegou ao limite de 50 datas. Remova uma para cadastrar outra.",
    });
    // Tela 4: sem nenhuma data, só o botão (sem "0 de 50").
    expect(specialDatesCount([], NOW, TZ)).toEqual({ text: null, full: false, limit: null });
  });

  it("texto 3: sem nenhuma, a lista vem vazia e a tela diz 'Nenhuma data especial.'", () => {
    expect(specialDateRows([passada], NOW, TZ)).toEqual([]);
    const unit = { time: WEEKDAYS, alwaysOpen: false, specialDates: [passada], timeZone: TZ };
    expect(hoursView(unit, NOW)).toMatchObject({ dates: [], empty: "Nenhuma data especial." });
    expect(hoursView({ ...unit, specialDates: [natal] }, NOW).empty).toBeNull();
  });
});

describe("chave do erro de um intervalo", () => {
  it("é a mesma que a validação da unidade (e a API) devolve", () => {
    const e = validateClient(unitInputSchema, { time: { "1": [{ opens: "8:00", closes: "17:00" }] } });
    expect(Object.keys(e?.fields ?? {})).toContain(intervalKey("1", 0));
  });
});

describe("RN-HOR-01 e RN-HOR-02: tipo da unidade e horário", () => {
  const UBS = {
    alwaysOpen: false,
    time: Object.fromEntries(
      ["1", "2", "3", "4", "5"].map((d) => [
        d,
        [
          { opens: "07:00", closes: "12:00" },
          { opens: "13:00", closes: "17:00" },
        ],
      ]),
    ),
  };
  const H24 = { alwaysOpen: true, time: {} };

  it("9a: no cadastro, enquanto ninguém mexeu, trocar o tipo traz o horário do novo tipo", () => {
    const fresh = { saved: false, touched: false };
    expect(hoursForKind(UBS, "mixed", fresh)).toEqual(H24);
    expect(hoursForKind(H24, "polyclinic", fresh)).toEqual(UBS);
    expect(hoursForKind(H24, "upa", fresh)).toEqual(H24);
  });

  it("9a (2026-12-10): no cadastro, quem mexeu no horário fica com ele, mesmo igual ao padrão", () => {
    const touched = { saved: false, touched: true };
    expect(hoursForKind(UBS, "upa", touched)).toBe(UBS);
    const manual24 = { alwaysOpen: true, time: UBS.time };
    expect(hoursForKind(manual24, "ubs", touched)).toBe(manual24);
  });

  it("9a (2026-12-10): na edição, o horário salvo nunca vira o padrão do novo tipo", () => {
    const saved = { saved: true, touched: false };
    // A unidade salva com o padrão da UBS continua com ele ao virar UPA.
    expect(hoursForKind(UBS, "upa", saved)).toBe(UBS);
    const typed = { alwaysOpen: false, time: WEEKDAYS };
    expect(hoursForKind(typed, "mixed", saved)).toBe(typed);
  });

  it("B4-a: com 24 h, a grade escondida vai sem os intervalos inválidos, que não podem travar o salvar", () => {
    const broken = {
      alwaysOpen: true,
      time: {
        "1": [
          { opens: "07:00", closes: "12:00" },
          { opens: "13:00", closes: "12:00" },
        ],
        "2": [{ opens: "", closes: "" }],
        "3": [
          { opens: "07:00", closes: "12:00" },
          { opens: "11:00", closes: "13:00" },
        ],
      },
    };
    expect(hoursForSending(broken)).toEqual({
      alwaysOpen: true,
      time: { "1": [{ opens: "07:00", closes: "12:00" }], "2": [], "3": [{ opens: "07:00", closes: "12:00" }] },
    });
    // Sem 24 h, vai como está: os erros aparecem na grade, que está na tela.
    const shown = { ...broken, alwaysOpen: false };
    expect(hoursForSending(shown)).toBe(shown);
  });

  it("B4-a (2026-12-10): marcar 24 h guarda a grade, e desmarcar devolve a grade de antes", () => {
    const typed = { alwaysOpen: false, time: WEEKDAYS };
    const on = setAlwaysOpen(typed, true);
    expect(on).toEqual({ alwaysOpen: true, time: WEEKDAYS });
    expect(setAlwaysOpen(on, false)).toEqual(typed);
    expect(setAlwaysOpen({ alwaysOpen: true, time: {} }, false)).toEqual({ alwaysOpen: false, time: {} });
  });

  it("B6-a: até 4 intervalos por dia; no 4º, não dá para adicionar outro", () => {
    const three = { "1": [0, 1, 2].map((i) => ({ opens: `0${i}:00`, closes: `0${i}:30` })) };
    expect(canAddInterval(three, "1")).toBe(true);
    expect(canAddInterval(addInterval(three, "1"), "1")).toBe(false);
    expect(canAddInterval({}, "6")).toBe(true);
  });
});
