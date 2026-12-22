import type { RoomListItem } from "@fila-saude/schemas/room";
import type { Session } from "@fila-saude/schemas/session";
import { bandsText, timeForScreen } from "./session";

export type RoomDay = { key: string; queueId: string; open: boolean; text: string };

/** O que a sala chama no dia: cada sessão (menos as canceladas) com a fila dela e o horário, na ordem do dia. */
export function roomDay(roomId: string, sessions: Session[], timeZone: string): RoomDay[] {
  return sessions
    .filter((s) => s.state !== "cancelled")
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .flatMap((s) =>
      s.rooms
        .filter((r) => r.roomId === roomId)
        .map((r) => ({
          key: `${s.id}-${r.queueId}`,
          queueId: r.queueId,
          open: s.state === "open",
          text: `${bandsText(s, timeZone).join(" e ")}${s.state === "open" ? ", aberta" : s.state === "closed" ? ", encerrada" : ""}`,
        })),
    );
}

/** A última ação de quem está na sala, pela hora (a lista não se atualiza sozinha); de outro dia, com a data. */
export function lastActionText(o: NonNullable<RoomListItem["occupant"]>, today: string, timeZone: string): string {
  const { data, hour } = timeForScreen(o.lastActionAt, timeZone);
  return data === today
    ? `última ação às ${hour}`
    : `última ação em ${data.slice(8, 10)}/${data.slice(5, 7)}, às ${hour}`;
}
