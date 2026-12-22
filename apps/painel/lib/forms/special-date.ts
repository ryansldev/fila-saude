import { type Repeat, replacedSpecialDates, replacingSpecialDates, type SpecialDate } from "@fila-saude/domain";
import { specialDateSchema } from "@fila-saude/schemas/unit";
import { validateClient } from "@/lib/forms/errors";

/** Tela 5: a data especial no formulário, com data e hora em campos separados; vazio = ainda não escolhido. */
export type Draft = {
  name: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  open: boolean | null;
  repeat: Repeat;
  /** D2-a: nulo = "Sempre"; texto (mesmo vazio) = "Até uma data". */
  until: string | null;
};

/** 2026-12-10: a nova data abre em branco; só "Repete" e "Até" têm padrão decidido (Não repete, Sempre). */
export const EMPTY_DRAFT: Draft = {
  name: "",
  startDate: "",
  startTime: "",
  endDate: "",
  endTime: "",
  open: null,
  repeat: "none",
  until: null,
};

export function draftFrom(d: SpecialDate): Draft {
  return {
    name: d.name,
    startDate: d.start.slice(0, 10),
    startTime: d.start.slice(11),
    endDate: d.end.slice(0, 10),
    endTime: d.end.slice(11),
    open: d.open,
    repeat: d.repeat,
    until: d.until ?? null,
  };
}

/** A data como a API guarda; "Até" só vale para a que repete. */
export function toSpecialDate(d: Draft): SpecialDate {
  return {
    name: d.name.trim(),
    start: `${d.startDate}T${d.startTime}`,
    end: `${d.endDate}T${d.endTime}`,
    open: d.open ?? false,
    repeat: d.repeat,
    until: d.repeat === "none" ? null : d.until,
  };
}

const WEEKDAY = ["no domingo", "na segunda", "na terça", "na quarta", "na quinta", "na sexta", "no sábado"];

/** D1-b e tela 5: as 5 opções de "Repete", com o dia tirado do começo ("Toda semana, na sexta"). */
export function repeatOptions(startDate: string): { value: Repeat; label: string }[] {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(startDate);
  const weekday = valid ? `, ${WEEKDAY[new Date(`${startDate}T00:00Z`).getUTCDay()]}` : "";
  return [
    { value: "none", label: "Não repete" },
    { value: "weekly", label: `Toda semana${weekday}` },
    { value: "biweekly", label: `A cada 2 semanas${weekday}` },
    { value: "monthly", label: `Todo mês${valid ? `, no dia ${Number(startDate.slice(8))}` : ""}` },
    { value: "yearly", label: `Todo ano${valid ? `, em ${startDate.slice(8)}/${startDate.slice(5, 7)}` : ""}` },
  ];
}

const MONTHLY: Record<string, string> = {
  "29": "Fevereiro só tem o dia 29 em ano bissexto. Nos outros anos, esta data não acontece em fevereiro.",
  "30": "Fevereiro não tem o dia 30. Nesse mês, esta data não acontece.",
  "31": "Nem todo mês tem o dia 31. Em fevereiro, abril, junho, setembro e novembro, esta data não acontece.",
};

/** Fim no dia 29 a 31 de quem começa até o dia 28 (2026-12-10): a duração se mantém e o fim passa para o mês seguinte. */
const MONTHLY_END: Record<string, string> = {
  "29": "Fevereiro só tem o dia 29 em ano bissexto. Nos outros anos, esta data termina no começo de março.",
  "30": "Fevereiro não tem o dia 30. Nesse mês, esta data termina no começo de março.",
  "31": "Nem todo mês tem o dia 31. Em fevereiro, abril, junho, setembro e novembro, esta data termina no começo do mês seguinte.",
};

/**
 * "Todo mês" (o aviso amarelo sob "Repete"): começar no dia 29 a 31 pula os meses sem esse dia (2026-12-09);
 * começar até o 28 e terminar no 29 a 31 do mesmo mês leva o fim ao mês seguinte nos meses curtos (2026-12-10).
 */
export function monthlyWarning(d: Draft): string | null {
  if (d.repeat !== "monthly") return null;
  const skips = MONTHLY[d.startDate.slice(8, 10)];
  if (skips) return skips;
  const sameMonth = d.endDate !== "" && d.endDate.slice(0, 7) === d.startDate.slice(0, 7);
  return sameMonth ? (MONTHLY_END[d.endDate.slice(8, 10)] ?? null) : null;
}

