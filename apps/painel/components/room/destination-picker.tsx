"use client";

import { firstName } from "@fila-saude/domain";
import { SearchSelect } from "@fila-saude/ui/components/search-select";
import { AmbulanceIcon, DoorOpenIcon, HospitalIcon, HouseIcon } from "lucide-react";
import { useId } from "react";
import { FormField, Text } from "@/components/form";
import {
  type Choice,
  type Destination,
  destinationLabel,
  destinationOptions,
  groupBefore,
  matchesDestination,
  outsideKind,
  placeField,
  whereText,
} from "@/lib/forward";

/**
 * "Para onde Ana vai?" (AD-085, design-system/estacao-encaminhar.md, rodada C): um campo com busca, entre a
 * classificação e os botões, já com a mais comum escolhida; "não encaminhar" no fim da lista. Embaixo, só da
 * escolhida, o que acontece com a pessoa. Para o médico (RN-CHAM-04, AD-088), o grupo "fora da unidade" e, escolhido um
 * tipo, o nome do local; a faixa embaixo fica laranja.
 */
export function DestinationPicker({
  destinations,
  choice,
  onChoose,
  name,
  refersOutside,
  place,
  onPlace,
  placeError,
}: {
  destinations: Destination[];
  choice: Choice | null;
  onChoose: (c: Choice) => void;
  /** O nome de quem está na sala (só o primeiro vai no título). */
  name: string;
  refersOutside: boolean;
  place: string;
  onPlace: (v: string) => void;
  placeError: string | null;
}) {
  const title = useId();
  const value = choice ?? "end";
  const options = destinationOptions(destinations, refersOutside);
  const field = placeField(value);
  const outside = outsideKind(value) !== null;
  const common = new Set(destinations.filter((d) => d.mostCommon).map((d) => d.queueId));
  return (
    <div className="flex flex-col gap-2">
      <h3 id={title} className="font-semibold text-foreground">
        Para onde {firstName(name)} vai?
      </h3>
      <SearchSelect
        items={options}
        value={value}
        onValueChange={onChoose}
        labelledBy={title}
        label={(c) => destinationLabel(destinations, c)}
        render={(c) =>
          c === "end"
            ? { icon: <HouseIcon />, title: "Não encaminhar", sub: "o atendimento termina aqui", tone: "muted" }
            : outsideKind(c)
              ? {
                  icon: outsideKind(c) === "samu" ? <AmbulanceIcon /> : <HospitalIcon />,
                  title: (
                    <>
                      {destinationLabel(destinations, c)}
                      <span className="rounded-full border border-warning-border bg-warning-bg px-2.5 text-xs font-semibold text-warning-ink">
                        fora da unidade
                      </span>
                    </>
                  ),
                  sub: "sai da fila desta unidade",
                  tone: "outside",
                }
              : {
                  icon: <DoorOpenIcon />,
                  title: (
                    <>
                      {destinationLabel(destinations, c)}
                      {common.has(c) ? (
                        <span className="rounded-full border border-brand-100 bg-brand-50 px-2.5 text-xs font-semibold text-primary">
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
        groupBefore={(c) => groupBefore(options, c)}
      />
      {field ? (
        <FormField label={field.label} error={placeError ?? undefined} className="max-w-[480px]">
          <Text value={place} onChange={onPlace} maxLength={80} placeholder="ex.: UPA Zona Norte, Hospital Regional" />
        </FormField>
      ) : null}
      <p
        className={
          outside
            ? "rounded-lg bg-warning-bg px-3.5 py-2.5 text-sm font-bold text-warning-ink"
            : "text-sm font-bold text-neutral-600"
        }
      >
        {whereText(destinations, value, name)}
      </p>
    </div>
  );
}
