import { ageAt, QUESTIONS } from "@fila-saude/domain";
import type { DeskKnownPerson, DeskOptions, DeskResult } from "@fila-saude/schemas/desk";
import { maskCpf, maskData, maskPhone, maskPostalCode, onlyDigits } from "@fila-saude/schemas/masks";
import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Button } from "@fila-saude/ui/components/button";
import { Kbd } from "@fila-saude/ui/components/kbd";
import { Skeleton } from "@fila-saude/ui/components/skeleton";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { TicketPaper } from "@fila-saude/ui/components/ticket-paper";
import { Toggle } from "@fila-saude/ui/components/toggle";
import { CheckIcon, PencilIcon, PrinterIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Box, FormField, Notice, SidePanel, Text } from "@/components/form";
import { useApi } from "@/lib/api-context";
import {
  answerYesNo,
  asksAddress,
  type DeskForm,
  type DeskStep,
  deskRequest,
  deskSteps,
  deskTargets,
  EMPTY_DESK,
  fillKnown,
  forgetKnown,
  stepDone,
} from "@/lib/forms/desk";
import { errorMessage, type SendingErrors, sendingErrors } from "@/lib/forms/errors";

const LABELS: Record<DeskStep, string> = {
  alarm: "Sinal de emergência",
  harm: "Pensa em se machucar",
  target: "Atendimento",
  person: "Pessoa",
  problem: "Problema novo ou que piorou",
  bother: "Atrapalha o dia",
  stuck: "Quase não consegue fazer nada",
  groups: "Prioridade da lei",
  conditions: "Condições de saúde",
};
/** O que a recepção lê em voz alta. As respostas são sempre "Não" e "Sim", nesta ordem. */
const SPOKEN = {
  alarm:
    "Você está com falta de ar forte, dor no peito, desmaio, fraqueza ou boca torta de repente, sangramento que não para ou convulsão?",
  harm: "Você tem pensado em se machucar ou em tirar a própria vida?",
  problem: "Está com algum problema novo ou que piorou?",
  bother: "Isso atrapalha o seu dia?",
  stuck: "Está quase sem conseguir fazer nada?",
} as const;
const NO_ERRORS: SendingErrors = { general: null, fields: {} };
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const optionLabel = (step: "groups" | "conditions", value: string) =>
  capital(QUESTIONS[step].options.find(([v]) => v === value)?.[1] ?? value);
type Arrival = { date: string; time: string };
type TextKey = { [K in keyof DeskForm]: DeskForm[K] extends string ? K : never }[keyof DeskForm];

function Say({ children, quietly = false }: { children: ReactNode; quietly?: boolean }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{quietly ? "Pergunte em voz baixa" : "Pergunte"}</p>
      <p className="mt-1 text-xl leading-snug font-semibold text-pretty text-foreground">“{children}”</p>
    </div>
  );
}

/** Uma resposta de um toque. O número também responde, pelo teclado (`data-key`). */
function Answer({
  number,
  detail,
  disabled = false,
  onClick,
  children,
}: {
  number: number;
  detail?: string | undefined;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="large"
      data-key={number}
      disabled={disabled}
      onClick={onClick}
      className="h-auto min-h-11 w-full justify-start py-2 text-left whitespace-normal"
    >
      <Kbd aria-hidden>{number}</Kbd>
      <span>
        {children}
        {detail ? <span className="block text-sm font-normal text-muted-foreground">{detail}</span> : null}
      </span>
    </Button>
  );
}

function Several({
  step,
  value,
  onChange,
  onDone,
}: {
  step: "groups" | "conditions";
  value: string[];
  onChange: (value: string[]) => void;
  onDone: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {QUESTIONS[step].options.map(([v]) => {
          const on = value.includes(v);
          return (
            <Toggle
              key={v}
              variant="outline"
              size="lg"
              pressed={on}
              onPressedChange={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])}
              className="h-auto min-h-11 py-2 text-left whitespace-normal data-pressed:border-primary data-pressed:bg-info-bg data-pressed:text-info-ink"
            >
              {on ? <CheckIcon aria-hidden /> : null}
              {optionLabel(step, v)}
            </Toggle>
          );
        })}
      </div>
      <Button
        type="button"
        size="large"
        variant={value.length > 0 ? "primary" : "secondary"}
        data-key={0}
        onClick={onDone}
        className="self-start"
      >
        <Kbd aria-hidden>0</Kbd>
        {value.length > 0 ? "Continuar" : "Nenhuma destas"}
      </Button>
    </>
  );
}

