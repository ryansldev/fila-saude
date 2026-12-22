"use client";

import { OCCUPATIONS } from "@fila-saude/domain";
import type { Queue } from "@fila-saude/schemas/queues";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fila-saude/ui/components/dropdown-menu";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { Ticket } from "@fila-saude/ui/components/ticket";
import {
  ArrowRightLeftIcon,
  CopyIcon,
  EllipsisVerticalIcon,
  LandmarkIcon,
  PlusIcon,
  SettingsIcon,
  SmartphoneIcon,
  StoreIcon,
} from "lucide-react";
import { useState } from "react";
import { Notice } from "@/components/form";
import { QueueWizard, type WizardMode } from "@/components/queue/queue-wizard";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import {
  draftFromQueue,
  duplicateDraft,
  EMPTY_DRAFT,
  type QueueDraft,
  queueGroups,
  queuePath,
} from "@/lib/forms/queue";
import { useList } from "@/lib/use-list";

/** Os caminhos de fora, com os ícones do passo a passo; "encaminhada" aparece pelo nome de quem encaminha. */
const CHANNELS = {
  app: { label: "App", icon: SmartphoneIcon },
  app_referral: { label: "App com requisição", icon: SmartphoneIcon },
  desk: { label: "Balcão", icon: StoreIcon },
  regulation: { label: "Regulação", icon: LandmarkIcon },
};

type Open = { mode: WizardMode; initial: QueueDraft; id: string | null };

/** AD-085: as filas da unidade; criar, editar e duplicar abrem a tela passo a passo (painel-fila.md). */
export default function Queues() {
  const api = useApi();
  const { current } = useCurrentUnit(["configure_queues_sessions_rooms_tv"]);
  const queues = useList<Queue>(current ? `/v1/panel/units/${current}/queues` : null);
  const [open, setOpen] = useState<Open | null>(null);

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

  const groups = queueGroups(queues.items);

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="Filas" description="Por onde a pessoa entra, quem atende e para onde ela vai depois." />
      <Notice text={queues.error} />
      {current ? (
        <Card role="region" aria-label="Filas da unidade" className="gap-0 py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <h2 className="text-base font-semibold">
              Filas da unidade <span className="ds-num font-normal text-muted-foreground">{queues.items.length}</span>
            </h2>
            <Button
              size="compact"
              icon={PlusIcon}
              onClick={() => setOpen({ mode: "new", initial: EMPTY_DRAFT, id: null })}
            >
              Nova fila
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50">
                <TableHead className="pl-5">Fila</TableHead>
                <TableHead>Como chega</TableHead>
                <TableHead>Quem atende</TableHead>
                <TableHead>Depois</TableHead>
                <TableHead className="pr-5">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <Group
              title="A pessoa entra por aqui"
              hint="Cada fila tem a letra da sua senha."
              queues={groups.entry}
              all={queues.items}
              onOpen={setOpen}
            />
            <Group
              title="Só por encaminhamento"
              hint="Não aparecem no app; a pessoa continua com a mesma senha."
              queues={groups.internal}
              all={queues.items}
              onOpen={setOpen}
            />
            {queues.items.length === 0 && !queues.error ? (
              <TableBody>
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    Nenhuma fila nesta unidade. Use "Nova fila".
                  </TableCell>
                </TableRow>
              </TableBody>
            ) : null}
          </Table>
        </Card>
      ) : null}
    </div>
  );
}

/** Um grupo da tabela, com o título numa linha própria; vazio não aparece. */
function Group({
  title,
  hint,
  queues,
  all,
  onOpen,
}: {
  title: string;
  hint: string;
  queues: Queue[];
  all: Queue[];
  onOpen: (o: Open) => void;
}) {
  if (queues.length === 0) return null;
  return (
    <TableBody className="border-b last:border-b-0">
      <TableRow className="hover:bg-transparent">
        <TableHead scope="rowgroup" colSpan={5} className="h-auto px-5 pt-5 pb-2 whitespace-normal">
          <span className="font-semibold text-foreground">{title}</span>
          <span className="block font-normal">{hint}</span>
        </TableHead>
      </TableRow>
      {queues.map((q) => (
        <Row key={q.id} q={q} all={all} onOpen={onOpen} />
      ))}
    </TableBody>
  );
}

function Row({ q, all, onOpen }: { q: Queue; all: Queue[]; onOpen: (o: Open) => void }) {
  const path = queuePath(q, all);
  return (
    <TableRow className="bg-card">
      <TableCell className="py-3 pl-5">
        <span className="flex items-center gap-3">
          <Ticket className="h-9 w-12 text-base">
            {q.prefix ?? <ArrowRightLeftIcon className="size-4 text-muted-foreground" aria-hidden />}
          </Ticket>
          <span className="flex flex-col">
            <span className="font-medium text-foreground">{q.name}</span>
            <span className="ds-num text-sm text-muted-foreground">{q.averageTimeMin} min por pessoa</span>
          </span>
        </span>
      </TableCell>
      <TableCell className="whitespace-normal">
        <span className="flex flex-wrap gap-1.5">
          {q.channels.map(({ channel }) => {
            if (channel === "forward") return null;
            const { label, icon: Icon } = CHANNELS[channel];
            return (
              <Badge key={channel} variant="outline">
                <Icon aria-hidden />
                {label}
              </Badge>
            );
          })}
          {path.from.map((name) => (
            <Badge key={name} variant="outline">
              <ArrowRightLeftIcon aria-hidden />
              De {name}
            </Badge>
          ))}
          {path.unreachable ? <Badge variant="warning">Nenhuma fila encaminha</Badge> : null}
        </span>
      </TableCell>
      <TableCell className="whitespace-normal">
        {q.occupations.map((o) => (
          <span key={o} className="block">
            {OCCUPATIONS[o].label}
          </span>
        ))}
        {q.classifiesRisk ? (
          <span className="block text-sm text-muted-foreground">com classificação de risco</span>
        ) : null}
      </TableCell>
      <TableCell className="whitespace-normal">
        {path.to.length === 0 ? (
          <span className="text-muted-foreground">Termina aqui</span>
        ) : (
          <span className="flex flex-wrap gap-1.5">
            {path.to.map((d) => (
              <Badge key={d.id} variant={d.mostCommon ? "info" : "outline"}>
                {d.name}
                {d.mostCommon && path.to.length > 1 ? <span className="font-normal opacity-75">mais comum</span> : null}
              </Badge>
            ))}
          </span>
        )}
      </TableCell>
      <TableCell className="sticky right-0 w-0 bg-inherit pr-5">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="text"
                size="iconCompact"
                icon={EllipsisVerticalIcon}
                aria-label={`Ações da fila ${q.name}`}
              />
            }
          />
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem onClick={() => onOpen({ mode: "edit", initial: draftFromQueue(q), id: q.id })}>
              <SettingsIcon aria-hidden />
              Editar fila
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOpen({ mode: "duplicate", initial: duplicateDraft(q), id: null })}>
              <CopyIcon aria-hidden />
              Duplicar fila
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
