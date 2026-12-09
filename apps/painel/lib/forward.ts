import { firstName } from "@fila-saude/domain";
import type { RoomOperation } from "@fila-saude/schemas/queue";

// AD-085: finalizar encaminhando (design-system/estacao-encaminhar.md). Os destinos da fila nesta sessão, a escolha e
// o que dizer depois.

export type Destination = RoomOperation["destinations"][number];
/** A fila escolhida, ou "end" (não encaminhar). */
export type Choice = string | "end";

/** Já vem marcada a mais comum; sem ela, "não encaminhar"; sem destinos (a fila termina aqui), nada a escolher. */
export function defaultDestination(destinations: Destination[]): Choice | null {
  if (destinations.length === 0) return null;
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

/** A lista do campo: a mais comum primeiro, depois a ordem da fila e "não encaminhar" no fim. */
export const destinationOptions = (destinations: Destination[]): Choice[] => [
  ...destinations.filter((d) => d.mostCommon).map((d) => d.queueId),
  ...destinations.filter((d) => !d.mostCommon).map((d) => d.queueId),
  "end",
];

export const destinationLabel = (destinations: Destination[], choice: Choice): string =>
  choice === "end" ? "Não encaminhar" : (destinations.find((d) => d.queueId === choice)?.name ?? "");

/** A busca do campo ignora acento, maiúscula e espaços a mais; vazia, mostra tudo. */
export const matchesDestination = (label: string, query: string): boolean => plain(label).includes(plain(query));

/** Embaixo do campo, só da escolhida: o que acontece com a pessoa. */
export function whereText(destinations: Destination[], choice: Choice, name: string): string {
  const who = firstName(name);
  if (choice === "end") return `${who} não vai para outra fila: o atendimento termina aqui.`;
  return `${who} vai para a fila ${destinationLabel(destinations, choice)} na mesma sessão, com a mesma senha.`;
}

/** O que o comando de finalizar leva: o destino (`null`, não encaminhar); sem destinos, nada. */
export function forwardBody(destinations: Destination[], choice: Choice | null): { destination?: string | null } {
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
}: {
  ticket: string;
  name: string;
  destinations: Destination[];
  choice: Choice | null;
  /** O nome da cor confirmada (ex.: "Amarelo"), na fila que classifica. */
  color: string | null;
}): string | null {
  if (destinations.length === 0 || choice === null) return null;
  const who = `${ticket} ${firstName(name)}`;
  if (choice === "end") return `${who}: atendimento terminado aqui.`;
  const to = destinations.find((d) => d.queueId === choice)?.name ?? "";
  return `${who} vai para a fila ${to}, com a mesma senha${color ? ` e a cor ${color.toLowerCase()}` : ""}.`;
}
