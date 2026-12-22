import { describe, expect, it } from "vitest";
import {
  advanceRows,
  bucketLabel,
  cardValue,
  change,
  demandReading,
  heatRows,
  idleSlots,
  liveUnits,
  networkCards,
  networkReading,
  outcomes,
  outsideRows,
  type PRESETS,
  periodErrors,
  periodFromQuery,
  periodLabel,
  presetRange,
  rate,
  servicesReading,
  shiftDay,
  summaryHeadline,
  systemRows,
  teamReading,
  versus,
  whoReading,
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

describe("tendência (IND-03)", () => {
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
    const busy = t({ entered: 10, attended: 8, viaApp: 6, noShows: 2 }, 22);
    expect([
      cardValue(busy, "wait"),
      cardValue(busy, "attended"),
      cardValue(busy, "viaApp"),
      cardValue(busy, "noShows"),
    ]).toEqual([22, 8, 60, 20]);
    expect(cardValue(t({}, null), "viaApp")).toBeNull();
    expect(cardValue(t({}, null), "attended")).toBe(0);
  });

  it("o nome de cada faixa", () => {
    expect(bucketLabel("07", "hour")).toBe("07h");
    expect(bucketLabel("2026-12-04", "day")).toBe("4/12");
    expect(bucketLabel("2026-12-07", "week")).toBe("semana de 7/12");
    expect(bucketLabel("2026-03", "month")).toBe("mar. de 2026");
  });
});