/** O papel da senha: só ele sai na impressão (ver `globals.css`). */
function Paper({ result, unit, arrival }: { result: DeskResult; unit: string; arrival: Arrival }) {
  return createPortal(
    <div className="print-paper hidden print:block">
      <TicketPaper
        unit={unit}
        service={result.queue}
        ticket={result.ticket ?? ""}
        arrival={arrival}
        code={result.code}
        bringDocument={!result.hasDocument}
      />
    </div>,
    document.body,
  );
}

function Included({ result, unit, arrival }: { result: DeskResult; unit: string; arrival: Arrival }) {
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
      {result.ticket ? <Paper result={result} unit={unit} arrival={arrival} /> : null}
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
  // Os erros da API valem até a próxima mudança; os dos dados aparecem ao continuar e somem ao corrigir o campo.
  const [apiErrors, setErrors] = useState(NO_ERRORS);
  /** Uma etapa já respondida que a recepção abriu para mudar. */
  const [editing, setEditing] = useState<DeskStep | null>(null);
  const [personAttempt, setPersonAttempt] = useState(0);
  /** Abriu os campos de quem já tem cadastro. */
  const [correcting, setCorrecting] = useState(false);
  const [sending, setSending] = useState(false);
  /** O CPF de quem preencheu o formulário. */
  const [known, setKnown] = useState<string | null>(null);
  const [result, setResult] = useState<DeskResult | null>(null);
  const [arrival, setArrival] = useState<Arrival>({ date: "", time: "" });
  const question = useRef<HTMLElement>(null);
  const change = (part: Partial<DeskForm>) => {
    setErrors(NO_ERRORS);
    setForm((o) => ({ ...o, ...part }));
  };
  const answer = (part: Partial<DeskForm>) => {
    change(part);
    setEditing(null);
  };
  const confirm = (step: DeskStep) => answer({ confirmed: [...f.confirmed.filter((s) => s !== step), step] });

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
      setCorrecting(false);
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
  const steps = deskSteps(f, Date.now(), timeZone);
  const request = deskRequest(f, address, steps);
  const current = editing ?? steps.find((s) => !stepDone(f, s, request.fields)) ?? null;
  const emergency = f.alarm === "yes";
  const age = f.birthDate.length === 10 ? ageAt(f.birthDate.split("/").reverse().join("-"), Date.now(), timeZone) : 0;

  // A próxima pergunta recebe o foco: o primeiro campo dos dados, ou o bloco, onde os números respondem.
  useEffect(() => {
    if (!options) return;
    const field =
      current === "person" ? question.current?.querySelector<HTMLElement>("input:not([type=checkbox])") : null;
    const last = current ? null : question.current?.closest("form")?.querySelector<HTMLElement>("[type=submit]");
    (field ?? (emergency ? null : last) ?? question.current)?.focus();
  }, [current, emergency, options]);
  // Cada tentativa recusada de continuar leva ao primeiro campo com erro, ou ao aviso do endereço.
  useEffect(() => {
    if (personAttempt === 0) return;
    const field = question.current?.querySelector('[data-invalid="true"], [role="alert"]');
    field?.scrollIntoView({ block: "center" });
    field?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
  }, [personAttempt]);

  // A recusa da API (CPF de outra pessoa, sem vaga) fica no fim do formulário: a tela vai até ela.
  const refusal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (apiErrors.general) refusal.current?.scrollIntoView({ block: "end" });
  }, [apiErrors]);

  async function send() {
    if (!options || sending || emergency) return;
    if (current === "person") {
      if (stepDone({ ...f, confirmed: ["person"] }, "person", request.fields)) return confirm("person");
      setCorrecting(true);
      return setPersonAttempt((n) => n + 1);
    }
    if (current) return;
    setSending(true);
    setErrors(NO_ERRORS);
    try {
      setResult(await api.post<DeskResult>(path, request.body));
      const now = new Date();
      setArrival({
        date: now.toLocaleDateString("pt-BR", { timeZone, dateStyle: "short" }),
        time: time(now.toISOString()),
      });
      onInclude();
    } catch (e) {
      const refused = sendingErrors(e);
      setErrors(refused);
      // A API recusou um dado da pessoa: a etapa dela abre com o campo marcado.
      if (Object.keys(refused.fields).some((k) => k.startsWith("person."))) {
        setCorrecting(true);
        setEditing("person");
      }
    } finally {
      setSending(false);
    }
  }

  const text = (k: TextKey, extra: Omit<ComponentProps<typeof Text>, "value" | "onChange"> = {}) => (
    <Text value={f[k]} onChange={(v) => change({ [k]: v })} autoComplete="off" {...extra} />
  );
  const error = (k: string) => apiErrors.fields[k] ?? (personAttempt > 0 ? request.fields[k] : undefined);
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
        <Included result={result} unit={unit} arrival={arrival} />
      </SidePanel>
    );

  const yesNo = (v: string) => (v === "yes" ? "Sim" : "Não");
  const summary = (step: DeskStep): string => {
    switch (step) {
      case "target":
        return `${targets.find((t) => t.value === f.target)?.label ?? ""}, ${f.when === "today" ? "hoje" : "lista de espera"}`;
      case "person":
        return `${f.name}, ${age} ${age === 1 ? "ano" : "anos"}${f.withoutDocument ? ", sem documento" : ""}`;
      case "groups":
        return (
          [
            ...(age >= 60 ? [age >= 80 ? "80 anos ou mais" : "60 anos ou mais"] : []),
            ...f.groups.map((g) => optionLabel("groups", g)),
          ].join(", ") || "Nenhuma"
        );
      case "conditions":
        return f.conditions.map((c) => optionLabel("conditions", c)).join(", ") || "Nenhuma";
      default:
        return yesNo(f[step]);
    }
  };

  const person = (
    <>
      {f.withoutDocument ? null : (
        <FormField
          label="CPF"
          error={error("person.cpf")}
          hint={known ? undefined : "Se não tiver CPF, deixe em branco."}
          className="sm:w-72"
        >
          {text("cpf", { mask: maskCpf, inputMode: "numeric" })}
        </FormField>
      )}
      {known && !correcting ? (
        <Alert variant="success" role="status">
          <AlertTitle>Já tem cadastro. Compare com o documento.</AlertTitle>
          <AlertDescription>
            <span className="block text-lg font-semibold text-foreground">{f.name}</span>
            <span className="block">
              Nascimento: {f.birthDate} ({age} {age === 1 ? "ano" : "anos"})
            </span>
            {f.phone ? <span className="block">Telefone: {f.phone}</span> : null}
            {address && f.street ? (
              <span className="block">
                Endereço: {f.street}, {f.number}, {f.neighborhood}
              </span>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Box
            label="Não trouxe documento"
            checked={f.withoutDocument}
            onChange={(withoutDocument) => change({ withoutDocument })}
          />
          {f.withoutDocument ? (
            <p className="text-sm text-muted-foreground">Ela entra normalmente. O documento é conferido depois.</p>
          ) : null}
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
          {address ? (
            <>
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
            </>
          ) : null}
        </>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="large">
          {known && !correcting ? "Confere" : "Continuar"}
        </Button>
        {known && !correcting ? (
          <Button type="button" size="large" variant="text" onClick={() => setCorrecting(true)}>
            Corrigir dados
          </Button>
        ) : null}
      </div>
    </>
  );

  const target = (
    <>
      <Say>{f.when === "today" ? "Veio para qual atendimento?" : "Quer vaga em qual atendimento?"}</Say>
      {targets.length > 0 ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {targets.map((t, i) => (
            <Answer
              key={t.value}
              number={i + 1}
              detail={t.description}
              disabled={t.disabled}
              onClick={() => answer({ target: t.value })}
            >
              {t.label}
            </Answer>
          ))}
        </div>
      ) : (
        <p className="text-base text-neutral-600">
          {f.when === "today"
            ? "Nenhuma fila de hoje recebe pessoas pela recepção."
            : "Nenhuma lista de espera recebe pessoas pela recepção. Se o serviço é marcado pela regulação, oriente a pessoa."}
        </p>
      )}
      <Button
        type="button"
        variant="text"
        className="self-start"
        onClick={() => {
          change({ when: f.when === "today" ? "waitlist" : "today", target: "" });
          setEditing("target");
        }}
      >
        {f.when === "today" ? "É para outro dia" : "É para hoje"}
      </Button>
    </>
  );

  const ask = (step: DeskStep) => {
    switch (step) {
      case "target":
        return target;
      case "person":
        return person;
      case "groups":
        return (
          <>
            <Say>Você tem alguma prioridade por lei?</Say>
            <p className="-mt-2 text-sm text-muted-foreground">
              Marque só o que você viu ou conferiu.{" "}
              {age >= 60 ? `Os ${age} anos já dão prioridade.` : "A idade já é contada."}
            </p>
            <Several
              step={step}
              value={f.groups}
              onChange={(v) => change({ groups: v as DeskForm["groups"] })}
              onDone={() => confirm(step)}
            />
          </>
        );
      case "conditions":
        return (
          <>
            <Say>Você trata diabetes, pressão alta, coração, asma, câncer ou imunidade baixa?</Say>
            <Several
              step={step}
              value={f.conditions}
              onChange={(v) => change({ conditions: v as DeskForm["conditions"] })}
              onDone={() => confirm(step)}
            />
          </>
        );
      default:
        return (
          <>
            <Say quietly={step === "harm"}>{SPOKEN[step]}</Say>
            <div className="grid gap-2 sm:grid-cols-2">
              <Answer number={1} onClick={() => answer(answerYesNo(step, "no"))}>
                Não
              </Answer>
              <Answer number={2} onClick={() => answer(answerYesNo(step, "yes"))}>
                Sim
              </Answer>
            </div>
          </>
        );
    }
  };
  const answered = steps.filter((s) => s !== current && stepDone(f, s, request.fields));

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="Incluir na recepção"
      description="Para quem está sem o app."
      onSend={() => void send()}
      action={f.when === "today" ? "Incluir na fila" : "Incluir na lista"}
      sending={sending || !options || emergency || current !== null}
    >
      {options ? (
        <>
          {/* A pergunta fica sempre no mesmo lugar; o que já foi respondido desce para a lista. */}
          <section
            ref={question}
            tabIndex={-1}
            aria-label={current ? LABELS[current] : "Conferir e incluir"}
            className="flex flex-col gap-5 outline-none"
            // Clique duplo ou tecla presa não responde também a pergunta seguinte, que aparece no mesmo lugar.
            onClickCapture={(e) => {
              if (e.detail > 1 && (e.target as HTMLElement).closest("[data-key]")) e.stopPropagation();
            }}
            onKeyDown={(e) => {
              if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input")) return;
              const option = /^\d$/.test(e.key)
                ? e.currentTarget.querySelector<HTMLElement>(`[data-key="${e.key}"]`)
                : null;
              if (option) {
                e.preventDefault();
                option.click();
              }
            }}
          >
            {emergency ? (
              <>
                <Alert variant="danger" role="alert">
                  <AlertTitle>Sinal de emergência: não inclua na fila</AlertTitle>
                  <AlertDescription>Chame a equipe agora. Se precisar, ligue para o SAMU: 192.</AlertDescription>
                </Alert>
                <Button type="button" variant="text" className="self-start" onClick={() => answer({ alarm: "" })}>
                  Voltar à pergunta
                </Button>
              </>
            ) : current ? (
              ask(current)
            ) : (
              <p className="text-lg font-semibold">Tudo respondido. Confira e inclua.</p>
            )}
          </section>
          {answered.length > 0 && !emergency ? (
            <ul aria-label="Já respondido" className="border-t border-border">
              {answered.map((s) => (
                <li key={s} className="flex items-center gap-3 border-b border-border py-1">
                  <p className="min-w-0 flex-1 text-base">
                    <span className="text-muted-foreground">{LABELS[s]}: </span>
                    {summary(s)}
                  </p>
                  <Button
                    type="button"
                    size="iconCompact"
                    variant="text"
                    aria-label={`Mudar: ${LABELS[s]}`}
                    icon={PencilIcon}
                    onClick={() => setEditing(s)}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : apiErrors.general ? null : (
        <Skeleton className="h-72 w-full" />
      )}
      <div ref={refusal}>
        <Notice text={apiErrors.general} />
      </div>
    </SidePanel>
  );
}
