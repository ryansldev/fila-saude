"use client";

import { firstName } from "@fila-saude/domain";
import { InfoIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DestinationCard } from "@/components/ui/destination-card";
import { Search } from "@/components/ui/search";
import { type Choice, type Destination, FIRST, hasSearch, STEP, visibleDestinations } from "@/lib/forward";

/**
 * "Para onde Ana vai?" (AD-085, design-system/estacao-encaminhar.md): os destinos sempre à vista, em cartões de
 * escolha única, entre a classificação e os botões. Só 4 cartões; o resto em "Mais opções" e na busca.
 */
export function DestinationPicker({
  destinations,
  choice,
  onChoose,
  name,
}: {
  destinations: Destination[];
  choice: Choice | null;
  onChoose: (c: Choice) => void;
  /** O nome de quem está na sala (só o primeiro vai no título). */
  name: string;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(FIRST);
  const [pinned, setPinned] = useState<string | null>(null);
  const shown = visibleDestinations(destinations, { query, limit, pinned });
  const choose = (id: Choice) => {
    // O marcado pela busca ou por "mais opções" fica no 3º lugar quando a lista volta aos 4 cartões.
    if (id !== "end" && (query.trim() !== "" || limit > FIRST)) setPinned(id);
    onChoose(id);
  };
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-extrabold text-slate-900">Para onde {firstName(name)} vai?</legend>
      <p className="text-sm text-slate-600">Já vem marcada a mais comum. Troque se for outro destino.</p>
      {hasSearch(destinations) ? (
        <Search
          value={query}
          onChange={(v) => {
            setQuery(v);
            setLimit(FIRST);
          }}
          placeholder="Ex.: cardiologia"
          label="Buscar destino"
        />
      ) : null}
      <div role="radiogroup" className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        {shown.empty ? (
          <p className="col-span-full flex items-start gap-2 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 font-bold text-amber-900">
            <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            Nenhum destino com “{query.trim()}”. Confira o nome ou apague a busca.
          </p>
        ) : null}
        {shown.cards.slice(0, FIRST).map((d) => (
          <DestinationCard
            key={d.queueId}
            checked={choice === d.queueId}
            onChoose={() => choose(d.queueId)}
            name={d.name}
            mostCommon={d.mostCommon}
            state="open"
            consequence="Na mesma sessão, com a mesma senha"
          />
        ))}
        {shown.showEnd ? (
          <DestinationCard
            checked={choice === "end"}
            onChoose={() => choose("end")}
            name="Não encaminhar"
            state="end"
            consequence="Ex.: só orientação"
          />
        ) : null}
        {shown.cards.slice(FIRST).map((d) => (
          <DestinationCard
            key={d.queueId}
            checked={choice === d.queueId}
            onChoose={() => choose(d.queueId)}
            name={d.name}
            mostCommon={d.mostCommon}
            state="open"
            consequence="Na mesma sessão, com a mesma senha"
          />
        ))}
      </div>
      {shown.rest > 0 ? (
        <div>
          <Button
            variant="secondary"
            size="compact"
            onClick={() => setLimit((l) => (query.trim() ? Math.max(l, STEP) : l) + STEP)}
          >
            Mais opções ({shown.rest})
          </Button>
        </div>
      ) : null}
    </fieldset>
  );
}
