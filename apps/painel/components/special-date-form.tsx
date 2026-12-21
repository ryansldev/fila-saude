"use client";

import type { SpecialDate } from "@fila-saude/domain";
import { SPECIAL_DATE_NAME_MAX } from "@fila-saude/schemas/unit";
import { Alert, AlertDescription } from "@fila-saude/ui/components/alert";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { Segmented } from "@fila-saude/ui/components/toggle-group";
import { useState } from "react";
import { FormField, Selection, Text } from "@/components/form";
import {
  type DateLink,
  type Draft,
  draftProblems,
  monthlyWarning,
  overlapWarnings,
  repeatOptions,
  setEndDate,
  setStartDate,
  toSpecialDate,
} from "@/lib/forms/special-date";

const UNTIL = [
  { value: "always", label: "Sempre" },
  { value: "date", label: "Até uma data" },
];

function Warning({ text }: { text: string }) {
  return (
    <Alert variant="warning">
      <AlertDescription>{text}</AlertDescription>
    </Alert>
  );
}

/**
 * Telas 5 e 6: uma data especial aberta no lugar da linha. "Pronto" fecha a linha; só o Salvar do painel grava.
 * Os erros aparecem embaixo do campo depois do primeiro "Pronto"; os avisos amarelos (todo mês nos dias 29 a 31 e
 * D4-b) não impedem nada.
 */
export function SpecialDateForm({
  initial,
  others,
  timeZone,
  onCancel,
  onDone,
}: {
  initial: Draft;
  /** As outras datas da unidade, para o aviso de qual data vale (D4-b). */
  others: SpecialDate[];
  timeZone: string;
  onCancel: () => void;
  onDone: (date: SpecialDate) => void;
}) {
  const [d, setD] = useState(initial);
  const [tried, setTried] = useState(false);
  const [link, setLink] = useState<DateLink>(null);
  const day = ([next, nextLink]: [Draft, DateLink]) => {
    setD(next);
    setLink(nextLink);
  };
  const problems = draftProblems(d);
  const errors = tried ? problems : {};
  const ready = Object.keys(problems).length === 0;
  const monthly = monthlyWarning(d);
  const overlaps = ready ? overlapWarnings(toSpecialDate(d), others, timeZone, Date.now()) : [];
  const set = (patch: Partial<Draft>) => setD({ ...d, ...patch });

  return (
    <Card size="sm" className="gap-4 px-3.5 ring-1 ring-primary">
      <FormField label="Nome" error={errors.name}>
        <Text
          value={d.name}
          maxLength={SPECIAL_DATE_NAME_MAX}
          suffix={`${d.name.length}/${SPECIAL_DATE_NAME_MAX}`}
          onChange={(name) => set({ name })}
        />
      </FormField>
      {/* Um campo por linha: lado a lado, a hora ficava cortada na largura do painel. */}
      <div className="flex flex-col gap-3">
        <FormField label="Começa" error={errors.start}>
          <div className="flex gap-2">
            <Text
              type="date"
              className="min-w-0 flex-1"
              value={d.startDate}
              onChange={(v) => day(setStartDate(d, v, link))}
            />
            <Text
              type="time"
              aria-label="Hora do começo"
              className="w-32 shrink-0"
              value={d.startTime}
              onChange={(startTime) => set({ startTime })}
            />
          </div>
        </FormField>
        <FormField label="Termina" error={errors.end}>
          <div className="flex gap-2">
            <Text
              type="date"
              className="min-w-0 flex-1"
              value={d.endDate}
              onChange={(v) => day(setEndDate(d, v, link))}
            />
            <Text
              type="time"
              aria-label="Hora do fim"
              className="w-32 shrink-0"
              value={d.endTime}
              onChange={(endTime) => set({ endTime })}
            />
          </div>
        </FormField>
      </div>
      <FormField label="A unidade fica" error={errors.open}>
        <div>
          <Segmented
            label="A unidade fica"
            options={[
              { id: "open", label: "Aberta", tone: "green" },
              { id: "closed", label: "Fechada", tone: "red" },
            ]}
            current={d.open === null ? "" : d.open ? "open" : "closed"}
            change={(id) => set({ open: id === "open" })}
          />
        </div>
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Repete" error={errors.repeat}>
          <Selection
            value={d.repeat}
            options={repeatOptions(d.startDate)}
            onChange={(repeat) => set({ repeat: repeat as Draft["repeat"] })}
          />
        </FormField>
        {d.repeat === "none" ? null : (
          <FormField label="Até" error={errors.until}>
            <div className="flex flex-col gap-2">
              <Selection
                value={d.until === null ? "always" : "date"}
                options={UNTIL}
                onChange={(v) => set({ until: v === "always" ? null : (d.until ?? "") })}
              />
              {d.until === null ? null : (
                <Text type="date" aria-label="Data do Até" value={d.until} onChange={(until) => set({ until })} />
              )}
            </div>
          </FormField>
        )}
      </div>
      {monthly ? <Warning text={monthly} /> : null}
      {overlaps.map((text) => (
        <Warning key={text} text={text} />
      ))}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="text" size="compact" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          type="button"
          size="compact"
          onClick={() => {
            setTried(true);
            if (ready) onDone(toSpecialDate(d));
          }}
        >
          Pronto
        </Button>
      </div>
    </Card>
  );
}
