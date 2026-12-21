"use client";

import { type RoomListItem, roomEditSchema, roomInputSchema } from "@fila-saude/schemas/room";
import { Button } from "@fila-saude/ui/components/button";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { notify } from "@fila-saude/ui/components/sonner";
import { TableCell, TableRow } from "@fila-saude/ui/components/table";
import { PlusIcon } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { DataTable, ErrorRow, FormField, Notice, Section, SidePanel, Text } from "@/components/form";
import { RowActions } from "@/components/page";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage, type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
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
          <Text required placeholder="Ex.: Consultório 3" value={name} onChange={setName} />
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
  const { current } = useCurrentUnit(["configure_queues_sessions_rooms_tv"]);
  const rooms = useList<RoomListItem>(current ? `/v1/panel/units/${current}/rooms` : null);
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
        description="Salas e consultórios onde as pessoas são chamadas."
        actions={
          current ? (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon data-icon="inline-start" strokeWidth={2.75} />
              Adicionar sala
            </Button>
          ) : null
        }
      />
      <Notice text={rooms.error} />
      {current ? (
        <DataTable header={["Nome", "Quem está nela", ""]}>
          {rooms.items.map((room) => (
            <Fragment key={room.id}>
              <TableRow>
                <TableCell className="font-semibold text-foreground">{room.name}</TableCell>
                <TableCell>
                  {room.occupant ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-neutral-700">{room.occupant.name}</span>
                      <Button variant="text" size="compact" onClick={() => release(room)}>
                        Liberar a sala
                      </Button>
                    </span>
                  ) : (
                    <span className="text-neutral-500">ninguém</span>
                  )}
                </TableCell>
                <TableCell>
                  <RowActions
                    exclude={{ label: `Arquivar ${room.name}`, onClick: () => archive(room) }}
                    edit={{ label: `Renomear ${room.name}`, onClick: () => setEditing(room) }}
                  />
                </TableCell>
              </TableRow>
              <ErrorRow colSpan={3} text={rowError?.id === room.id ? rowError.text : null} />
            </Fragment>
          ))}
          {rooms.items.length === 0 && !rooms.error ? (
            <TableRow>
              <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                Nenhuma sala nesta unidade. Use "Adicionar sala".
              </TableCell>
            </TableRow>
          ) : null}
        </DataTable>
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
