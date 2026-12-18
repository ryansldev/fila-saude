import { firstName } from "@fila-saude/domain";
import type { OutsideKind, RoomOperation } from "@fila-saude/schemas/queue";

// AD-085: finalizar encaminhando (design-system/estacao-encaminhar.md). Os destinos da fila nesta sessão, a escolha e
// o que dizer depois.

export type Destination = RoomOperation["destinations"][number];
/** A fila escolhida, "end" (não encaminhar) ou `out:<tipo>`, para fora da unidade (RN-CHAM-04, só o médico). */
export type Choice = string | "end";

/** RN-CHAM-04 (AD-088): os tipos de fora da unidade, na ordem do protótipo. */
export const OUTSIDE: { kind: OutsideKind; label: string }[] = [
  { kind: "upa", label: "Pronto atendimento (UPA)" },
  { kind: "hospital", label: "Hospital (pronto-socorro)" },
  { kind: "maternity", label: "Maternidade" },
  { kind: "caps", label: "CAPS (saúde mental)" },
  { kind: "other", label: "Outro serviço" },
  { kind: "samu", label: "Remoção pelo SAMU 192" },
];
const OUT = "out:";

/** O tipo de fora da escolha; `null` numa fila da unidade ou em "não encaminhar". */
export function outsideKind(choice: Choice | null): OutsideKind | null {
  if (!choice?.startsWith(OUT)) return null;
  return OUTSIDE.find((o) => `${OUT}${o.kind}` === choice)?.kind ?? null;
}

/**
 * Já vem marcada a mais comum; sem ela, "não encaminhar"; sem destinos (a fila termina aqui), nada a escolher, a não
 * ser para o médico, que pode encaminhar para fora (aí começa em "não encaminhar").
 */
export function defaultDestination(destinations: Destination[], refersOutside = false): Choice | null {
  if (destinations.length === 0) return refersOutside ? "end" : null;
  return destinations.find((d) => d.mostCommon)?.queueId ?? "end";
}

/** Sem acento, sem maiúscula e com os espaços juntos. */
const plain = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** A lista do campo: a mais comum primeiro, depois a ordem da fila, as de fora (só o médico) e "não encaminhar". */
export const destinationOptions = (destinations: Destination[], refersOutside = false): Choice[] => [
  ...destinations.filter((d) => d.mostCommon).map((d) => d.queueId),
  ...destinations.filter((d) => !d.mostCommon).map((d) => d.queueId),
  ...(refersOutside ? OUTSIDE.map((o) => `${OUT}${o.kind}`) : []),
  "end",
];

/** O rótulo do grupo que começa nesta opção: "nesta unidade" na primeira fila, "fora da unidade" no primeiro tipo. */
export function groupBefore(options: Choice[], choice: Choice): string | undefined {
  if (!options.some((o) => outsideKind(o))) return undefined;
  const first = options.find((o) => o !== "end" && !outsideKind(o));
  if (choice === first) return "nesta unidade";
  return choice === options.find((o) => outsideKind(o)) ? "fora da unidade" : undefined;
}

export const destinationLabel = (destinations: Destination[], choice: Choice): string => {
  if (choice === "end") return "Não encaminhar";
  const kind = outsideKind(choice);
  if (kind) return OUTSIDE.find((o) => o.kind === kind)?.label ?? "";
  return destinations.find((d) => d.queueId === choice)?.name ?? "";
};

/** O campo do nome do local: obrigatório em "outro serviço", nenhum no SAMU (a regulação decide), opcional no resto. */
export function placeField(choice: Choice | null): { label: string; required: boolean } | null {
  const kind = outsideKind(choice);
  if (kind === null || kind === "samu") return null;
  return kind === "other"
    ? { label: "Para onde?", required: true }
    : { label: "Para onde, exatamente? (opcional)", required: false };
}

/** O erro do campo do nome ao encaminhar: só em "outro serviço" sem nome. */
export const placeError = (choice: Choice | null, place: string): string | null =>
  placeField(choice)?.required && !place.trim() ? "Escreva para onde a pessoa vai." : null;

/** A busca do campo ignora acento, maiúscula e espaços a mais; vazia, mostra tudo. */
export const matchesDestination = (label: string, query: string): boolean => plain(label).includes(plain(query));

/** Embaixo do campo, só da escolhida: o que acontece com a pessoa. */
export function whereText(destinations: Destination[], choice: Choice, name: string): string {
  const who = firstName(name);
  if (choice === "end") return `${who} não vai para outra fila: o atendimento termina aqui.`;
  if (outsideKind(choice)) return `${who} sai da fila desta unidade.`;
  return `${who} vai para a fila ${destinationLabel(destinations, choice)} na mesma sessão, com a mesma senha.`;
}

/** O que o comando de finalizar leva: o destino (`null`, não encaminhar) ou o de fora; sem destinos, nada. */
export function forwardBody(
  destinations: Destination[],
  choice: Choice | null,
  place = "",
): { destination?: string | null; outside?: { kind: OutsideKind; place: string | null } } {
  const kind = outsideKind(choice);
  if (kind) return { outside: { kind, place: kind === "samu" ? null : place.trim() || null } };
  if (destinations.length === 0 || choice === null) return {};
  return { destination: choice === "end" ? null : choice };
}

/**
 * A faixa depois de finalizar. "a fila X" no lugar de "à X"/"ao X": o nome da fila é livre e não diz o gênero; o da
 * pessoa também não ("Ana", sem artigo).
 */
export function outcomeText({
  ticket,
  name,
  destinations,
  choice,
  color,
  place = "",
}: {
  ticket: string;
  name: string;
  destinations: Destination[];
  choice: Choice | null;
  place?: string;
  /** O nome da cor confirmada (ex.: "Amarelo"), na fila que classifica. */
  color: string | null;
}): string | null {
  const who = `${ticket} ${firstName(name)}`;
  if (outsideKind(choice)) {
    const where = place.trim() && outsideKind(choice) !== "samu" ? `, ${place.trim()}` : "";
    return `${who}: encaminhamento para ${destinationLabel(destinations, choice as Choice)}${where}.`;
  }
  if (destinations.length === 0 || choice === null) return null;
  if (choice === "end") return `${who}: atendimento terminado aqui.`;
  const to = destinations.find((d) => d.queueId === choice)?.name ?? "";
  return `${who} vai para a fila ${to}, com a mesma senha${color ? ` e a cor ${color.toLowerCase()}` : ""}.`;
}
