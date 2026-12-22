import { validCpf } from "@fila-saude/schemas/cpf";
import { maskCpf, onlyDigits } from "@fila-saude/schemas/masks";
import type { PreRegistrationDetails as Details } from "@fila-saude/schemas/pre-registration";
import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Button } from "@fila-saude/ui/components/button";
import { Field, FieldDescription, FieldLabel } from "@fila-saude/ui/components/field";
import { Skeleton } from "@fila-saude/ui/components/skeleton";
import { Textarea } from "@fila-saude/ui/components/textarea";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { CheckIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FormField, Notice, SidePanel, Text } from "@/components/form";
import { useApi } from "@/lib/api-context";
import { errorMessage } from "@/lib/forms/errors";
import { checkedText, preRegistrationFacts } from "@/lib/pre-registration";

const path = (unitId: string, code: string) =>
  `/v1/panel/units/${unitId}/pre-registrations/${encodeURIComponent(code.trim())}`;

/** A foto do documento e os dados enviados, para comparar. */
export function PreRegistrationData({ data }: { data: Details }) {
  const checked = checkedText(data.state, data.atDesk);
  return (
    <div className="flex flex-col gap-5">
      {!data.photo && !data.atDesk && data.state === "sent" ? (
        <Notice text="A foto não abriu. Confira pelos dados ou escolha “Não confere” para a pessoa enviar outra." />
      ) : null}
      {data.photo ? (
        // biome-ignore lint/performance/noImgElement: vem no corpo da resposta (data:), sem endereço para otimizar nem guardar.
        <img
          src={data.photo}
          alt={`Documento enviado por ${data.person}`}
          className="max-h-[60vh] w-full object-contain"
        />
      ) : null}
      {checked ? <p className="text-base text-neutral-600">{checked}</p> : null}
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {preRegistrationFacts(data).map(([label, value]) => (
          <div key={label} className={label === "Endereço" ? "sm:col-span-2" : undefined}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="ds-num text-base font-semibold wrap-anywhere text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Na gaveta da pessoa: abre uma vez só (cada abertura fica registrada, RNF-LGPD-03). */
export function PreRegistrationByCode({ unitId, code }: { unitId: string; code: string }) {
  const api = useApi();
  const [data, setData] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    api
      .get<Details>(path(unitId, code))
      .then((d) => active && setData(d))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [api, unitId, code]);
  if (error) return <Notice text={error} />;
  return data ? <PreRegistrationData data={data} /> : <Skeleton className="h-56 w-full" />;
}

/** RN-PRE-03: conferir pelo ID de atendimento, sem a pessoa estar na fila. */
export function PreRegistrationPanel({
  unitId,
  initialCode = "",
  inQueue,
  onClose,
  onCheck,
}: {
  unitId: string;
  /** Já se sabe de quem é (a gaveta da pessoa): abre direto nela. */
  initialCode?: string;
  /** Abre a gaveta de quem está na fila com esse ID; `false` se ninguém está. */
  inQueue: (code: string) => boolean;
  onClose: () => void;
  onCheck: (text: string) => void;
}) {
  const api = useApi();
  const [code, setCode] = useState(initialCode);
  const [cpf, setCpf] = useState("");
  const [data, setData] = useState<Details | null>(null);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  async function run(fn: () => Promise<void>) {
    setSending(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const load = () => run(async () => setData(await api.get<Details>(path(unitId, code))));
  // biome-ignore lint/correctness/useExhaustiveDependencies: só ao abrir (cada abertura fica registrada).
  useEffect(() => {
    if (initialCode) void load();
  }, []);

  const search = () => {
    if (inQueue(code)) return;
    if (code.trim()) void load();
  };

  const check = (body: { result: "matches"; cpf?: string } | { result: "does_not_match"; reason: string }) =>
    run(async () => {
      const d = await api.post<Details>(`${path(unitId, code)}/check`, body);
      onCheck(
        body.result === "matches" ? `Pré-cadastro de ${d.person} conferido.` : `Pré-cadastro de ${d.person} recusado.`,
      );
    });

  function refuse() {
    if (!refusing) return setRefusing(true);
    if (reason.trim()) return void check({ result: "does_not_match", reason: reason.trim() });
    setError("Escreva o motivo.");
    field.current?.focus();
  }

  return (
    <SidePanel
      open
      onClose={onClose}
      {...(data ? {} : { onSend: search, action: "Buscar", sending })}
      footer={
        !data ? null : data.state === "sent" ? (
          <>
            {refusing ? null : (
              <Button
                icon={CheckIcon}
                loading={sending}
                onClick={() => {
                  const seen = onlyDigits(cpf);
                  if (seen && !validCpf(seen)) return setError("CPF inválido. Confira os números.");
                  void check({ result: "matches", ...(seen ? { cpf: seen } : {}) });
                }}
              >
                Confere
              </Button>
            )}
            {/* AD-109: a saída segura à direita e com o foco. */}
            {data.atDesk ? (
              <Button autoFocus variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
            ) : (
              <Button autoFocus variant="outlineDanger" icon={XIcon} disabled={sending} onClick={refuse}>
                {refusing ? "Recusar pré-cadastro" : "Não confere"}
              </Button>
            )}
          </>
        ) : (
          <Button autoFocus variant="secondary" onClick={onClose}>
            Fechar
          </Button>
        )
      }
      title={data ? data.person : "Conferir pré-cadastro"}
      description={data ? "Pré-cadastro" : "Peça o ID de atendimento, que aparece no app."}
    >
      {data ? (
        <>
          <Ticket className="self-start text-base">{data.code}</Ticket>
          {data.state === "sent" ? (
            <Alert variant="warning" role="note" className="shrink-0">
              <AlertTitle>Falta conferir</AlertTitle>
              <AlertDescription>
                {data.atDesk
                  ? "Foi incluída na recepção sem documento. Compare os dados com o documento que ela trouxe."
                  : "Compare a foto e os dados com o documento da pessoa e escolha “Confere” ou “Não confere”."}
              </AlertDescription>
            </Alert>
          ) : null}
          <PreRegistrationData data={data} />
          {data.atDesk && data.state === "sent" && !data.cpf ? (
            <FormField label="CPF do documento (opcional)" className="sm:w-72">
              <Text value={cpf} onChange={setCpf} mask={maskCpf} inputMode="numeric" autoComplete="off" />
            </FormField>
          ) : null}
          {refusing ? (
            <Field>
              <FieldLabel htmlFor="pre-registration-reason">Por que não confere?</FieldLabel>
              <Textarea
                id="pre-registration-reason"
                ref={field}
                autoFocus
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <FieldDescription>A foto é apagada e a pessoa precisa enviar de novo.</FieldDescription>
            </Field>
          ) : null}
        </>
      ) : (
        <FormField label="ID de atendimento" hint="6 letras e números.">
          <Text value={code} onChange={setCode} autoFocus autoComplete="off" />
        </FormField>
      )}
      <Notice text={error} />
    </SidePanel>
  );
}
