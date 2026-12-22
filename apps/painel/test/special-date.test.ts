import type { SpecialDate } from "@fila-saude/domain";
import { describe, expect, it } from "vitest";
import {
  type DateLink,
  draftFrom,
  draftProblems,
  EMPTY_DRAFT,
  monthlyWarning,
  overlapWarnings,
  repeatOptions,
  saveSpecialDate,
  setEndDate,
  setStartDate,
  toSpecialDate,
} from "@/lib/forms/special-date";

const TZ = "America/Sao_Paulo";
// "Agora" dos testes do aviso: antes de todas as datas deles.
const BEFORE = Date.parse("2026-12-01T03:00:00Z");
const date = (partial: Partial<SpecialDate>): SpecialDate => ({
  name: "Plantão",
  start: "2026-12-25T19:00",
  end: "2026-12-28T07:00",
  open: true,
  repeat: "weekly",
  until: null,
  ...partial,
});
const natal = date({
  name: "Natal",
  start: "2025-12-25T00:00",
  end: "2025-12-26T00:00",
  open: false,
  repeat: "yearly",
});

describe("RN-HOR-03, D1-b, tela 5: as opções de 'Repete', com o dia tirado do começo", () => {
  it("sexta, 25/12/2026", () => {
    expect(repeatOptions("2026-12-25").map((o) => o.label)).toEqual([
      "Não repete",
      "Toda semana, na sexta",
      "A cada 2 semanas, na sexta",
      "Todo mês, no dia 25",
      "Todo ano, em 25/12",
    ]);
  });
  it("sábado e domingo levam 'no'", () => {
    expect(repeatOptions("2026-12-26")[1]?.label).toBe("Toda semana, no sábado");
    expect(repeatOptions("2026-12-27")[2]?.label).toBe("A cada 2 semanas, no domingo");
  });
  it("sem a data do começo, as opções não dizem o dia", () => {
    expect(repeatOptions("").map((o) => o.label)).toEqual([
      "Não repete",
      "Toda semana",
      "A cada 2 semanas",
      "Todo mês",
      "Todo ano",
    ]);
  });
});

describe("RN-HOR-03: todo mês nos dias 29, 30 e 31: o aviso amarelo sob 'Repete'", () => {
  const monthly = (day: string) => ({ ...EMPTY_DRAFT, startDate: `2027-01-${day}`, repeat: "monthly" as const });
  it("os três textos aprovados", () => {
    expect(monthlyWarning(monthly("31"))).toBe(
      "Nem todo mês tem o dia 31. Em fevereiro, abril, junho, setembro e novembro, esta data não acontece.",
    );
    expect(monthlyWarning(monthly("30"))).toBe("Fevereiro não tem o dia 30. Nesse mês, esta data não acontece.");
    expect(monthlyWarning(monthly("29"))).toBe(
      "Fevereiro só tem o dia 29 em ano bissexto. Nos outros anos, esta data não acontece em fevereiro.",
    );
  });
  it("2026-12-10: começa até o dia 28 e termina no 29 a 31 do mesmo mês: avisa que o fim passa para o mês seguinte", () => {
    const ends = (day: string) => ({ ...monthly("25"), endDate: `2027-01-${day}` });
    expect(monthlyWarning(ends("31"))).toBe(
      "Nem todo mês tem o dia 31. Em fevereiro, abril, junho, setembro e novembro, esta data termina no começo do mês seguinte.",
    );
    expect(monthlyWarning(ends("30"))).toBe(
      "Fevereiro não tem o dia 30. Nesse mês, esta data termina no começo de março.",
    );
    expect(monthlyWarning(ends("29"))).toBe(
      "Fevereiro só tem o dia 29 em ano bissexto. Nos outros anos, esta data termina no começo de março.",
    );
    expect(monthlyWarning(ends("28"))).toBeNull();
    // Termina no mês seguinte: já atravessa o mês, nada a avisar.
    expect(monthlyWarning({ ...monthly("25"), endDate: "2027-02-01" })).toBeNull();
  });

  it("no dia 28, ou sem 'todo mês', nada", () => {
    expect(monthlyWarning(monthly("28"))).toBeNull();
    expect(monthlyWarning({ ...monthly("31"), repeat: "weekly" })).toBeNull();
  });
});

