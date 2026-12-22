import type { TodayItem } from "@fila-saude/schemas/queue";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Meter } from "@fila-saude/ui/components/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { documentToCheck, minutesSince, preRegistrationToCheck, situation } from "@/lib/queue";
import { cn } from "@/lib/utils";

/** O id da linha: a gaveta devolve o foco a ela, mesmo depois de a pessoa mudar de lugar na fila. */
export const rowId = (itemId: string) => `queue-row-${itemId}`;

export function Situation({ i }: { i: TodayItem }) {
  const s = situation(i);
  return (
    <Badge variant={s.tone}>
      {s.label}
      {s.detail ? <span className="font-normal opacity-75">{s.detail}</span> : null}
    </Badge>
  );
}

/**
 * A lista de Atendimentos do dia: cada linha abre a gaveta da pessoa. Quem falta conferir (`pending`) fica num grupo
 * próprio, no topo: é o trabalho pendente da recepção.
 */
export function QueueTable({
  pending,
  rest,
  longest,
  now,
  moved,
  onOpen,
  empty,
}: {
  pending: TodayItem[];
  rest: TodayItem[];
  /** A maior espera da unidade, em minutos: a escala das barras. */
  longest: number;
  now: number;
  /** Quem acabou de mudar de lugar: a linha fica marcada por um instante. */
  moved: string | null;
  onOpen: (i: TodayItem) => void;
  /** O que dizer sem ninguém na lista. */
  empty: ReactNode;
}) {
  const row = (i: TodayItem) => (
    <PersonRow key={i.id} i={i} longest={longest} now={now} moved={moved === i.id} onOpen={onOpen} />
  );
  const grouped = pending.length > 0;
  return (
    <Table>
      <TableHeader>
        <TableRow className={cn("border-t", !grouped && "bg-neutral-50")}>
          <TableHead className="pl-5 max-sm:pl-4">Pessoa</TableHead>
          <TableHead className="max-sm:hidden">Situação</TableHead>
          <TableHead className="max-sm:hidden">Espera</TableHead>
          <TableHead>
            <span className="sr-only">Abrir</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {grouped ? <GroupRow>Para conferir</GroupRow> : null}
        {pending.map(row)}
        {grouped && rest.length > 0 ? <GroupRow>Na fila</GroupRow> : null}
        {rest.map(row)}
        {pending.length + rest.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={4} className="py-10 text-center whitespace-normal text-muted-foreground">
              {empty}
            </TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  );
}

function GroupRow({ children }: { children: string }) {
  return (
    <TableRow className="bg-neutral-50">
      <TableHead colSpan={4} scope="colgroup" className="h-9 pl-5 font-semibold text-foreground max-sm:pl-4">
        {children}
      </TableHead>
    </TableRow>
  );
}

function PersonRow({
  i,
  longest,
  now,
  moved,
  onOpen,
}: {
  i: TodayItem;
  longest: number;
  now: number;
  moved: boolean;
  onOpen: (i: TodayItem) => void;
}) {
  const wait = i.state === "present" && i.since ? minutesSince(i.since, now) : null;
  const waitText = wait === null ? null : wait === 0 ? "Agora" : `${wait} min`;
  return (
    <TableRow
      id={rowId(i.id)}
      data-state={moved ? "selected" : undefined}
      className="cursor-pointer bg-card"
      onClick={() => onOpen(i)}
    >
      <TableCell className="py-3 pl-5 whitespace-normal max-sm:pl-4">
        <span className="flex items-center gap-3">
          <Ticket className="text-base">{i.ticket}</Ticket>
          <span className="flex flex-col">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium text-foreground">
              {i.name}
              {/* Com o QR recusado, a situação já diz "Para conferir". */}
              {preRegistrationToCheck(i) && i.pendingChecks.length === 0 ? (
                <Badge variant="warning">Conferir ao chegar</Badge>
              ) : null}
              {documentToCheck(i) ? <Badge variant="warning">Conferir documento</Badge> : null}
              {i.priority ? <Badge variant="info">Prioridade</Badge> : null}
              {i.skips > 0 ? <Badge variant="warning">{i.skips === 1 ? "1 pulo" : `${i.skips} pulos`}</Badge> : null}
            </span>
            <span className="text-sm text-muted-foreground">{i.queue}</span>
          </span>
        </span>
        {/* No celular, a situação e a espera descem para baixo do nome. */}
        <span className="mt-2 flex flex-wrap items-center gap-2 sm:hidden">
          <Situation i={i} />
          {waitText ? <span className="ds-num text-sm font-medium text-foreground">{waitText}</span> : null}
        </span>
      </TableCell>
      <TableCell className="max-sm:hidden">
        <Situation i={i} />
      </TableCell>
      <TableCell className="max-sm:hidden">
        {wait === null ? null : (
          <span className="flex w-20 flex-col gap-1.5">
            <span className="ds-num font-medium text-foreground">{waitText}</span>
            <Meter tone="primary" value={wait / Math.max(1, longest)} />
          </span>
        )}
      </TableCell>
      <TableCell className="sticky right-0 w-0 bg-inherit pr-3 pl-0 text-right">
        <Button
          size="iconCompact"
          variant="text"
          icon={ChevronRightIcon}
          className="text-neutral-600"
          aria-haspopup="dialog"
          aria-label={`Abrir ${i.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(i);
          }}
        />
      </TableCell>
    </TableRow>
  );
}
