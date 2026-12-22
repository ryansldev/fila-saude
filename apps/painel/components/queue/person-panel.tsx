import type { TodayItem } from "@fila-saude/schemas/queue";
import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@fila-saude/ui/components/field";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@fila-saude/ui/components/sheet";
import { Textarea } from "@fila-saude/ui/components/textarea";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { ArrowLeftIcon, CheckIcon, IdCardIcon, UserMinusIcon, XIcon } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Notice } from "@/components/form";
import {
  documentFacts,
  documentToCheck,
  guardianText,
  minutesSince,
  preRegistrationToCheck,
  rowContext,
} from "@/lib/queue";
import { PreRegistrationByCode } from "./pre-registration";
import { rowId, Situation } from "./queue-table";

export type AttendanceAnswer = { result: "matches" | "does_not_match"; reason?: string };

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * A pessoa numa gaveta. Enquanto falta marcar a presença, a recepção compara o documento e decide; o documento fica à
 * vista até o fim, mesmo ao escrever o motivo de não conferir (AD-039: sai da fila de hoje, sem falta, com motivo).
 * Depois, ou para quem não marca presença, só onde a pessoa está.
 */
export function PersonPanel({
  person,
  unitId,
  open,
  now,
  canAttendance,
  error,
  onClose,
  onAnswer,
  onCheckDocument,
}: {
  person: TodayItem;
  unitId: string;
  open: boolean;
  now: number;
  canAttendance: boolean;
  error: string | null;
  onClose: () => void;
  onAnswer: (i: TodayItem, answer: AttendanceAnswer) => Promise<void>;
  onCheckDocument: (code: string) => void;
}) {
  // Enquanto a gaveta fecha, ela mostra a pessoa como estava ao decidir.
  const [i, setPerson] = useState(person);
  useEffect(() => {
    if (open) setPerson(person);
  }, [open, person]);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const [sending, setSending] = useState(false);
  const safe = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const context = rowContext(i, now);
  const deciding = canAttendance && i.state === "remote";
  // Enviado e ainda não conferido: a mesma conferência valida o pré-cadastro (AD-111), com ou sem o QR recusado.
  const sentCode = deciding ? preRegistrationToCheck(i) : null;
  const documentCode = canAttendance ? documentToCheck(i) : null;
  const pending = i.pendingChecks.length > 0 || sentCode !== null;
  const guardian = guardianText(i.guardian);
  const minutes = i.since ? minutesSince(i.since, now) : null;
  const time = minutes === 0 ? "Agora" : `${minutes} min`;
  const facts: [string, string][] = deciding
    ? i.document && !sentCode
      ? documentFacts(i.document)
      : []
    : minutes === null
      ? []
      : [[i.state === "called" ? "Chamado há" : capital(context.text), time]];

  async function answer(a: AttendanceAnswer) {
    setSending(true);
    await onAnswer(i, a);
    setSending(false);
  }

  function refuse(e: FormEvent) {
    e.preventDefault();
    if (reason.trim()) return void answer({ result: "does_not_match", reason: reason.trim() });
    setMissing(true);
    field.current?.focus();
  }

  function stepBack() {
    if (!refusing) return pending ? setRefusing(true) : onClose();
    setRefusing(false);
    setReason("");
    setMissing(false);
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
        initialFocus={deciding ? safe : undefined}
        finalFocus={() => document.getElementById(rowId(i.id))?.querySelector("button") ?? true}
      >
        <SheetHeader className="flex-row items-center gap-3 border-b px-6 py-5 pr-14">
          <Ticket className="text-base">{i.ticket}</Ticket>
          <div className="min-w-0">
            <SheetTitle>{i.name}</SheetTitle>
            <SheetDescription>{i.queue}</SheetDescription>
          </div>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={refuse}>
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
            {deciding ? (
              pending ? (
                <Alert variant="warning" role="note" className="shrink-0">
                  <AlertTitle>Falta {i.pendingChecks.length > 0 ? context.text : "conferir o pré-cadastro"}</AlertTitle>
                  <AlertDescription>
                    Compare com o documento da pessoa. Se conferir, a presença já fica marcada.
                  </AlertDescription>
                </Alert>
              ) : (
                <p className="text-base text-neutral-600">Compare com o documento da pessoa.</p>
              )
            ) : (
              <div className="flex flex-wrap gap-2">
                <Situation i={i} />
                {i.priority ? <Badge variant="info">Prioridade</Badge> : null}
              </div>
            )}
            {documentCode ? (
              <Alert variant="warning" role="note" className="shrink-0">
                <AlertTitle>Falta conferir o documento</AlertTitle>
                <AlertDescription>A pessoa segue na fila normalmente.</AlertDescription>
              </Alert>
            ) : null}
            {facts.length > 0 ? (
              <dl className="flex flex-wrap gap-x-10 gap-y-4">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="ds-num text-2xl font-semibold tracking-tight whitespace-nowrap text-foreground">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {sentCode ? <PreRegistrationByCode unitId={unitId} code={sentCode} /> : null}
            {guardian ? <p className="text-base text-neutral-600">{capital(guardian.label)}.</p> : null}
            {refusing ? (
              <Field data-invalid={missing || undefined}>
                <FieldLabel htmlFor="refusal-reason">Por que não confere?</FieldLabel>
                <Textarea
                  id="refusal-reason"
                  ref={field}
                  autoFocus
                  rows={3}
                  value={reason}
                  aria-invalid={missing || undefined}
                  onChange={(e) => {
                    setMissing(false);
                    setReason(e.target.value);
                  }}
                />
                {missing ? (
                  <FieldError>Escreva o motivo.</FieldError>
                ) : (
                  <FieldDescription>{i.name} sai da fila de hoje, sem falta.</FieldDescription>
                )}
              </Field>
            ) : null}
            <Notice text={error} />
          </div>
          {deciding ? (
            <SheetFooter className="flex-row items-center justify-end border-t px-6 py-4">
              {refusing ? (
                <Button key="out" type="submit" variant="outlineDanger" icon={UserMinusIcon} loading={sending}>
                  Tirar da fila de hoje
                </Button>
              ) : (
                <Button key="yes" icon={CheckIcon} loading={sending} onClick={() => void answer({ result: "matches" })}>
                  {pending ? "Confere" : "Marcar presença"}
                </Button>
              )}
              {/* AD-109: a saída segura à direita e com o foco. O mesmo botão nos dois passos, para o foco não se perder. */}
              <Button
                key="safe"
                ref={safe}
                variant={pending && !refusing ? "outlineDanger" : "secondary"}
                icon={refusing ? ArrowLeftIcon : XIcon}
                disabled={sending}
                onKeyDown={(e) => {
                  // Segurar o Enter que abriu a gaveta não escolhe nada.
                  if (e.repeat) e.preventDefault();
                }}
                onClick={stepBack}
              >
                {refusing ? "Voltar" : pending ? "Não confere" : "Cancelar"}
              </Button>
            </SheetFooter>
          ) : documentCode ? (
            <SheetFooter className="flex-row items-center justify-end border-t px-6 py-4">
              <Button icon={IdCardIcon} onClick={() => onCheckDocument(documentCode)}>
                Conferir documento
              </Button>
              <Button variant="secondary" onClick={onClose}>
                Fechar
              </Button>
            </SheetFooter>
          ) : null}
        </form>
      </SheetContent>
    </Sheet>
  );
}
