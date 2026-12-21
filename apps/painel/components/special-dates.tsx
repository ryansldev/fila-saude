"use client";

import type { SpecialDate } from "@fila-saude/domain";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { SpecialDateForm } from "@/components/special-date-form";
import { draftFrom, EMPTY_DRAFT, saveSpecialDate } from "@/lib/forms/special-date";
import { specialDateRows, specialDatesCount } from "@/lib/forms/time";

/** O estado da data especial como pílula: verde aberta, vermelha fechada (Q1: a linha não repete o estado). */
export function OpenPill({ open }: { open: boolean }) {
  return <Badge variant={open ? "success" : "danger"}>{open ? "aberta" : "fechada"}</Badge>;
}

/**
 * Tela 4: as datas especiais da unidade, no painel lateral. A ordem é a da próxima vez (P3-a); remover não pede
 * confirmação, porque nada é gravado antes do Salvar, e Cancelar desfaz (12-a). No limite de 50, o botão fica
 * desligado com o motivo (B6-a, texto 5).
 */
export function SpecialDates({
  dates,
  change,
  timeZone,
}: {
  dates: SpecialDate[];
  change: (dates: SpecialDate[]) => void;
  timeZone: string;
}) {
  const now = Date.now();
  const rows = specialDateRows(dates, now, timeZone);
  const count = specialDatesCount(dates, now, timeZone);
  // A data aberta no formulário: a própria data guardada (achada pela referência), ou "new" para uma nova.
  const [editing, setEditing] = useState<SpecialDate | "new" | null>(null);
  const form = (original: SpecialDate | "new") => (
    <SpecialDateForm
      initial={original === "new" ? EMPTY_DRAFT : draftFrom(original)}
      others={dates.filter((d) => d !== original)}
      timeZone={timeZone}
      onCancel={() => setEditing(null)}
      onDone={(date) => {
        change(saveSpecialDate(dates, original === "new" ? null : original, date));
        setEditing(null);
      }}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      {rows.length > 0 ? (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {rows.map((r) =>
              editing !== null && editing === dates[r.index] ? (
                <li key={r.index}>{form(editing)}</li>
              ) : (
                <li key={r.index} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="flex flex-1 flex-col">
                    <b className="text-sm text-foreground">{r.name}</b>
                    <span className="text-sm text-neutral-600">{r.line}</span>
                  </div>
                  <OpenPill open={r.open} />
                  <Button
                    type="button"
                    variant="text"
                    size="compact"
                    onClick={() => setEditing(dates[r.index] ?? null)}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="text"
                    size="icon"
                    aria-label={`Remover ${r.name}`}
                    title={`Remover ${r.name}`}
                    onClick={() => change(dates.filter((_, i) => i !== r.index))}
                  >
                    <XIcon />
                  </Button>
                </li>
              ),
            )}
          </ul>
        </Card>
      ) : null}
      {editing === "new" ? (
        form("new")
      ) : (
        <div className="flex flex-col gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="compact"
            className="self-start"
            disabled={count.full}
            onClick={() => setEditing("new")}
          >
            <PlusIcon data-icon="inline-start" />
            Adicionar data especial
          </Button>
          {count.limit ? <span className="text-xs text-muted-foreground">{count.limit}</span> : null}
        </div>
      )}
    </div>
  );
}
