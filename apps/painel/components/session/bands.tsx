"use client";

import { Button } from "@fila-saude/ui/components/button";
import { PlusIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { FormField, Text } from "@/components/form";
import { type BandInput, bandsProblem, editBand } from "@/lib/forms/session";

/** RN-SES-06: o horário em faixas (até três, como o Google Agenda em cadeia); o vão entre duas é a pausa das salas. */
export function Bands({
  bands,
  error,
  onChange,
}: {
  bands: BandInput[];
  error: string | undefined;
  onChange: (bands: BandInput[]) => void;
}) {
  // O que vem depois anda junto (editBand): o início leva o fim, e o fim leva as faixas seguintes. A conta parte das
  // faixas de quando o campo ganhou o foco: o campo de hora avisa a cada tecla ("01:00" antes de "14:00").
  // Se as faixas mudaram por fora (o formulário recarregou), a conta volta a partir delas.
  const [before, setBefore] = useState<BandInput[] | null>(null);
  const sent = useRef<BandInput[] | null>(null);
  // O aviso na hora só depois de mexer: a sessão gravada pela API pode não caber no formulário.
  const [touched, setTouched] = useState(false);
  const swap = (i: number, part: keyof BandInput, hour: string) => {
    const base = before !== null && bands === sent.current ? before : bands;
    if (base === bands) setBefore(bands);
    const next = editBand(base, i, part, hour);
    sent.current = next;
    setTouched(true);
    onChange(next);
  };
  const editing = { onFocus: () => setBefore(bands), onBlur: () => setBefore(null) };
  // A próxima faixa começa uma hora depois do fim da última (o almoço comum) e dura quatro.
  const next = (): BandInput => {
    const [h = 12, m = 0] = (bands.at(-1)?.end ?? "12:00").split(":").map(Number);
    const at = (plus: number) => `${String(Math.min(h + plus, 23)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    return { start: at(1), end: at(5) };
  };
  return (
    <FormField label="Horário" error={error ?? (touched ? bandsProblem(bands) : null) ?? undefined}>
      <div className="flex flex-col gap-2">
        {bands.map((b, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: faixas editáveis sem id próprio
          <div key={i} className="flex items-center gap-2">
            <Text
              type="time"
              required
              aria-label={`Início do horário ${i + 1}`}
              className="w-28"
              value={b.start}
              onChange={(hour) => swap(i, "start", hour)}
              {...editing}
            />
            <span className="text-sm text-muted-foreground">às</span>
            <Text
              type="time"
              required
              aria-label={`Fim do horário ${i + 1}`}
              className="w-28"
              value={b.end}
              onChange={(hour) => swap(i, "end", hour)}
              {...editing}
            />
            {bands.length > 1 ? (
              <Button
                type="button"
                variant="text"
                size="icon"
                aria-label={`Remover o horário ${i + 1}`}
                title="Remover horário"
                onClick={() => onChange(bands.filter((_, k) => k !== i))}
              >
                <XIcon />
              </Button>
            ) : null}
          </div>
        ))}
        {bands.length < 3 ? (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            className="self-start"
            onClick={() => onChange([...bands, next()])}
          >
            <PlusIcon data-icon="inline-start" />
            Adicionar horário
          </Button>
        ) : null}
        {bands.length > 1 ? (
          <p className="text-sm text-muted-foreground">No intervalo entre os horários, nenhuma sala chama.</p>
        ) : null}
      </div>
    </FormField>
  );
}
