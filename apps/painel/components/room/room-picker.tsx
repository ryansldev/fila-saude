"use client";

import type { StationRoom, StationRooms } from "@fila-saude/schemas/queue";
import { useState } from "react";
import { Notice } from "@/components/form";
import { Button } from "@/components/ui/button";
import { RoomChoice } from "@/components/ui/room-card";
import { Search } from "@/components/ui/search";
import { cardText, groupRooms, lockText, ROOMS_PER_GROUP } from "@/lib/station-rooms";

/**
 * A lista "em qual sala você está?" (estacao-sala.md): a busca, as salas que chamam agora uma fila que a pessoa atende
 * e as de mais tarde hoje, no máximo 12 por grupo, e as que ela não atende só na busca, com o porquê.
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
  if (!list) return <Notice text={error} kind="error" />;
  const g = groupRooms(list.rooms, search, current);
  return (
    <div className="flex flex-col gap-6">
      <Search
        value={search}
        onChange={setSearch}
        label="Buscar sala ou fila"
        placeholder="buscar sala ou fila, ex.: consultório 12, cardiologia"
      />
      <Notice text={error} kind="error" />
      {g.empty ? (
        <p className="text-slate-600">Nenhuma sala ou fila com “{search.trim()}”. Confira o nome ou apague a busca.</p>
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
      {g.hidden.length > 0 ? (
        <div className="rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
          <ul className="flex flex-col gap-1">
            {g.hidden.slice(0, 3).map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          {g.hidden.length > 3 ? <p>e mais {g.hidden.length - 3}</p> : null}
        </div>
      ) : null}
      {!g.empty && g.now.length === 0 && g.later.length === 0 && !search.trim() ? (
        <p className="text-slate-600">Nenhuma sala chama hoje uma fila que você atende.</p>
      ) : null}
      <p className="text-sm text-slate-500">
        As salas de filas que você não atende hoje não aparecem. Busque pelo nome se procura uma delas.
      </p>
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
      <h3 className="font-black text-slate-700">
        {title} ({rooms.length})
      </h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
        {rooms.slice(0, shown).map((r) => {
          const t = cardText(r, group, list.timeZone);
          return (
            <li key={r.id}>
              <RoomChoice
                name={r.name}
                queue={t.queue}
                when={t.when}
                sub={t.sub}
                current={r.id === current}
                lock={lockText(r.occupancy, list.timeZone)}
                disabled={sending}
                onChoose={() => onChoose(r, false)}
                onTakeOver={() => onChoose(r, true)}
              />
            </li>
          );
        })}
      </ul>
      {rooms.length > shown ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="text" size="compact" onClick={() => setShown(shown + ROOMS_PER_GROUP)}>
            Mostrar mais {Math.min(ROOMS_PER_GROUP, rooms.length - shown)}
          </Button>
          <span className="text-sm text-slate-500">
            Mostrando {shown} de {rooms.length}. Busque pelo nome para achar mais rápido.
          </span>
        </div>
      ) : null}
    </section>
  );
}
