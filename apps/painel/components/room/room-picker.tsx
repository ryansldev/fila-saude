"use client";

import type { StationRoom, StationRooms } from "@fila-saude/schemas/queue";
import { Button } from "@fila-saude/ui/components/button";
import { SearchField } from "@fila-saude/ui/components/input-group";
import { RoomCard } from "@fila-saude/ui/components/room-card";
import { useState } from "react";
import { Notice } from "@/components/form";
import { cardText, groupRooms, lockText, ROOMS_PER_GROUP } from "@/lib/station-rooms";

/**
 * A lista "em qual sala você está?" (estacao-sala.md): a busca, as salas que chamam agora uma fila que a pessoa atende
 * e as de mais tarde hoje, no máximo 12 por grupo; as que ela não atende não aparecem.
 */
export function RoomPicker({
  list,
  error,
  current,
  sending,
  onChoose,
}: {
  list: StationRooms | null;
  error: string | null;
  current: string | null;
  sending: boolean;
  onChoose: (room: StationRoom, takeOver: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  if (!list) return <Notice text={error} />;
  const g = groupRooms(list.rooms, search, current);
  return (
    <div className="flex flex-col gap-6">
      <SearchField
        value={search}
        onChange={setSearch}
        label="Buscar sala ou fila"
        placeholder="buscar sala ou fila, como consultório 12 ou cardiologia"
        className="sm:w-md"
      />
      <Notice text={error} />
      {g.empty ? (
        <p className="text-neutral-600">
          Nenhuma sala ou fila sua com "{search.trim()}". Confira o nome ou apague a busca.
        </p>
      ) : null}
      <Group
        key={`now:${search}`}
        title="Você pode chamar agora"
        rooms={g.now}
        group="now"
        list={list}
        current={current}
        sending={sending}
        onChoose={onChoose}
      />
      <Group
        key={`later:${search}`}
        title="Mais tarde hoje"
        rooms={g.later}
        group="later"
        list={list}
        current={current}
        sending={sending}
        onChoose={onChoose}
      />
      {g.now.length === 0 && g.later.length === 0 && !search.trim() ? (
        <p className="text-neutral-600">Nenhuma sala chama hoje uma fila que você atende.</p>
      ) : null}
    </div>
  );
}

function Group({
  title,
  rooms,
  group,
  list,
  current,
  sending,
  onChoose,
}: {
  title: string;
  rooms: StationRoom[];
  group: "now" | "later";
  list: StationRooms;
  current: string | null;
  sending: boolean;
  onChoose: (room: StationRoom, takeOver: boolean) => void;
}) {
  const [shown, setShown] = useState(ROOMS_PER_GROUP);
  if (rooms.length === 0) return null;
  return (
    <section className="flex flex-col gap-3.5">
      <h3 className="font-semibold text-neutral-700">
        {title} ({rooms.length})
      </h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-4">
        {rooms.slice(0, shown).map((r) => {
          const t = cardText(r, group, list.timeZone);
          const lock = lockText(r.occupancy, list.timeZone);
          return (
            <li key={r.id} className="flex flex-col gap-2">
              <RoomCard
                name={r.name}
                queue={t.queue || undefined}
                lines={[t.when, t.sub].filter((l): l is string => Boolean(l))}
                current={r.id === current}
                locked={lock ? { pill: lock.pill, reason: lock.text } : null}
                disabled={sending}
                onClick={() => onChoose(r, false)}
              />
              {lock?.takeOver ? (
                <Button
                  variant="secondary"
                  size="compact"
                  disabled={sending}
                  onClick={() => onChoose(r, true)}
                  className="self-start"
                >
                  Assumir mesmo assim
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {rooms.length > shown ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="text" size="compact" onClick={() => setShown(shown + ROOMS_PER_GROUP)}>
            Mostrar mais {Math.min(ROOMS_PER_GROUP, rooms.length - shown)}
          </Button>
          <span className="text-sm text-muted-foreground">
            Mostrando {shown} de {rooms.length}. Busque pelo nome para achar mais rápido.
          </span>
        </div>
      ) : null}
    </section>
  );
}