/**
 * Tela 6: os erros por campo (`name`, `start`, `end`, `open`, `repeat`, `until`); vazio = pode fechar com "Pronto".
 * Primeiro o que falta preencher; depois as regras do schema, as mesmas da API (E1-b, D3-a, B3-a, texto 6, B6-a).
 */
export function draftProblems(d: Draft): Record<string, string> {
  const missing: Record<string, string> = {};
  if (!d.name.trim()) missing.name = "Escreva o nome.";
  if (!d.startDate || !d.startTime) missing.start = "Escolha a data e a hora.";
  if (!d.endDate || !d.endTime) missing.end = "Escolha a data e a hora.";
  if (d.open === null) missing.open = "Escolha aberta ou fechada.";
  if (d.repeat !== "none" && d.until === "") missing.until = 'Escolha a data do "Até".';
  if (Object.keys(missing).length > 0) return missing;
  return validateClient(specialDateSchema, toSpecialDate(d))?.fields ?? {};
}

const REPEAT_TEXT: Record<Repeat, string> = {
  none: "não repete",
  weekly: "toda semana",
  biweekly: "a cada 2 semanas",
  monthly: "todo mês",
  yearly: "todo ano",
};
const OTHER_TIMES: Record<Exclude<Repeat, "none">, string> = {
  weekly: "Nas outras semanas",
  biweekly: "Nas outras semanas",
  monthly: "Nos outros meses",
  yearly: "Nos outros anos",
};

const dmy = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
const about = (d: SpecialDate) => `"${d.name}", ${REPEAT_TEXT[d.repeat]} e ${d.open ? "aberta" : "fechada"}`;

/**
 * D4-b (2026-12-10): o aviso amarelo de qual data vale onde a nova se sobrepõe a outra. A frase muda com a
 * repetição da outra, e o nome vai entre aspas, sem artigo; a nova que perde também avisa.
 */
export function overlapWarnings(fresh: SpecialDate, others: SpecialDate[], timeZone: string, now: number): string[] {
  const wins = replacedSpecialDates(fresh, others, timeZone, now).map(({ date, day }) =>
    date.repeat === "none"
      ? `Em ${dmy(day)} esta data vale no lugar de ${about(date)}, onde as duas se encontram.`
      : `Em ${dmy(day)} esta data vale no lugar de ${about(date)}. ${OTHER_TIMES[date.repeat]}, "${date.name}" continua.`,
  );
  const loses = replacingSpecialDates(fresh, others, timeZone, now).map(
    ({ date, day }) => `Em ${dmy(day)}, ${about(date)}, vale no lugar desta data.`,
  );
  return [...wins, ...loses];
}

/**
 * "Pronto" guarda a data na lista: a nova (`original` nulo) entra no fim; a editada troca a própria data, achada
 * pela referência, não pela posição (outra pode ter sido removida com o formulário aberto).
 */
export function saveSpecialDate(dates: SpecialDate[], original: SpecialDate | null, next: SpecialDate): SpecialDate[] {
  return original === null ? [...dates, next] : dates.map((d) => (d === original ? next : d));
}

/** Qual dia foi preenchido pelo outro e ainda o acompanha: o término ("end"), o começo ("start") ou nenhum. */
export type DateLink = "start" | "end" | null;

/**
 * 2026-12-10: o dia do começo preenche o término vazio, e vice-versa. O dia copiado acompanha o outro até a gestora
 * mexer nele, porque o campo do navegador entrega o ano tecla a tecla (0002, 0020, 0202, 2026). Apagar não copia.
 */
export function setStartDate(d: Draft, startDate: string, link: DateLink): [Draft, DateLink] {
  if (startDate !== "" && (link === "end" || d.endDate === "")) return [{ ...d, startDate, endDate: startDate }, "end"];
  return [{ ...d, startDate }, link === "start" ? null : link];
}

export function setEndDate(d: Draft, endDate: string, link: DateLink): [Draft, DateLink] {
  if (endDate !== "" && (link === "start" || d.startDate === ""))
    return [{ ...d, endDate, startDate: endDate }, "start"];
  return [{ ...d, endDate }, link === "end" ? null : link];
}
