import { type Indicators, indicatorsQuerySchema, type NetworkIndicators } from "@fila-saude/schemas/unit";

/** Um dia (`AAAA-MM-DD`) andando `n` dias. */
export function shiftDay(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Os atalhos do seletor de período (IND-01), na ordem do menu; o `id` vai no endereço (`?periodo=`). */
export const PRESETS = [
  { id: "hoje", label: "Hoje" },
  { id: "ontem", label: "Ontem" },
  { id: "esta-semana", label: "Esta semana" },
  { id: "ultimos-7-dias", label: "Últimos 7 dias" },
  { id: "este-mes", label: "Este mês" },
  { id: "mes-passado", label: "Mês passado" },
  { id: "ultimos-90-dias", label: "Últimos 90 dias" },
  { id: "este-ano", label: "Este ano" },
] as const;
export type Preset = (typeof PRESETS)[number]["id"];
export type Period = { from: string; to: string };

export const DEFAULT_PRESET: Preset = "ultimos-7-dias";
/** "Personalizado" (IND-02): as datas vão no endereço, em `de` e `ate`. */
export const CUSTOM = "personalizado";
export type Choice = Preset | typeof CUSTOM;

/**
 * Os erros de um período escolhido à mão, por campo: a regra da API (até 366 dias, início antes do fim) e, na tela,
 * nada depois de hoje.
 */
export function periodErrors(p: Period, today: string): { from?: string; to?: string } {
  const r = indicatorsQuerySchema.safeParse(p);
  const errors: { from?: string; to?: string } = {};
  for (const issue of r.success ? [] : r.error.issues) {
    const field = issue.path[0] === "from" ? "from" : "to";
    errors[field] ??= issue.message;
  }
  if (!errors.from && p.from > today) errors.from = "Escolha até hoje";
  if (!errors.to && p.to > today) errors.to = "Escolha até hoje";
  return errors;
}

/**
 * O período do endereço: um atalho (`?periodo=`), ou "personalizado" com `de` e `ate` válidos. Sem nada, com um
 * atalho que não existe ou com datas inválidas, os últimos 7 dias.
 */
export function periodFromQuery(
  get: (key: string) => string | null,
  today: string,
): { choice: Choice; period: Period } {
  const value = get("periodo");
  if (value === CUSTOM) {
    const period = { from: get("de") ?? "", to: get("ate") ?? "" };
    if (Object.keys(periodErrors(period, today)).length === 0) return { choice: CUSTOM, period };
  }
  const preset = PRESETS.find((p) => p.id === value)?.id ?? DEFAULT_PRESET;
  return { choice: preset, period: presetRange(preset, today) };
}

/** As datas do atalho, com `today` (a data local da unidade) no fim. A semana começa na segunda. */
export function presetRange(preset: Preset, today: string): Period {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const month = today.slice(0, 7);
  switch (preset) {
    case "hoje":
      return { from: today, to: today };
    case "ontem": {
      const d = shiftDay(today, -1);
      return { from: d, to: d };
    }
    case "esta-semana":
      return { from: shiftDay(today, -((weekday + 6) % 7)), to: today };
    case "ultimos-7-dias":
      return { from: shiftDay(today, -6), to: today };
    case "este-mes":
      return { from: `${month}-01`, to: today };
    case "mes-passado": {
      const last = shiftDay(`${month}-01`, -1);
      return { from: `${last.slice(0, 7)}-01`, to: last };
    }
    case "ultimos-90-dias":
      return { from: shiftDay(today, -89), to: today };
    case "este-ano":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

const short = (date: string, year: boolean) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });

/** "16 de dez." ou "10 de dez. a 16 de dez."; o ano aparece quando as pontas estão em anos diferentes. */
export function periodLabel({ from, to }: Period): string {
  const year = from.slice(0, 4) !== to.slice(0, 4);
  return from === to ? short(from, year) : `${short(from, year)} a ${short(to, year)}`;
}

/** A parte de quem entrou, em % inteiros; sem ninguém, sem medida. */
export function rate(part: number, entered: number): number | null {
  return entered === 0 ? null : Math.round((part / entered) * 100);
}

/**
 * `wait`: minutos, subir é ruim; `count`: atendidos, em %, subir é bom; `rate`: % de quem entrou, em pontos, subir é
 * ruim; `share`: % de quem entrou, em pontos, subir é bom (pelo app).
 */
export type ChangeKind = "wait" | "count" | "rate" | "share";
export type Change = { text: string; tone: "good" | "bad" | "neutral" };

const signed = (n: number, unit: string) => `${n > 0 ? "+" : "−"}${Math.abs(n)}${unit}`;

/** A variação em relação ao período anterior, com a cor do sentido; sem base para comparar, nada. */
export function change(current: number | null, previous: number | null, kind: ChangeKind): Change | null {
  if (current === null || previous === null) return null;
  if (kind === "count" && previous === 0) return null;
  const diff = kind === "count" ? Math.round(((current - previous) / previous) * 100) : current - previous;
  if (diff === 0) return { text: "igual", tone: "neutral" };
  const up = diff > 0;
  const tone = kind === "count" || kind === "share" ? (up ? "good" : "bad") : up ? "bad" : "good";
  return { text: signed(diff, kind === "wait" ? " min" : kind === "count" ? "%" : " p.p."), tone };
}

type Tally = Indicators["current"];
type Bucket = Indicators["bucket"];

/** O número de cada cartão numa faixa: espera em minutos, atendidos, ou a % de quem entrou. */
export function cardValue(t: Tally, card: "wait" | "attended" | "noShows" | "viaApp"): number | null {
  if (card === "wait") return t.wait.averageMin;
  if (card === "attended") return t.people.attended;
  return rate(t.people[card], t.people.entered);
}

const MONTHS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/** O nome de uma faixa da série: "07h", "14/12", "semana de 7/12", "dez. de 2026". */
export function bucketLabel(key: string, bucket: Bucket): string {
  if (bucket === "hour") return `${key}h`;
  if (bucket === "month") return `${MONTHS[Number(key.slice(5, 7)) - 1]} de ${key.slice(0, 4)}`;
  const day = `${Number(key.slice(8, 10))}/${Number(key.slice(5, 7))}`;
  return bucket === "week" ? `semana de ${day}` : day;
}

/** Com o que a variação compara (embaixo da pílula): "comparado com o mesmo dia da semana passada" ou "comparado com 1 a 14 de nov.". */
export function versus(m: Pick<Indicators, "from" | "to" | "previousFrom" | "previousTo">): string {
  if (m.from === m.to) return "comparado com o mesmo dia da semana passada";
  return `comparado com ${periodLabel({ from: m.previousFrom, to: m.previousTo })}`;
}

type People = Tally["people"];
const OUTCOMES: { key: keyof Omit<People, "entered" | "viaApp">; label: string }[] = [
  { key: "attended", label: "Atendidos" },
  { key: "inQueue", label: "Ainda na fila" },
  { key: "noShows", label: "Faltas" },
  { key: "cancelled", label: "Desistências" },
  { key: "reassigned", label: "Remanejados" },
  { key: "otherExits", label: "Outras saídas" },
];

/**
 * IND-05: o que aconteceu com quem entrou, na ordem do protótipo e só o que teve alguém. `share` é a parte exata
 * (para a barra somar 100%); `pct`, o texto com uma casa.
 */
export function outcomes(p: People): { key: string; label: string; count: number; share: number; pct: string }[] {
  if (p.entered === 0) return [];
  return OUTCOMES.filter((o) => p[o.key] > 0).map((o) => ({
    key: o.key,
    label: o.label,
    count: p[o.key],
    share: p[o.key] / p.entered,
    pct: `${(Math.round((p[o.key] / p.entered) * 1000) / 10).toLocaleString("pt-BR")}%`,
  }));
}

export type NetworkCard = {
  id: string;
  name: string;
  /** "6 unidades" na rede; "1º", "2º"… nas unidades. */
  position: string;
  attended: number;
  /** A barra de atendimentos, em fração da unidade que mais atende (a rede enche a barra). */
  bar: number;
  wait: number | null;
  waitTone: "good" | "warn" | "bad" | "neutral";
  noShows: number | null;
  noShowsTone: "bad" | "neutral";
  app: number | null;
  /** Unidade sem ninguém no período: a tela a junta numa linha só. */
  idle: boolean;
};

/**
 * IND-04: os cartões da rede, "Toda a rede" primeiro e as unidades da que mais atende para a que menos. A espera é
 * comparada com a da rede: acima, atenção; 25% acima, ruim. Faltas 50% acima da rede, ruim. `average`: a média de
 * atendimentos por unidade, em fração da barra (o traço).
 */
export function networkCards(net: NetworkIndicators): { cards: NetworkCard[]; average: number } {
  const total = net.current;
  const units = [...net.units].sort((a, b) => b.current.people.attended - a.current.people.attended);
  const max = Math.max(1, ...units.map((u) => u.current.people.attended));
  const netWait = total.wait.averageMin;
  const netNoShows = rate(total.people.noShows, total.people.entered);
  const card = (id: string, name: string, position: string, t: Tally, bar: number, own: boolean): NetworkCard => {
    const wait = t.wait.averageMin;
    const noShows = rate(t.people.noShows, t.people.entered);
    return {
      id,
      name,
      position,
      attended: t.people.attended,
      bar,
      wait,
      waitTone:
        own || wait === null || netWait === null
          ? "neutral"
          : wait > netWait * 1.25
            ? "bad"
            : wait > netWait
              ? "warn"
              : "good",
      noShows,
      noShowsTone: !own && noShows !== null && netNoShows !== null && noShows > netNoShows * 1.5 ? "bad" : "neutral",
      app: rate(t.people.viaApp, t.people.entered),
      idle: !own && t.people.entered === 0,
    };
  };
  const n = units.length;
  return {
    cards: [
      card(NETWORK, "Toda a rede", n === 1 ? "1 unidade" : `${n} unidades`, total, 1, true),
      ...units.map((u, i) => card(u.id, u.name, `${i + 1}º`, u.current, u.current.people.attended / max, false)),
    ],
    average: n === 0 ? 0 : units.reduce((a, u) => a + u.current.people.attended, 0) / n / max,
  };
}

/** O escopo "Toda a rede" no endereço (`?escopo=rede`). */
export const NETWORK = "rede";

/** IND-04: a frase da rede: quem atende mais e quem espera mais (com mais de uma unidade com gente). */
export function networkReading(net: NetworkIndicators): string | null {
  const busy = net.units.filter((u) => u.current.people.entered > 0);
  if (busy.length < 2) return null;
  const most = [...busy].sort((a, b) => b.current.people.attended - a.current.people.attended)[0];
  const waits = busy.filter((u) => u.current.wait.averageMin !== null);
  const slow = [...waits].sort((a, b) => (b.current.wait.averageMin ?? 0) - (a.current.wait.averageMin ?? 0))[0];
  const first = `${most.name} atende mais gente`;
  if (!slow) return `${first}.`;
  return slow.id === most.id
    ? `${first} e tem a maior espera, ${slow.current.wait.averageMin} min.`
    : `${first}. ${slow.name} tem a maior espera, ${slow.current.wait.averageMin} min.`;
}

type Sections = Indicators["sections"];
const WEEKDAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const WEEKDAY_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const one = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * IND-07: o mapa de calor em linhas (segunda a domingo, só os dias da semana com alguém) e o tom de cada célula (0 a
 * 4), em quartos do pico.
 */
export function heatRows(
  d: Sections["demand"],
): { weekday: number; cells: { hour: number; perDay: number; level: number }[] }[] {
  const peak = d.peak?.perDay ?? 0;
  const at = new Map(d.cells.map((c) => [`${c.weekday}:${c.hour}`, c.perDay]));
  const days = [1, 2, 3, 4, 5, 6, 0].filter((w) => d.cells.some((c) => c.weekday === w));
  return days.map((weekday) => ({
    weekday,
    cells: d.hours.map((hour) => {
      const perDay = at.get(`${weekday}:${hour}`) ?? 0;
      return { hour, perDay, level: perDay === 0 || peak === 0 ? 0 : Math.min(4, Math.ceil((perDay / peak) * 4)) };
    }),
  }));
}

/** IND-07: a frase do pico. */
export function demandReading(d: Sections["demand"]): string | null {
  if (!d.peak) return null;
  const { weekday, hour, perDay } = d.peak;
  return `${capital(WEEKDAY_NAMES[weekday])} às ${hour}h é quando mais gente chega: ${one(perDay)} por dia, em média.`;
}

/** IND-08: a frase da procura por serviço: quanto o mais procurado leva. */
export function servicesReading(s: Sections["services"]): string | null {
  const total = s.reduce((n, x) => n + x.entered, 0);
  if (s.length < 2 || total === 0) return null;
  return `${s[0].name} leva ${Math.round((s[0].entered / total) * 100)}% das pessoas.`;
}

/** IND-09: a frase de quem atendemos: os idosos (de quem tem idade) e a urgência confirmada. */
export function whoReading(w: Sections["who"]): string | null {
  const aged = Object.values(w.ages).reduce((a, b) => a + b, 0);
  const total = Object.values(w.risk).reduce((a, b) => a + b, 0);
  if (aged === 0 || total === 0) return null;
  const old = Math.round((w.ages["60+"] / aged) * 10);
  const urgent = Math.round((w.urgencyConfirmed / total) * 100);
  return `${old} em cada 10 têm 60 anos ou mais; ${urgent}% tiveram a urgência confirmada.`;
}

/** IND-10: as faixas de antecedência, na ordem, com a % de quem tem a hora da inscrição. */
export function advanceRows(a: Sections["advance"]): { label: string; count: number; pct: number }[] {
  const total = a.sameDay + a.oneDay + a.twoToThree + a.fourOrMore;
  const row = (label: string, count: number) => ({
    label,
    count,
    pct: total === 0 ? 0 : Math.round((count / total) * 100),
  });
  return [
    row("No mesmo dia", a.sameDay),
    row("1 dia antes", a.oneDay),
    row("2 a 3 dias", a.twoToThree),
    row("4 dias ou mais", a.fourOrMore),
  ];
}

type Operations = Indicators["operations"];

/** IND-11: a hora com mais gente chegando por sala chamando (só horas com sala chamando). */
export function teamReading(t: Operations["team"]): string | null {
  let best: { hour: number; ratio: number } | null = null;
  t.hours.forEach((hour, i) => {
    const rooms = t.rooms[i] ?? 0;
    if (rooms === 0) return;
    const ratio = (t.arrivals[i] ?? 0) / rooms;
    if (best === null || ratio > best.ratio) best = { hour, ratio };
  });
  const b = best as { hour: number; ratio: number } | null;
  if (b === null || b.ratio === 0) return null;
  return `Às ${b.hour}h chegam ${one(b.ratio)} pessoas por sala chamando, o horário mais apertado.`;
}

/** IND-12: as linhas de "o sistema está funcionando?", na ordem do protótipo. */
export function systemRows(s: Operations["system"]): { label: string; value: string }[] {
  const inTime = s.comeNow === 0 ? "sem medida" : `${Math.round((s.comeNowInTime / s.comeNow) * 100)}%`;
  return [
    { label: 'Chegaram até 20 min depois do "venha agora"', value: inTime },
    { label: 'Perderam a vez depois do "venha agora"', value: s.turnLost.toLocaleString("pt-BR") },
    { label: "Rechamadas", value: s.recalls.toLocaleString("pt-BR") },
    { label: "Pulos, quando a vez passa para o próximo", value: s.skips.toLocaleString("pt-BR") },
    { label: "Minutos em modo manual (sem internet)", value: `${s.manualMin.toLocaleString("pt-BR")} min` },
  ];
}

/** IND-13: a parte das vagas oferecidas que ficou sem ninguém; sem vagas contadas, nada. */
export function idleSlots(s: Operations["slots"]): number | null {
  if (s.offered === 0) return null;
  return Math.max(0, Math.round(((s.offered - s.taken) / s.offered) * 100));
}

/** RN-CHAM-04: os encaminhados para fora, por tipo (só os que tiveram alguém), e o total; `null` sem nenhum. */
const OUTSIDE_LABELS: [keyof Indicators["sections"]["referredOutside"], string][] = [
  ["upa", "UPA"],
  ["hospital", "Hospital"],
  ["maternity", "Maternidade"],
  ["caps", "CAPS"],
  ["other", "Outro serviço"],
  ["samu", "SAMU 192"],
];
export function outsideRows(
  counts: Indicators["sections"]["referredOutside"],
): { total: number; rows: { label: string; count: number }[] } | null {
  const rows = OUTSIDE_LABELS.filter(([k]) => counts[k] > 0).map(([k, label]) => ({ label, count: counts[k] }));
  if (rows.length === 0) return null;
  return { total: rows.reduce((a, r) => a + r.count, 0), rows };
}

/**
 * O resumo do topo (revisão de UI do gestor): a conclusão do período numa frase, com o nome da unidade ou da rede.
 * Atendidos com a variação, depois a espera e as faltas; o que não tem medida fica de fora.
 */
export function summaryHeadline(name: string, m: Indicators): string {
  const p = m.current.people;
  const when = m.from === m.to ? `em ${periodLabel(m)}` : `de ${periodLabel(m)}`;
  // A data abreviada já termina em ponto ("dez."): não repete.
  const end = (t: string) => (t.endsWith(".") ? t : `${t}.`);
  if (p.entered === 0) return end(`${name}: ninguém entrou numa fila ${when}`);
  const against = m.from === m.to ? "no mesmo dia da semana passada" : "no período anterior";
  const n = p.attended;
  let first = `${name} atendeu ${n.toLocaleString("pt-BR")} ${n === 1 ? "pessoa" : "pessoas"} ${when}`;
  const delta = change(n, m.previous.people.attended, "count");
  if (delta?.text === "igual") first += `, o mesmo que ${against}`;
  else if (delta) first += `, ${delta.text.slice(1)} ${delta.tone === "good" ? "a mais" : "a menos"} que ${against}`;
  const rest = [
    m.current.wait.averageMin === null ? null : `a espera média foi de ${m.current.wait.averageMin} min`,
    p.noShows === 0 ? null : `${rate(p.noShows, p.entered)}% faltaram`,
  ].filter((x) => x !== null);
  return rest.length === 0 ? end(first) : `${end(first)} ${capital(rest.join(", e "))}.`;
}

export type LiveUnit = {
  id: string;
  name: string;
  waiting: number;
  roomsCalling: number;
  roomsOpen: number;
  averageMin: number | null;
  /** "chamando" com sala chamando; "sem sala chamando" com gente esperando e nenhuma sala chamando. */
  state: { text: string; tone: "good" | "warn" | "neutral" };
};

/**
 * O agora de cada unidade, sem nomes (revisão de UI do gestor): as que têm gente ou sala aberta, da que tem mais
 * gente esperando para a que tem menos, e os nomes das outras numa linha. Nulo sem hoje no período.
 */
export function liveUnits(net: NetworkIndicators): { active: LiveUnit[]; idle: string[] } | null {
  if (net.units.every((u) => u.now === null)) return null;
  const active: LiveUnit[] = [];
  const idle: string[] = [];
  for (const u of [...net.units].sort((a, b) => (b.now?.waiting ?? 0) - (a.now?.waiting ?? 0))) {
    const now = u.now;
    if (!now || (now.waiting === 0 && now.roomsOpen === 0)) {
      idle.push(u.name);
      continue;
    }
    const state: LiveUnit["state"] =
      now.roomsCalling > 0
        ? { text: "chamando", tone: "good" }
        : now.waiting > 0
          ? { text: "sem sala chamando", tone: "warn" }
          : { text: "aberta", tone: "neutral" };
    active.push({ id: u.id, name: u.name, ...now, state });
  }
  return { active, idle };
}