describe("RN-HOR-02 e RN-HOR-03: o formulário em branco (2026-12-10) e os erros no lugar (tela 6)", () => {
  it("a nova data abre em branco, com 'Não repete' e 'Sempre' (D2-a)", () => {
    expect(EMPTY_DRAFT).toEqual({
      name: "",
      startDate: "",
      startTime: "",
      endDate: "",
      endTime: "",
      open: null,
      repeat: "none",
      until: null,
    });
  });
  it("o que falta aparece embaixo de cada campo", () => {
    expect(draftProblems({ ...EMPTY_DRAFT, until: "", repeat: "weekly" })).toEqual({
      name: "Escreva o nome.",
      start: "Escolha a data e a hora.",
      end: "Escolha a data e a hora.",
      open: "Escolha aberta ou fechada.",
      until: 'Escolha a data do "Até".',
    });
  });
  const full = draftFrom(date({ name: "Véspera", start: "2026-12-24T13:00", end: "2026-12-24T17:00", repeat: "none" }));
  it("E1-b: fim antes do começo", () => {
    expect(draftProblems({ ...full, endTime: "12:00" })).toEqual({ end: "O fim precisa ser depois do começo." });
  });
  it("D3-a: até 31 dias, nos dois lados do limite", () => {
    expect(draftProblems({ ...full, endDate: "2027-01-24", endTime: "13:00" })).toEqual({});
    expect(draftProblems({ ...full, endDate: "2027-01-24", endTime: "13:01" })).toEqual({
      end: "Um período vai até 31 dias.",
    });
  });
  it("B3-a: todo ano em 29/02 é recusado", () => {
    const leap = { ...full, startDate: "2028-02-29", endDate: "2028-02-29", repeat: "yearly" as const };
    expect(draftProblems(leap)).toEqual({
      repeat: "29/02 só existe em ano bissexto. Escolha 28/02 ou 01/03 para repetir todo ano.",
    });
  });
  it("texto 6: o 'Até' antes do começo", () => {
    expect(draftProblems({ ...full, repeat: "weekly", until: "2026-12-23" })).toEqual({
      until: 'O "Até" precisa ser depois do começo.',
    });
  });
  it("B6-a: nome até 40 letras", () => {
    expect(draftProblems({ ...full, name: "x".repeat(40) })).toEqual({});
    expect(Object.keys(draftProblems({ ...full, name: "x".repeat(41) }))).toEqual(["name"]);
  });
  it("ida e volta: a data guardada vira o formulário e volta igual", () => {
    expect(draftFrom(natal)).toMatchObject({ startDate: "2025-12-25", startTime: "00:00", open: false });
    expect(toSpecialDate(draftFrom(natal))).toEqual(natal);
    expect(toSpecialDate({ ...draftFrom(natal), repeat: "none", until: "2030-01-01" }).until).toBeNull();
  });
});

describe("RN-HOR-04, D4-b: o aviso de qual data vale (2026-12-10: a frase muda com a repetição; a nova que perde avisa)", () => {
  const fresh = (partial: Partial<SpecialDate>) => date({ repeat: "none", open: false, ...partial });
  it("tela 6: a nova vence o Natal", () => {
    const campaign = fresh({ name: "Campanha", start: "2026-12-25T08:00", end: "2026-12-25T12:00", open: true });
    expect(overlapWarnings(campaign, [natal], TZ, BEFORE)).toEqual([
      'Em 25/12/2026 esta data vale no lugar de "Natal", todo ano e fechada. Nos outros anos, "Natal" continua.',
    ]);
  });
  it("toda semana, a cada 2 semanas e todo mês", () => {
    const pest = fresh({ name: "Dedetização", start: "2027-01-16T08:00", end: "2027-01-16T12:00" });
    const saturday = (repeat: SpecialDate["repeat"]) =>
      date({ name: "Plantão de sábado", start: "2027-01-02T08:00", end: "2027-01-02T12:00", repeat });
    expect(overlapWarnings(pest, [saturday("weekly")], TZ, BEFORE)).toEqual([
      'Em 16/01/2027 esta data vale no lugar de "Plantão de sábado", toda semana e aberta. Nas outras semanas, "Plantão de sábado" continua.',
    ]);
    expect(overlapWarnings(pest, [saturday("biweekly")], TZ, BEFORE)).toEqual([
      'Em 16/01/2027 esta data vale no lugar de "Plantão de sábado", a cada 2 semanas e aberta. Nas outras semanas, "Plantão de sábado" continua.',
    ]);
    const mutirao = date({ name: "Mutirão", start: "2027-01-16T08:00", end: "2027-01-16T12:00", repeat: "monthly" });
    expect(overlapWarnings(pest, [mutirao], TZ, BEFORE)).toEqual([
      'Em 16/01/2027 esta data vale no lugar de "Mutirão", todo mês e aberta. Nos outros meses, "Mutirão" continua.',
    ]);
  });
  it("as duas não repetem: vale a fechada, onde as duas se encontram", () => {
    const campaign = date({ name: "Campanha", start: "2026-12-24T08:00", end: "2026-12-24T17:00", repeat: "none" });
    const closed = fresh({ name: "Falta de luz", start: "2026-12-24T13:00", end: "2026-12-24T18:00" });
    expect(overlapWarnings(closed, [campaign], TZ, BEFORE)).toEqual([
      'Em 24/12/2026 esta data vale no lugar de "Campanha", não repete e aberta, onde as duas se encontram.',
    ]);
  });
  it("a nova que perde também avisa", () => {
    const recess = date({
      name: "Recesso",
      start: "2026-12-22T00:00",
      end: "2027-01-02T00:00",
      repeat: "none",
      open: false,
    });
    expect(overlapWarnings(date({}), [recess], TZ, BEFORE)).toEqual([
      'Em 25/12/2026, "Recesso", não repete e fechada, vale no lugar desta data.',
    ]);
  });
  it("sem sobreposição, nenhum aviso", () => {
    expect(overlapWarnings(fresh({ start: "2027-03-10T08:00", end: "2027-03-10T12:00" }), [natal], TZ, BEFORE)).toEqual(
      [],
    );
  });
});

