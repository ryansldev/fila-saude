import { markMultiple, NONE, type PartialAnswers, QUESTIONS, type Screen, screensOf } from "@fila-saude/domain";
import type { DeskKnownPerson, DeskOptions, DeskResult } from "@fila-saude/schemas/desk";
import { maskCpf, maskData, maskPhone, maskPostalCode, onlyDigits } from "@fila-saude/schemas/masks";
import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Button } from "@fila-saude/ui/components/button";
import { FieldError, FieldLegend, FieldSet } from "@fila-saude/ui/components/field";
import { Skeleton } from "@fila-saude/ui/components/skeleton";
import { Ticket, TicketText } from "@fila-saude/ui/components/ticket";
import { PrinterIcon } from "lucide-react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Box, Choice, FormField, Notice, Section, SidePanel, Text } from "@/components/form";
import { useApi } from "@/lib/api-context";
import {
  asksAddress,
  type DeskForm,
  deskRequest,
  deskTargets,
  EMPTY_DESK,
  fillKnown,
  forgetKnown,
  isEmergency,
} from "@/lib/forms/desk";
import { errorMessage, type SendingErrors, sendingErrors } from "@/lib/forms/errors";

const TITLES: Record<Screen, string> = {
  alarms: "Está com algum destes agora?",
  reason: "Por que veio?",
  severity: "Como está esse problema?",
  conditions: "Tem alguma destas condições?",
  groups: "É de algum destes grupos? Marque só o que você viu ou conferiu.",
};
const NO_ERRORS: SendingErrors = { general: null, fields: {} };
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
type TextKey = { [K in keyof DeskForm]: DeskForm[K] extends string ? K : never }[keyof DeskForm];

function Question({
  screen,
  form,
  change,
  error,
}: {
  screen: Screen;
  form: DeskForm;
  change: (part: Partial<DeskForm>) => void;
  error: string | undefined;
}) {
  const q = QUESTIONS[screen];
  const value = form.answers[screen];
  const set = (v: unknown) => ({ answers: { ...form.answers, [screen]: v } as PartialAnswers });
  if (!Array.isArray(value))
    return (
      <FormField label={TITLES[screen]} error={error}>
        <Choice
          value={value ?? ""}
          options={q.options.map(([v, label]) => ({ value: v, label: capital(label) }))}
          onChange={(v) => change(set(v))}
        />
      </FormField>
    );
  const none = form.none.includes(screen);
  const toggle = (option: string) => {
    const r = markMultiple(value, none, option);
    change({ ...set(r.answers), none: [...form.none.filter((s) => s !== screen), ...(r.none ? [screen] : [])] });
  };
  return (
    <FieldSet className="gap-3" data-invalid={error ? true : undefined}>
      <FieldLegend className="mb-3 data-[variant=legend]:text-sm">{TITLES[screen]}</FieldLegend>
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {q.options.map(([v, label]) => (
          <Box key={v} label={capital(label)} checked={(value as string[]).includes(v)} onChange={() => toggle(v)} />
        ))}
        <Box label={capital(q.none ?? "nenhum")} checked={none} onChange={() => toggle(NONE)} />
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
    </FieldSet>
  );
}

/** O papel da senha: só ele sai na impressão (ver `globals.css`). Sem o nome, como na TV. */
function Paper({ result, unit, date }: { result: DeskResult; unit: string; date: string }) {
  return createPortal(
    <div className="print-paper hidden flex-col items-center gap-2 p-4 text-center text-black print:flex">
      <p className="text-lg font-semibold">{unit}</p>
      <p>{result.queue}</p>
      <p className="ds-num text-6xl font-bold">
        <TicketText>{result.ticket ?? ""}</TicketText>
      </p>
      <p>Acompanhe a sua senha pela TV.</p>
      <p className="ds-num text-sm">
        {date}. ID de atendimento: {result.code}
      </p>
    </div>,
    document.body,
  );
}

