"use client";

import { firstName } from "@fila-saude/domain";
import { DoorOpenIcon, HouseIcon } from "lucide-react";
import { useId } from "react";
import { Combobox } from "@/components/ui/combobox";
import {
  type Choice,
  type Destination,
  destinationLabel,
  destinationOptions,
  matchesDestination,
  whereText,
} from "@/lib/forward";

/**
 * "Para onde Ana vai?" (AD-085, design-system/estacao-encaminhar.md, rodada C): um campo com busca, entre a
 * classificação e os botões, já com a mais comum escolhida; "não encaminhar" no fim da lista. Embaixo, só da
 * escolhida, o que acontece com a pessoa.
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
  const title = useId();
  const value = choice ?? "end";
  const common = new Set(destinations.filter((d) => d.mostCommon).map((d) => d.queueId));
  return (
    <div className="flex flex-col gap-2">
      <h3 id={title} className="font-extrabold text-slate-900">
        Para onde {firstName(name)} vai?
      </h3>
      <Combobox
        items={destinationOptions(destinations)}
        value={value}
        onValueChange={onChoose}
        labelledBy={title}
        label={(c) => destinationLabel(destinations, c)}
        render={(c) =>
          c === "end"
            ? { icon: <HouseIcon />, title: "Não encaminhar", sub: "o atendimento termina aqui", muted: true }
            : {
                icon: <DoorOpenIcon />,
                title: (
                  <>
                    {destinationLabel(destinations, c)}
                    {common.has(c) ? (
                      <span className="rounded-full border border-[#cfe3f7] bg-[#eaf3fc] px-2.5 text-xs font-extrabold text-[var(--ds-action)]">
                        a mais comum
                      </span>
                    ) : null}
                  </>
                ),
                sub: "mesma sessão, mesma senha",
              }
        }
        match={matchesDestination}
        searchLabel="Buscar destino"
        searchPlaceholder="buscar destino"
        empty="Nenhum destino com esse nome. Confira o nome."
        separatorBefore="end"
      />
      <p className="text-sm font-bold text-slate-600">{whereText(destinations, value, name)}</p>
    </div>
  );
}