describe("RN-HOR-03: guardar a data do formulário na lista", () => {
  const a = date({ name: "A" });
  const b = date({ name: "B" });
  const c = date({ name: "C" });
  const d = date({ name: "D" });
  it("a nova entra no fim", () => {
    expect(saveSpecialDate([a, b], null, c)).toEqual([a, b, c]);
  });
  it("a editada troca a própria data, mesmo que outra tenha sido removida com o formulário aberto", () => {
    const edited = { ...d, name: "D editada" };
    // Abriu D (4ª), removeu B: D agora é a 3ª. A edição vale para D, e C fica.
    expect(saveSpecialDate([a, c, d], d, edited)).toEqual([a, c, edited]);
  });
});

describe("2026-12-10: um dia preenche o outro", () => {
  // O campo de data do navegador entrega o ano tecla a tecla: 0002, 0020, 0202, 2026.
  const typeYear = (set: typeof setStartDate, from: DateLink) => {
    let d = EMPTY_DRAFT;
    let link = from;
    for (const year of ["0002", "0020", "0202", "2026"]) [d, link] = set(d, `${year}-12-25`, link);
    return { d, link };
  };

  it("o dia do começo vai para o término vazio e o acompanha enquanto se digita o ano", () => {
    const { d, link } = typeYear(setStartDate, null);
    expect(d).toMatchObject({ startDate: "2026-12-25", endDate: "2026-12-25" });
    expect(link).toBe("end");
  });

  it("o dia do término vai para o começo vazio e o acompanha da mesma forma", () => {
    const { d } = typeYear(setEndDate, null);
    expect(d).toMatchObject({ startDate: "2026-12-25", endDate: "2026-12-25" });
  });

  it("depois que a gestora mexe no término, o começo não muda mais o término", () => {
    let [d, link] = setStartDate(EMPTY_DRAFT, "2026-12-25", null);
    [d, link] = setEndDate(d, "2026-12-27", link);
    expect(link).toBeNull();
    [d, link] = setStartDate(d, "2026-12-24", link);
    expect(d).toMatchObject({ startDate: "2026-12-24", endDate: "2026-12-27" });
  });

  it("um dia que já estava preenchido (ao editar uma data) nunca é trocado", () => {
    const both = { ...EMPTY_DRAFT, startDate: "2026-12-24", endDate: "2026-12-26" };
    expect(setStartDate(both, "2026-12-25", null)[0]).toMatchObject({ endDate: "2026-12-26" });
    expect(setEndDate(both, "2026-12-27", null)[0]).toMatchObject({ startDate: "2026-12-24" });
  });

  it("apagar um dia não apaga o outro", () => {
    const [d] = setStartDate({ ...EMPTY_DRAFT, startDate: "2026-12-25", endDate: "2026-12-25" }, "", null);
    expect(d).toMatchObject({ startDate: "", endDate: "2026-12-25" });
  });
});