function Included({ result, unit, date }: { result: DeskResult; unit: string; date: string }) {
  return (
    <>
      {result.support ? (
        <Alert variant="danger" role="alert" className="shrink-0">
          <AlertTitle>Esta pessoa precisa de apoio agora</AlertTitle>
          <AlertDescription>
            Avise a equipe e não a deixe sozinha. CVV: 188, a qualquer hora. Se houver risco, SAMU: 192.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col items-center gap-4 text-center" role="status">
        {result.ticket ? <Ticket size="lg">{result.ticket}</Ticket> : null}
        <p className="max-w-md text-base text-foreground">
          {result.ticket
            ? `${result.person} já está na fila de ${result.queue}, como presente. Entregue o papel com a senha.`
            : `${result.person} está na lista de espera de ${result.queue}. Quando sair a vaga, a equipe avisa por telefone.`}
        </p>
        <p className="text-sm text-muted-foreground">
          ID de atendimento: <span className="ds-num font-semibold text-foreground">{result.code}</span>
        </p>
      </div>
      {result.hasDocument ? null : (
        <Alert variant="warning" role="note" className="shrink-0">
          <AlertTitle>Falta conferir o documento</AlertTitle>
          <AlertDescription>
            Quando a pessoa trouxer, abra o nome dela na lista ou use “Conferir pré-cadastro” com o ID acima.
          </AlertDescription>
        </Alert>
      )}
      {result.ticket ? <Paper result={result} unit={unit} date={date} /> : null}
    </>
  );
}

/** AD-112: a recepção inclui quem está sem o app, na fila de hoje ou na lista de espera. */
export function DeskPanel({
  unitId,
  unit,
  timeZone,
  open,
  onClose,
  onInclude,
}: {
  unitId: string;
  unit: string;
  timeZone: string;
  open: boolean;
  onClose: () => void;
  onInclude: () => void;
}) {
  const api = useApi();
  const path = `/v1/panel/units/${unitId}/desk`;
  const [options, setOptions] = useState<DeskOptions | null>(null);
  const [f, setForm] = useState(EMPTY_DESK);
  // Os erros da API valem até a próxima mudança; os do formulário, depois do 1º envio, somem ao corrigir o campo.
  const [apiErrors, setErrors] = useState(NO_ERRORS);
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  /** O CPF de quem preencheu o formulário. */
  const [known, setKnown] = useState<string | null>(null);
  const [result, setResult] = useState<DeskResult | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const change = (part: Partial<DeskForm>) => {
    setErrors(NO_ERRORS);
    setForm((o) => ({ ...o, ...part }));
  };

  useEffect(() => {
    let active = true;
    api
      .get<DeskOptions>(path)
      .then((o) => {
        if (!active) return;
        setOptions(o);
        // Uma sessão só em que dá para entrar: já vem escolhida.
        const free = o.sessions.filter((s) => s.state === "open" && s.remainingSlots !== 0);
        if (free.length === 1 && free[0]) setForm((x) => ({ ...x, target: x.target || (free[0]?.id ?? "") }));
      })
      .catch((e) => active && setErrors({ general: errorMessage(e), fields: {} }));
    return () => {
      active = false;
    };
  }, [api, path]);

  const cpf = f.withoutDocument ? "" : onlyDigits(f.cpf);
  useEffect(() => {
    if (known !== null && known !== cpf) {
      setKnown(null);
      setForm(forgetKnown);
    }
  }, [known, cpf]);
  useEffect(() => {
    if (cpf.length !== 11) return;
    let active = true;
    api
      .post<DeskKnownPerson>(`${path}/person`, { cpf })
      .then(({ person }) => {
        if (!active || !person) return;
        setKnown(cpf);
        setForm((o) => fillKnown(o, person));
      })
      // CPF inválido ou sem conexão: o envio diz; aqui é só uma ajuda.
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [api, path, cpf]);

  const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone, timeStyle: "short" });
  const address = options ? asksAddress(options, f) : false;
  const emergency = isEmergency(f);
  const request = deskRequest(f, address);
  const errors = attempt > 0 && "errors" in request ? request.errors : apiErrors;

  // Cada envio recusado leva ao primeiro campo com erro.
  useEffect(() => {
    if (attempt === 0) return;
    const field = body.current?.querySelector('[data-invalid="true"]');
    field?.scrollIntoView({ block: "center" });
    field?.querySelector<HTMLElement>("input, button, [role=radio], [role=checkbox]")?.focus({ preventScroll: true });
  }, [attempt]);
  // A recusa da API (CPF de outra pessoa, sem vaga) fica no fim do formulário: a tela vai até ela.
  const refusal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (apiErrors.general) refusal.current?.scrollIntoView({ block: "end" });
  }, [apiErrors]);

  async function send() {
    if (!options || sending) return;
    if (emergency) return;
    if ("errors" in request) return setAttempt((n) => n + 1);
    setSending(true);
    setErrors(NO_ERRORS);
    try {
      setResult(await api.post<DeskResult>(path, request.body));
      onInclude();
    } catch (e) {
      setErrors(sendingErrors(e));
    } finally {
      setSending(false);
    }
  }

  const text = (k: TextKey, extra: Omit<ComponentProps<typeof Text>, "value" | "onChange"> = {}) => (
    <Text value={f[k]} onChange={(v) => change({ [k]: v })} autoComplete="off" {...extra} />
  );
  const error = (k: string) => errors.fields[k];
  const targets = options ? deskTargets(options, f.when, time) : [];

  if (result)
    return (
      <SidePanel
        open={open}
        onClose={onClose}
        title={result.ticket ? "Na fila de hoje" : "Na lista de espera"}
        description={result.person}
        footer={
          <>
            {result.ticket ? (
              <Button icon={PrinterIcon} onClick={() => window.print()}>
                Imprimir papel da senha
              </Button>
            ) : null}
            <Button autoFocus variant="secondary" onClick={onClose}>
              Fechar
            </Button>
          </>
        }
      >
        <Included
          result={result}
          unit={unit}
          date={new Date().toLocaleDateString("pt-BR", { timeZone, dateStyle: "short" })}
        />
      </SidePanel>
    );

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="Incluir na recepção"
      description="Para quem está sem o app."
      onSend={() => void send()}
      action={f.when === "today" ? "Incluir na fila" : "Incluir na lista"}
      sending={sending || !options || emergency}
    >
      {options ? (
        <div ref={body} className="flex flex-col gap-8">
          <Section title="Pessoa">
            <Box
              label="Não trouxe documento"
              checked={f.withoutDocument}
              onChange={(withoutDocument) => change({ withoutDocument })}
            />
            {f.withoutDocument ? (
              <p className="text-sm text-muted-foreground">Ela entra normalmente. O documento é conferido depois.</p>
            ) : (
              <FormField
                label="CPF"
                error={error("person.cpf")}
                hint={
                  known ? "Já tem cadastro. Compare os dados com o documento." : "Se não tiver CPF, deixe em branco."
                }
                className="sm:w-72"
              >
                {text("cpf", { mask: maskCpf, inputMode: "numeric", autoFocus: true })}
              </FormField>
            )}
            <div className="grid gap-5 sm:grid-cols-[1fr_11rem]">
              <FormField label="Nome completo" error={error("person.name")}>
                {text("name")}
              </FormField>
              <FormField label="Nascimento" error={error("person.birthDate")}>
                {text("birthDate", { mask: maskData, inputMode: "numeric", placeholder: "dd/mm/aaaa" })}
              </FormField>
            </div>
            <FormField
              label={f.when === "today" ? "Telefone (opcional)" : "Telefone"}
              error={error("person.phone")}
              hint={f.when === "today" ? undefined : "A equipe avisa da vaga por aqui. Pode ser de recado."}
              className="sm:w-72"
            >
              {text("phone", { mask: maskPhone, inputMode: "tel" })}
            </FormField>
          </Section>
          <Section title="Atendimento">
            <FormField label="Quando">
              <Choice
                value={f.when}
                options={[
                  { value: "today", label: "Hoje", description: "Entra na fila agora, como presente." },
                  { value: "waitlist", label: "Outro dia", description: "Fica na lista de espera." },
                ]}
                onChange={(when) => change({ when: when as DeskForm["when"], target: "" })}
              />
            </FormField>
            {targets.length > 0 ? (
              <FormField label={f.when === "today" ? "Fila de hoje" : "Lista de espera"} error={error("to")}>
                <Choice value={f.target} options={targets} onChange={(target) => change({ target })} />
              </FormField>
            ) : (
              <p className="text-base text-neutral-600">
                {f.when === "today"
                  ? "Nenhuma fila de hoje recebe pessoas pela recepção."
                  : "Nenhuma lista de espera recebe pessoas pela recepção. Se o serviço é marcado pela regulação, oriente a pessoa."}
              </p>
            )}
          </Section>
          {address ? (
            <Section title="Endereço" description="Não precisa de comprovante.">
              <Box
                label="Sem endereço fixo"
                checked={f.noFixedAddress}
                onChange={(noFixedAddress) => change({ noFixedAddress })}
              />
              {f.noFixedAddress ? null : (
                <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
                  <FormField label="CEP" error={error("person.address.postalCode")}>
                    {text("postalCode", { mask: maskPostalCode, inputMode: "numeric" })}
                  </FormField>
                  <FormField label="Rua" error={error("person.address.street")}>
                    {text("street")}
                  </FormField>
                  <FormField label="Número" error={error("person.address.number")}>
                    {text("number", { placeholder: "ou s/n" })}
                  </FormField>
                  <FormField label="Complemento (opcional)" error={error("person.address.complement")}>
                    {text("complement")}
                  </FormField>
                  <FormField label="Bairro" error={error("person.address.neighborhood")} className="sm:col-span-2">
                    {text("neighborhood")}
                  </FormField>
                </div>
              )}
              {error("person.address.postalCode") ? null : <Notice text={error("person.address") ?? null} />}
            </Section>
          ) : null}
          <Section title="Perguntas de saúde" description="Pergunte em voz baixa. As respostas mudam a ordem da fila.">
            {screensOf(f.answers).map((s) => (
              <div key={s} className="flex flex-col gap-5">
                <Question screen={s} form={f} change={change} error={error(`answers.${s}`)} />
                {s === "alarms" && emergency ? (
                  <Alert variant="danger" role="alert">
                    <AlertTitle>Sinal de emergência: não inclua na fila</AlertTitle>
                    <AlertDescription>Chame a equipe agora. Se precisar, ligue para o SAMU: 192.</AlertDescription>
                  </Alert>
                ) : null}
              </div>
            ))}
          </Section>
        </div>
      ) : errors.general ? null : (
        <Skeleton className="h-72 w-full" />
      )}
      <div ref={refusal}>
        <Notice text={errors.general} />
      </div>
    </SidePanel>
  );
}
