"use client";

import { pairingInputSchema, tvRenameSchema, type UnitTv } from "@fila-saude/schemas/tv";
import { Button } from "@fila-saude/ui/components/button";
import { notify } from "@fila-saude/ui/components/sonner";
import { TableCell, TableRow } from "@fila-saude/ui/components/table";
import { PlusIcon } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { DataTable, ErrorRow, FormField, Notice, Section, SidePanel, Text } from "@/components/form";
import { PageHeader, RowActions } from "@/components/page";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage, type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
import { useQuery } from "@/lib/use-query";

const WITHOUT_ERRORS: SendingErrors = { general: null, fields: {} };

// No fuso da unidade, como o resto do painel.
const when = (iso: string | null, timeZone: string) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone }) : "nunca";

/** Situação da TV como selo: verde quando mandou sinal há pouco. */
function Situation({ online }: { online: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
        online ? "bg-success-bg text-success-ink" : "bg-neutral-100 text-neutral-600"
      }`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${online ? "bg-success-solid" : "bg-neutral-400"}`} />
      {online ? "Online" : "Offline"}
    </span>
  );
}

/** RN-TV-01 / RN-TV-06: parear pelo código que a TV mostra em `/tv`, ver se está online e revogar. */
export default function Tvs() {
  const api = useApi();
  const confirm = useConfirm();
  const { current, unit } = useCurrentUnit(["configure_queues_sessions_rooms_tv"]);
  const timeZone = unit?.timeZone ?? "America/Sao_Paulo";
  const tvs = useQuery<UnitTv[]>(current ? `/v1/panel/units/${current}/tvs` : null, 15_000);
  const [pairing, setPairing] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  // AS3: a TV que está ganhando (ou trocando) de nome.
  const [renaming, setRenaming] = useState<UnitTv | null>(null);
  // AD-087: o erro de revogar fica na linha da TV.
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const [errors, setErrors] = useState<SendingErrors>(WITHOUT_ERRORS);
  const [sending, setSending] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: limpa o erro só ao trocar de unidade.
  useEffect(() => setRowError(null), [current]);

  function openPairing() {
    setCode("");
    setName("");
    setErrors(WITHOUT_ERRORS);
    setPairing(true);
  }

  async function pair() {
    if (!current) return;
    const body = { code: code.trim(), name: name.trim() };
    const invalid = validateClient(pairingInputSchema, body);
    setErrors(invalid ?? WITHOUT_ERRORS);
    if (invalid) return;
    setSending(true);
    try {
      await api.post(`/v1/panel/units/${current}/tvs`, body);
      setCode("");
      setPairing(false);
      notify.ok("TV pareada. Ela já mostra a fila da unidade.");
      tvs.reload();
    } catch (err) {
      const e = sendingErrors(err);
      setErrors(e.general || Object.keys(e.fields).length > 0 ? e : { general: errorMessage(err), fields: {} });
    } finally {
      setSending(false);
    }
  }

  function openRenaming(t: UnitTv) {
    setName(t.name ?? "");
    setErrors(WITHOUT_ERRORS);
    setRenaming(t);
  }

  async function rename() {
    if (!renaming) return;
    const body = { name: name.trim() };
    const invalid = validateClient(tvRenameSchema, body);
    setErrors(invalid ?? WITHOUT_ERRORS);
    if (invalid) return;
    setSending(true);
    try {
      await api.patch(`/v1/panel/tvs/${renaming.id}`, body);
      setRenaming(null);
      notify.ok("Nome da TV salvo.");
      tvs.reload();
    } catch (err) {
      const e = sendingErrors(err);
      setErrors(e.general || Object.keys(e.fields).length > 0 ? e : { general: errorMessage(err), fields: {} });
    } finally {
      setSending(false);
    }
  }

  async function revoke(id: string) {
    const ok = await confirm({
      title: "Revogar esta TV?",
      description: "Ela volta para a tela de pareamento.",
      action: "Revogar",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/v1/panel/tvs/${id}`);
      setRowError(null);
      notify.ok("TV revogada. Ela volta para a tela de pareamento.");
      tvs.reload();
    } catch (err) {
      setRowError({ id, text: errorMessage(err) });
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="TVs da sala de espera"
        description="As TVs mostram as senhas chamadas e o QR de entrada. Pareie pelo código que aparece na tela."
        actions={
          current ? (
            <Button onClick={openPairing}>
              <PlusIcon data-icon="inline-start" strokeWidth={2.75} />
              Parear TV
            </Button>
          ) : null
        }
      />
      <Notice text={tvs.error} />
      {current && tvs.detail ? (
        <DataTable header={["Nome", "Pareada em", "Último sinal", "Situação", ""]}>
          {tvs.detail.map((t) => (
            <Fragment key={t.id}>
              <TableRow>
                <TableCell className="font-bold">
                  {t.name ?? <span className="font-normal text-muted-foreground">Sem nome</span>}
                </TableCell>
                <TableCell>{when(t.pairedAt, timeZone)}</TableCell>
                <TableCell>{when(t.lastSignalAt, timeZone)}</TableCell>
                <TableCell>
                  <Situation online={t.online} />
                </TableCell>
                <TableCell>
                  <RowActions
                    exclude={{ label: "Revogar TV", onClick: () => revoke(t.id) }}
                    edit={{ label: "Dar nome à TV", onClick: () => openRenaming(t) }}
                  />
                </TableCell>
              </TableRow>
              <ErrorRow colSpan={5} text={rowError?.id === t.id ? rowError.text : null} />
            </Fragment>
          ))}
          {tvs.detail.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                Nenhuma TV pareada nesta unidade. Use "Parear TV".
              </TableCell>
            </TableRow>
          ) : null}
        </DataTable>
      ) : null}
      <SidePanel
        open={pairing}
        onClose={() => setPairing(false)}
        title="Parear TV"
        description={`A TV passa a mostrar a fila de ${unit?.name ?? "esta unidade"}.`}
        onSend={pair}
        action="Parear"
        sending={sending || code.length !== 6}
      >
        <Section title="Nome da TV" description="Aparece no aviso do painel quando a TV fica sem sinal.">
          <FormField label="Nome" error={errors.fields.name}>
            <Text placeholder="Ex.: TV da recepção" maxLength={40} value={name} onChange={setName} />
          </FormField>
        </Section>
        <Section
          title="Código da TV"
          description="Na TV, abra /tv neste mesmo endereço do painel e digite o código de 6 dígitos que aparece."
        >
          <FormField label="Código de 6 dígitos" error={errors.fields.code} className="items-center">
            <Text
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              placeholder="000000"
              className="h-16 max-w-xs text-center ds-num text-3xl tracking-[0.4em] md:text-3xl"
              value={code}
              onChange={setCode}
              mask={(t) => t.replace(/\D/g, "").slice(0, 6)}
            />
          </FormField>
        </Section>
        <Notice text={errors.general} />
      </SidePanel>
      <SidePanel
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        title="Nome da TV"
        description="Aparece no aviso do painel quando a TV fica sem sinal."
        onSend={rename}
        action="Salvar"
        sending={sending}
      >
        <Section title="Nome">
          <FormField label="Nome" error={errors.fields.name}>
            <Text placeholder="Ex.: TV da recepção" maxLength={40} value={name} onChange={setName} />
          </FormField>
        </Section>
        <Notice text={errors.general} />
      </SidePanel>
    </div>
  );
}
