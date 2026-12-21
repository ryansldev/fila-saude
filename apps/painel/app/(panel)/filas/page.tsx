"use client";

import { OCCUPATIONS } from "@fila-saude/domain";
import type { Queue } from "@fila-saude/schemas/queues";
import { Button } from "@fila-saude/ui/components/button";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { TableCell, TableRow } from "@fila-saude/ui/components/table";
import { CopyIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { DataTable, Notice } from "@/components/form";
import { RowActions } from "@/components/page";
import { QueueWizard, type WizardMode } from "@/components/queue/queue-wizard";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { draftFromQueue, duplicateDraft, EMPTY_DRAFT, type QueueDraft } from "@/lib/forms/queue";
import { useList } from "@/lib/use-list";

const CHANNEL: Record<string, string> = {
  app: "app",
  app_referral: "app com requisição",
  desk: "balcão",
  regulation: "regulação",
  forward: "encaminhada",
};

type Open = { mode: WizardMode; initial: QueueDraft; id: string | null };

/** AD-085: as filas da unidade; criar, editar e duplicar abrem a tela passo a passo (painel-fila.md). */
export default function Queues() {
  const api = useApi();
  const { current } = useCurrentUnit(["configure_queues_sessions_rooms_tv"]);
  const queues = useList<Queue>(current ? `/v1/panel/units/${current}/queues` : null);
  const [open, setOpen] = useState<Open | null>(null);
  const name = (id: string) => queues.items.find((q) => q.id === id)?.name ?? "?";

  if (open)
    return (
      <QueueWizard
        key={`${open.mode}-${open.id}`}
        mode={open.mode}
        initial={open.initial}
        others={queues.items.filter((q) => q.id !== open.id).map((q) => ({ id: q.id, name: q.name }))}
        onClose={() => {
          setOpen(null);
          queues.reload();
        }}
        save={async (body) => {
          if (open.mode === "edit" && open.id) await api.patch(`/v1/panel/queues/${open.id}`, body);
          else await api.post(`/v1/panel/units/${current}/queues`, body);
        }}
      />
    );

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Filas"
        description="Para entrar em cada sala há uma fila: por onde se chega, quem atende e para onde a pessoa vai depois."
        actions={
          current ? (
            <Button onClick={() => setOpen({ mode: "new", initial: EMPTY_DRAFT, id: null })}>
              <PlusIcon data-icon="inline-start" strokeWidth={2.75} />
              Nova fila
            </Button>
          ) : null
        }
      />
      <Notice text={queues.error} />
      {current ? (
        <DataTable header={["Nome", "Senha", "Como chega", "Quem atende", "Depois", ""]}>
          {queues.items.map((q) => (
            <TableRow key={q.id}>
              <TableCell className="font-semibold text-foreground">{q.name}</TableCell>
              <TableCell>{q.prefix ? `${q.prefix}-001` : "a de quem encaminha"}</TableCell>
              <TableCell className="whitespace-normal">
                {q.channels.map((c) => CHANNEL[c.channel]).join(", ")}
              </TableCell>
              <TableCell className="whitespace-normal">
                {q.classifiesRisk
                  ? "Enfermeiro(a), com classificação de risco"
                  : q.occupations.map((o) => OCCUPATIONS[o].label).join(", ")}
              </TableCell>
              <TableCell className="whitespace-normal">
                {q.destinations.length === 0 ? "termina aqui" : q.destinations.map(name).join(", ")}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Button
                    variant="text"
                    size="icon"
                    icon={CopyIcon}
                    aria-label={`Duplicar ${q.name}`}
                    title={`Duplicar ${q.name}`}
                    onClick={() => setOpen({ mode: "duplicate", initial: duplicateDraft(q), id: null })}
                  />
                  <RowActions
                    edit={{
                      label: `Editar ${q.name}`,
                      onClick: () => setOpen({ mode: "edit", initial: draftFromQueue(q), id: q.id }),
                    }}
                  />
                </div>
              </TableCell>
            </TableRow>
          ))}
          {queues.items.length === 0 && !queues.error ? (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                Nenhuma fila nesta unidade. Use "Nova fila".
              </TableCell>
            </TableRow>
          ) : null}
        </DataTable>
      ) : null}
    </div>
  );
}