describe("comparação e desfecho (IND-03, IND-05)", () => {
  it("um dia compara com o mesmo dia da semana passada; um período, com as datas do anterior", () => {
    expect(versus({ from: "2026-12-14", to: "2026-12-14", previousFrom: "2026-12-07", previousTo: "2026-12-07" })).toBe(
      "comparado com o mesmo dia da semana passada",
    );
    expect(versus({ from: "2026-12-08", to: "2026-12-14", previousFrom: "2026-12-01", previousTo: "2026-12-07" })).toBe(
      "comparado com 1 de dez. a 7 de dez.",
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

describe("a rede (IND-04)", () => {
  const people = (attended: number, entered: number, noShows = 0, viaApp = 0) => ({
    entered,
    attended,
    noShows,
    cancelled: 0,
    reassigned: 0,
    otherExits: 0,
    inQueue: entered - attended - noShows,
    viaApp,
  });
  const tally = (attended: number, entered: number, wait: number | null, noShows = 0) => ({
    people: people(attended, entered, noShows),
    wait: { averageMin: wait, calledFromHome: 0 },
  });
  const live = (waiting: number, roomsCalling: number, roomsOpen: number) => ({
    waiting,
    oldestMin: null,
    averageMin: waiting > 0 ? 12 : null,
    roomsCalling,
    roomsOpen,
    calledToday: 0,
  });
  const net = {
    from: "2026-12-08",
    to: "2026-12-14",
    previousFrom: "2026-12-01",
    previousTo: "2026-12-07",
    bucket: "day" as const,
    current: tally(60, 70, 20, 4),
    previous: tally(50, 60, 22),
    series: [],
    now: null,
    operations: {
      team: { hours: [], arrivals: [], rooms: [], breakMin: 0 },
      system: { comeNow: 0, comeNowInTime: 0, turnLost: 0, recalls: 0, skips: 0, manualMin: 0 },
      slots: { offered: 0, taken: 0 },
      agenda: { queues: [], refusals: 0, askedStillNeed: 0 },
    },
    sections: {
      demand: { hours: [], cells: [], peak: null },
      services: [],
      who: {
        risk: { emergency: 0, very_urgent: 0, urgent: 0, attention: 0, routine: 0 },
        legalPriority: 0,
        urgencyConfirmed: 0,
        withPerson: 0,
        ages: { "0–11": 0, "12–17": 0, "18–39": 0, "40–59": 0, "60+": 0 },
        returning: 0,
      },
      referredOutside: { upa: 0, hospital: 0, maternity: 0, caps: 0, other: 0, samu: 0 },
      advance: { sameDay: 0, oneDay: 0, twoToThree: 0, fourOrMore: 0 },
    },
    units: [
      { id: "b", name: "UBS Bela Vista", current: tally(20, 22, 30, 3), now: live(3, 0, 1) },
      { id: "a", name: "UBS Centro", current: tally(40, 48, 15, 1), now: live(5, 2, 3) },
      { id: "c", name: "UBS Nova", current: tally(0, 0, null), now: live(0, 0, 0) },
    ],
  };

  it("rede primeiro; unidades da que mais atende para a que menos, as sem ninguém também", () => {
    const { cards, average } = networkCards(net);
    expect(cards.map((c) => [c.name, c.position])).toEqual([
      ["Toda a rede", "3 unidades"],
      ["UBS Centro", "1º"],
      ["UBS Bela Vista", "2º"],
      ["UBS Nova", "3º"],
    ]);
    expect(cards[1].bar).toBe(1);
    expect(cards[2].bar).toBe(0.5);
    expect(average).toBe(0.5);
  });

  it("espera e faltas comparadas com a rede", () => {
    const { cards } = networkCards(net);
    expect(cards[0]).toMatchObject({ waitTone: "neutral", noShowsTone: "neutral" });
    expect(cards[1]).toMatchObject({ wait: 15, waitTone: "good" });
    expect(cards[2]).toMatchObject({ wait: 30, waitTone: "bad", noShows: 14, noShowsTone: "bad" });
    expect(cards[3]).toMatchObject({ wait: null, waitTone: "neutral", noShows: null, app: null });
  });

  it("a frase diz quem atende mais e quem espera mais", () => {
    expect(networkReading(net)).toBe("UBS Centro atende mais gente. UBS Bela Vista tem a maior espera, 30 min.");
    expect(networkReading({ ...net, units: net.units.slice(1) })).toBeNull();
  });

  it("a unidade sem ninguém no período fica marcada para ir à linha de baixo", () => {
    expect(networkCards(net).cards.map((c) => c.idle)).toEqual([false, false, false, true]);
  });

  it("agora: as unidades com gente ou sala aberta, da mais cheia, e as outras numa linha; sem hoje, nada", () => {
    const r = liveUnits(net);
    expect(r?.active.map((u) => [u.name, u.waiting, u.state.text])).toEqual([
      ["UBS Centro", 5, "chamando"],
      ["UBS Bela Vista", 3, "sem sala chamando"],
    ]);
    expect(r?.idle).toEqual(["UBS Nova"]);
    expect(liveUnits({ ...net, units: net.units.map((u) => ({ ...u, now: null })) })).toBeNull();
  });

  it("o resumo do topo diz atendidos com a variação, a espera e as faltas", () => {
    expect(summaryHeadline("A rede", net)).toBe(
      "A rede atendeu 60 pessoas de 8 de dez. a 14 de dez., 20% a mais que no período anterior. A espera média foi de 20 min, e 6% faltaram.",
    );
    const day = { ...net, from: "2026-12-14", previous: tally(60, 60, null) };
    expect(summaryHeadline("UBS Centro", day)).toMatch(
      /^UBS Centro atendeu 60 pessoas em 14 de dez\., o mesmo que no mesmo dia/,
    );
    expect(summaryHeadline("UBS Nova", { ...net, current: tally(0, 0, null) })).toBe(
      "UBS Nova: ninguém entrou numa fila de 8 de dez. a 14 de dez.",
    );
  });

  it("pelo app: subir é bom, em pontos", () => {
    expect(change(60, 50, "share")).toEqual({ text: "+10 p.p.", tone: "good" });
  });
});

describe("seções (IND-07 a IND-10)", () => {
  const demand = {
    hours: [7, 8],
    cells: [
      { weekday: 1, hour: 7, perDay: 4 },
      { weekday: 1, hour: 8, perDay: 1 },
      { weekday: 0, hour: 8, perDay: 2 },
    ],
    peak: { weekday: 1, hour: 7, perDay: 4 },
  };

  it("mapa de calor de segunda a domingo, só com os dias que tiveram alguém, tom em quartos do pico", () => {
    const rows = heatRows(demand);
    expect(rows.map((r) => r.weekday)).toEqual([1, 0]);
    expect(rows[0].cells).toEqual([
      { hour: 7, perDay: 4, level: 4 },
      { hour: 8, perDay: 1, level: 1 },
    ]);
    expect(rows[1].cells[0]).toEqual({ hour: 7, perDay: 0, level: 0 });
    expect(demandReading(demand)).toBe("Segunda às 7h é quando mais gente chega: 4 por dia, em média.");
    expect(demandReading({ hours: [], cells: [], peak: null })).toBeNull();
  });

  it("frases de serviço e de quem atendemos; antecedência em %", () => {
    const services = [
      { queueId: "a", name: "Consulta médica", entered: 3, attended: 3, waitMin: 20 },
      { queueId: "b", name: "Odontologia", entered: 1, attended: 1, waitMin: 5 },
    ];
    expect(servicesReading(services)).toBe("Consulta médica leva 75% das pessoas.");
    expect(servicesReading(services.slice(0, 1))).toBeNull();
    const who = {
      risk: { emergency: 0, very_urgent: 0, urgent: 1, attention: 0, routine: 9 },
      legalPriority: 2,
      urgencyConfirmed: 1,
      withPerson: 10,
      ages: { "0–11": 1, "12–17": 1, "18–39": 3, "40–59": 2, "60+": 3 },
      returning: 0,
    };
    expect(whoReading(who)).toBe("3 em cada 10 têm 60 anos ou mais; 10% tiveram a urgência confirmada.");
    expect(advanceRows({ sameDay: 2, oneDay: 1, twoToThree: 1, fourOrMore: 0 }).map((r) => r.pct)).toEqual([
      50, 25, 25, 0,
    ]);
  });
});

describe("operação (IND-11 a IND-13)", () => {
  it("a hora mais apertada é a de mais chegadas por sala chamando", () => {
    expect(teamReading({ hours: [7, 8, 9], arrivals: [5, 6, 1], rooms: [2, 3, 0], breakMin: 0 })).toBe(
      "Às 7h chegam 2,5 pessoas por sala chamando, o horário mais apertado.",
    );
    expect(teamReading({ hours: [], arrivals: [], rooms: [], breakMin: 0 })).toBeNull();
  });

  it("o sistema em linhas; 'venha agora' sem aviso fica sem medida", () => {
    const rows = systemRows({ comeNow: 4, comeNowInTime: 3, turnLost: 1, recalls: 2, skips: 0, manualMin: 35 });
    expect(rows[0]).toEqual({ label: 'Chegaram até 20 min depois do "venha agora"', value: "75%" });
    expect(rows.at(-1)?.value).toBe("35 min");
    expect(systemRows({ comeNow: 0, comeNowInTime: 0, turnLost: 0, recalls: 0, skips: 0, manualMin: 0 })[0].value).toBe(
      "sem medida",
    );
  });

  it("vagas ociosas em %", () => {
    expect(idleSlots({ offered: 20, taken: 15 })).toBe(25);
    expect(idleSlots({ offered: 0, taken: 0 })).toBeNull();
  });
});

describe("datas", () => {
  it("anda dias atravessando mês e ano", () => {
    expect(shiftDay("2026-12-01", -1)).toBe("2026-11-30");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("RN-CHAM-04: encaminhados para fora em No período", () => {
  it("só os tipos com alguém, na ordem fixa, com o total; sem nenhum, nada", () => {
    const zero = { upa: 0, hospital: 0, maternity: 0, caps: 0, other: 0, samu: 0 };
    expect(outsideRows(zero)).toBeNull();
    expect(outsideRows({ ...zero, samu: 1, hospital: 3 })).toEqual({
      total: 4,
      rows: [
        { label: "Hospital", count: 3 },
        { label: "SAMU 192", count: 1 },
      ],
    });
  });
});
