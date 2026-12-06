import { firstName } from "@fila-saude/domain";
import type { RoomOperation } from "@fila-saude/schemas/queue";

// AD-085: finalizar encaminhando (design-system/estacao-encaminhar.md). Os destinos da fila nesta sessão, a escolha e
// o que dizer depois.

export type Destination = RoomOperation["destinations"][number];
/** A fila escolhida, ou "end" (não encaminhar). */
export type Choice = string | "end";

/** Sem busca, os 3 primeiros e "não encaminhar"; "mais opções" e a busca mostram 12 por vez. */
export const FIRST = 3;
export const STEP = 12;

/** Já vem marcada a mais comum; sem ela, "não encaminhar"; sem destinos (a fila termina aqui), nada a escolher. */
export function defaultDestination(destinations: Destination[]): Choice | null {
  if (destinations.length === 0) return null;
  return destinations.find((d) => d.mostCommon)?.queueId ?? "end";
}

/** Com mais de 4 opções (os destinos e "não encaminhar"), a busca. */
export const hasSearch = (destinations: Destination[]) => destinations.length + 1 > 4;

/** Sem acento, sem maiúscula e com os espaços juntos. */
const plain = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Os cartões à vista: a mais comum e depois a ordem da fila (a ordem não muda ao marcar). Sem busca, `limit` cartões
 * e "não encaminhar"; o marcado pela busca ou por "mais opções" (`pinned`) ocupa o 3º lugar quando a lista volta aos
 * 4. Com busca, até `max(limit, 12)`, sem "não encaminhar". `rest`: quantos ficam em "mais opções".
 */
export function visibleDestinations(
  destinations: Destination[],
  { query, limit, pinned }: { query: string; limit: number; pinned: string | null },
): { cards: Destination[]; showEnd: boolean; rest: number; empty: boolean } {
  const q = plain(query);
  let list = [...destinations.filter((d) => d.mostCommon), ...destinations.filter((d) => !d.mostCommon)];
  if (q) list = list.filter((d) => plain(d.name).includes(q));
  if (!q && limit === FIRST && pinned !== null) {
    const at = list.findIndex((d) => d.queueId === pinned);
    if (at >= FIRST) {
      const [moved] = list.splice(at, 1);
      if (moved) list.splice(FIRST - 1, 0, moved);
    }
  }
  const shown = q ? Math.max(limit, STEP) : limit;
  return {
    cards: list.slice(0, shown),
    showEnd: !q,
    rest: Math.max(0, list.length - shown),
    empty: list.length === 0,
  };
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
