"use client";

import type { Queue } from "@fila-saude/schemas/queues";
import { type RoomListItem, roomEditSchema, roomInputSchema } from "@fila-saude/schemas/room";
import type { Session } from "@fila-saude/schemas/session";
import { Avatar, AvatarFallback } from "@fila-saude/ui/components/avatar";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fila-saude/ui/components/dropdown-menu";
import { ItemMedia } from "@fila-saude/ui/components/item";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { notify } from "@fila-saude/ui/components/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { ArchiveIcon, DoorOpenIcon, EllipsisVerticalIcon, LogOutIcon, PencilIcon, PlusIcon } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { ErrorRow, FormField, Notice, Section, SidePanel, Text } from "@/components/form";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage, type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
import { lastActionText, roomDay } from "@/lib/forms/room";
import { sessionsOfDayPath, todayInTimeZone } from "@/lib/forms/session";
import { initials } from "@/lib/forms/user";
import { useList } from "@/lib/use-list";

type Room = Pick<RoomListItem, "id" | "name">;

const WITHOUT_ERRORS: SendingErrors = { general: null, fields: {} };

/** AD-085: a sala é só o nome; a fila que ela chama é escolhida ao abrir cada sessão. */
function RoomPanel({
  open,
  onClose,
  title,
  action,
  initial,
  send,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  action: string;
  initial: string;
  send: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial);
  const [errors, setErrors] = useState(WITHOUT_ERRORS);
  const [sending, setSending] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: só ao abrir.
  useEffect(() => {
    if (open) {
      setName(initial);
      setErrors(WITHOUT_ERRORS);
    }
  }, [open]);

  async function onSend() {
    setSending(true);
    try {
      await send(name);
      onClose();
    } catch (err) {
      setErrors(err instanceof LocalErrors ? err.errors : sendingErrors(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={title}
      description="Uma sala ou consultório onde a pessoa é chamada. A fila que ela chama você escolhe ao abrir a sessão."
      onSend={onSend}
      action={action}
      sending={sending}
    >
      <Section title="Identificação" description="O nome aparece na TV quando a sala chama alguém.">
        <FormField label="Nome" error={errors.fields.name}>
          <Text required placeholder="Consultório 3" value={name} onChange={setName} />
        </FormField>
      </Section>
      <Notice text={errors.general} />
    </SidePanel>
  );
}

/** Erro de validação no cliente, levado do `enviar` até o painel para marcar os campos. */
class LocalErrors extends Error {
  constructor(readonly errors: SendingErrors) {
    super("validação");
  }
}

export default function Rooms() {
  const api = useApi();
  const confirm = useConfirm();
  const { current, unit } = useCurrentUnit(["configure_queues_sessions_rooms_tv"]);
  const rooms = useList<RoomListItem>(current ? `/v1/panel/units/${current}/rooms` : null);
  // Espera a unidade: sem o fuso dela, o dia poderia ser outro.
  const timeZone = unit?.timeZone ?? "America/Sao_Paulo";
  const today = todayInTimeZone(timeZone);
  const sessions = useList<Session>(current && unit ? sessionsOfDayPath(current, today, timeZone) : null);
  const queues = useList<Queue>(current ? `/v1/panel/units/${current}/queues` : null);
  const queueName = (id: string) => queues.items.find((q) => q.id === id)?.name ?? "?";
  const occupied = rooms.items.filter((r) => r.occupant).length;
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  // AD-087: o erro de liberar ou arquivar fica na linha da sala.
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);

  // AD-086: a sala largada (a pessoa foi embora, às vezes com alguém chamado) ninguém assume; a gestão libera.
  async function release(room: RoomListItem) {
    if (!room.occupant) return;
    const ok = await confirm({
      title: `Liberar a ${room.name}?`,
      description: `${room.occupant.name} sai da sala. Quem entrar depois finaliza o atendimento que ficou aberto.`,
      action: "Liberar a sala",
    });
    if (!ok) return;
    try {
      await api.post(`/v1/panel/rooms/${room.id}/release`, {});
      setRowError(null);
      notify.ok(`${room.name} liberada.`);
      rooms.reload();
    } catch (err) {
      setRowError({ id: room.id, text: errorMessage(err) });
    }
  }

  async function archive(room: Room) {
    if (!(await confirm({ title: `Arquivar a sala ${room.name}?`, action: "Arquivar", danger: true }))) return;
    try {
      await api.del(`/v1/panel/rooms/${room.id}`);
      setRowError(null);
      notify.ok(`Sala ${room.name} arquivada.`);
      rooms.reload();
    } catch (err) {
      setRowError({ id: room.id, text: errorMessage(err) });
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Salas"
        description="Onde as pessoas são chamadas: o que cada sala atende hoje e quem está nela."
      />
      <Notice text={rooms.error ?? sessions.error ?? queues.error} />
      {current ? (
        <Card role="region" aria-label="Salas da unidade" className="gap-0 py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold">
                Salas da unidade <span className="ds-num font-normal text-muted-foreground">{rooms.items.length}</span>
              </h2>
              {occupied > 0 ? <Badge variant="info">{occupied} em uso</Badge> : null}
            </div>
            <Button size="compact" icon={PlusIcon} onClick={() => setCreating(true)}>
              Adicionar sala
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50">
                <TableHead className="pl-5">Sala</TableHead>
                <TableHead>Hoje</TableHead>
                <TableHead>Quem está nela</TableHead>
                <TableHead className="pr-5">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.items.map((room) => {
                const day = roomDay(room.id, sessions.items, timeZone);
                return (
                  <Fragment key={room.id}>
                    <TableRow className="bg-card">
                      <TableCell className="py-3 pl-5">
                        <span className="flex items-center gap-3">
                          <ItemMedia variant="tile">
                            <DoorOpenIcon aria-hidden />
                          </ItemMedia>
                          <span className="font-medium text-foreground">{room.name}</span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-col gap-1.5">
                          {day.map((d) => (
                            <span key={d.key} className="flex flex-wrap items-center gap-2">
                              <Badge variant={d.open ? "success" : "outline"}>
                                {queues.loaded ? queueName(d.queueId) : "…"}
                              </Badge>
                              <span className="ds-num text-sm text-muted-foreground">{d.text}</span>
                            </span>
                          ))}
                          {sessions.loaded && day.length === 0 ? (
                            <span className="text-muted-foreground">Sem sessão hoje</span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {room.occupant ? (
                          <span className="flex items-center gap-3">
                            <Avatar>
                              <AvatarFallback className="bg-brand-50 font-medium text-brand-700">
                                {initials(room.occupant.name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="flex flex-col">
                              <span className="text-foreground">{room.occupant.name}</span>
                              <span className="ds-num text-sm text-muted-foreground">
                                {lastActionText(room.occupant, today, timeZone)}
                              </span>
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Vazia</span>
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
                                aria-label={`Ações de ${room.name}`}
                              />
                            }
                          />
                          <DropdownMenuContent align="end" className="min-w-48">
                            {room.occupant ? (
                              <DropdownMenuItem onClick={() => release(room)}>
                                <LogOutIcon aria-hidden />
                                Liberar a sala
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuItem onClick={() => setEditing(room)}>
                              <PencilIcon aria-hidden />
                              Renomear
                            </DropdownMenuItem>
                            <DropdownMenuItem variant="danger" onClick={() => archive(room)}>
                              <ArchiveIcon aria-hidden />
                              Arquivar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                    <ErrorRow colSpan={4} text={rowError?.id === room.id ? rowError.text : null} />
                  </Fragment>
                );
              })}
              {rooms.loaded && rooms.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                    Nenhuma sala nesta unidade. Use "Adicionar sala".
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </Card>
      ) : null}
      <RoomPanel
        open={creating}
        onClose={() => setCreating(false)}
        title="Adicionar sala"
        action="Criar sala"
        initial=""
        send={async (name) => {
          const invalid = validateClient(roomInputSchema, { name });
          if (invalid) throw new LocalErrors(invalid);
          await api.post(`/v1/panel/units/${current}/rooms`, { name });
          notify.ok(`Sala ${name.trim()} criada.`);
          rooms.reload();
        }}
      />
      <RoomPanel
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={`Renomear ${editing?.name ?? "sala"}`}
        action="Salvar"
        initial={editing?.name ?? ""}
        send={async (name) => {
          if (!editing || name === editing.name) return;
          const invalid = validateClient(roomEditSchema, { name });
          if (invalid) throw new LocalErrors(invalid);
          await api.patch(`/v1/panel/rooms/${editing.id}`, { name });
          notify.ok(`Sala ${name.trim()} salva.`);
          rooms.reload();
        }}
      />
    </div>
  );
}
