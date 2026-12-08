import { instantToLocal, OCCUPATIONS } from "@fila-saude/domain";
import type { RoomOccupancy, StationRoom } from "@fila-saude/schemas/queue";

// "Em qual sala você está?" (estacao-sala.md): a lista por disponibilidade, a busca e o cadeado da sala em uso.

export const ROOMS_PER_GROUP = 12;

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

const queuesOf = (r: StationRoom) => [...(r.now ? [r.now] : []), ...r.later];
const servesNow = (r: StationRoom) => r.now?.serves === true;
const servesLater = (r: StationRoom) => r.later.some((s) => s.serves);

function matches(r: StationRoom, search: string): boolean {
  const terms = search.split(",").map(plain).filter(Boolean);
  if (terms.length === 0) return true;
  const hay = [r.name, ...queuesOf(r).map((s) => s.queue)].map(plain);
  return terms.some((t) => hay.some((h) => h.includes(t)));
}

/**
 * Os grupos da lista: "você pode chamar agora" e "mais tarde hoje". As salas de filas que a pessoa não atende não
 * aparecem, nem na busca. `empty`: a busca não achou nenhuma sala que ela possa escolher.
 */
export function groupRooms(rooms: StationRoom[], search: string, current: string | null = null) {
  const found = rooms.filter((r) => matches(r, search));
  // A sala em que a pessoa está aparece sempre (em "agora"), para ela ver onde está ao trocar.
  const shown = (r: StationRoom) => r.id === current || servesNow(r);
  const now = found.filter(shown);
  const later = found.filter((r) => !shown(r) && servesLater(r));
  return { now, later, empty: search.trim() !== "" && now.length === 0 && later.length === 0 };
}

const occupations = (list: readonly string[]) =>
  list.map((o) => OCCUPATIONS[o as keyof typeof OCCUPATIONS]?.label.toLowerCase() ?? o).join(" ou ");

const hour = (iso: string, timeZone: string) => instantToLocal(Date.parse(iso), timeZone).slice(11, 16);

/** O cartão: a pílula da fila e o horário; em "mais tarde", embaixo, o que a sala faz agora. */
export function cardText(r: StationRoom, group: "now" | "later", timeZone: string) {
  if (group === "now" && r.now) return { queue: r.now.queue, when: `até ${hour(r.now.until, timeZone)}`, sub: null };
  const next = r.later.find((s) => s.serves) ?? r.later[0];
  return {
    queue: next?.queue ?? "",
    when: next ? `a partir das ${hour(next.from, timeZone)}` : "",
    sub: r.now ? `agora: ${r.now.queue}, de ${occupations(r.now.occupations)}` : "nada nesta sala agora",
  };
}

/** A sala de outra pessoa (AD-086): a pílula, o motivo e se dá para "assumir mesmo assim". `null`: livre ou sua. */
export function lockText(o: RoomOccupancy, timeZone: string): { pill: string; text: string; takeOver: boolean } | null {
  switch (o.kind) {
    case "free":
    case "mine":
      return null;
    case "serving":
      // Sem o nome (a fila não é de quem vê): só a senha.
      return {
        pill: o.patient ? `atendendo ${o.ticket}: ${o.patient}` : `atendendo ${o.ticket}`,
        text: `Em atendimento há ${o.sinceMin} min. Não dá para assumir até o atendimento${o.patient ? ` de ${o.patient}` : ""} terminar.`,
        takeOver: false,
      };
    case "paused":
      return {
        pill: `em pausa: ${o.name}`,
        text: `${o.until ? `Em pausa até ${hour(o.until, timeZone)}` : "Em pausa, sem hora de volta"}. Não dá para assumir uma sala em pausa.`,
        takeOver: false,
      };
    case "in_use":
      return {
        pill: `em uso: ${o.name}`,
        text: `Sala livre, última ação há ${o.idleMin} min. Libera para assumir com 30 min parada; antes, peça para ${o.name} sair.`,
        takeOver: false,
      };
    case "idle":
      return o.canTakeOver
        ? {
            pill: `em uso: ${o.name}`,
            text: `Tela parada há ${o.idleMin} min. Se ${o.name} já saiu, você pode assumir.`,
            takeOver: true,
          }
        : {
            pill: `em uso: ${o.name}`,
            text: "Você já assumiu 3 salas na última hora. Para outra, fale com a coordenação.",
            takeOver: false,
          };
  }
}

/** A sala guardada neste computador e o dia em que a pessoa confirmou que estava nela. */
export type SavedRoom = { roomId: string; confirmedOn: string | null };

export const savedFor = (roomId: string, today: string): SavedRoom => ({ roomId, confirmedOn: today });

/** Lê o que ficou guardado; o formato de antes (só o id da estação) vale, sem a confirmação. */
export function parseSaved(raw: string | null): SavedRoom | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<SavedRoom>;
    if (typeof v?.roomId === "string") return { roomId: v.roomId, confirmedOn: v.confirmedOn ?? null };
  } catch {
    // o formato antigo: só o id
  }
  return { roomId: raw, confirmedOn: null };
}

/** No primeiro acesso do dia, a estação pergunta se a pessoa está na sala guardada (o computador pode ter mudado). */
export const needsConfirm = (saved: SavedRoom, today: string) => saved.confirmedOn !== today;

type Occupant = { mine: boolean; tookOver: boolean } | null;

/**
 * Tiraram a pessoa da sala (SL34): a sala ficou livre ou outra pessoa entrou depois de liberarem. Volta à escolha, sem
 * a sala guardada. Quem foi substituído por "assumir" fica, com a faixa e o "não fui eu que saí" (AD-086). Enquanto a
 * própria pessoa troca de sala ou sai (`moving`), a sala antiga liberada não conta: a resposta do servidor decide.
 */
export function expelledFromRoom(s: {
  mode: string;
  roomId: string | null;
  opRoomId: string | null;
  occupant: Occupant | undefined;
  moving: boolean;
}): boolean {
  if (s.mode !== "in" || s.moving || s.roomId === null || s.opRoomId !== s.roomId || s.occupant === undefined)
    return false;
  return s.occupant === null || (!s.occupant.mine && !s.occupant.tookOver);
}
