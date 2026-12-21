import type { CallListItem } from "@fila-saude/schemas/queue";
import { PhoneIcon } from "lucide-react";
import { whenInTimeZone } from "@/lib/scheduling";
import { AnswerButtons } from "./answer-buttons";
import { Badge } from "./badge";
import type { Answer } from "./kinds";

/** RN-CONF-03: quem foi alocado e não respondeu, pela sessão mais próxima; destacado depois do prazo. */
export function CallList({
  items,
  timeZone,
  sending,
  answer,
  errorFor,
}: {
  items: CallListItem[];
  timeZone: string;
  sending: boolean;
  answer: (entryId: string, name: string, r: Answer) => void;
  /** AD-087: o erro de registrar a resposta fica junto dos botões da pessoa. */
  errorFor: (entryId: string) => string | null;
}) {
  if (items.length === 0)
    return <p className="text-neutral-600">Ninguém esperando resposta. Toda alocação pendente aparece aqui.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li
          key={i.entryId}
          className={`flex flex-col gap-3 rounded-lg border p-4 ${i.highlighted ? "border-warning-border bg-warning-bg" : "border-border bg-card"}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <span className="font-bold text-foreground">{i.name}</span>
              <span className="text-sm text-neutral-600">
                {i.queue} · {whenInTimeZone(i.session.start, timeZone)}
              </span>
            </div>
            {i.highlighted ? <Badge text="Sem resposta: ligar" tone="alert" /> : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
              <PhoneIcon className="size-4" aria-hidden />
              {i.phone ?? "sem app: procurar na recepção"}
            </span>
            <span className="text-neutral-600">confirmar até {whenInTimeZone(i.deadline, timeZone)}</span>
            {i.lastAttempt ? (
              <span className="text-neutral-600">última tentativa {whenInTimeZone(i.lastAttempt, timeZone)}</span>
            ) : null}
          </div>
          <AnswerButtons sending={sending} onAnswer={(r) => answer(i.entryId, i.name, r)} error={errorFor(i.entryId)} />
        </li>
      ))}
    </ul>
  );
}
