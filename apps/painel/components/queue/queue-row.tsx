import type { TodayItem } from "@fila-saude/schemas/queue";
import { Badge } from "@fila-saude/ui/components/badge";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { ClockIcon, IdCardIcon, StethoscopeIcon, UsersRoundIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Notice } from "@/components/form";
import { documentText, guardianText, rowContext } from "@/lib/queue";
import { cn } from "@/lib/utils";

const TONE_COLOR = { neutral: "text-neutral-600", alert: "text-warning-ink", called: "text-success-ink" } as const;

/**
 * Uma pessoa em Atendimentos do dia: senha, nome e selos em cima; embaixo, cada informação no seu lugar
 * (serviço, situação, tempo, documento), sem "Info · Info · Info". Ações à direita.
 */
export function QueueRow({
  i,
  now,
  document,
  actions,
  error = null,
}: {
  i: TodayItem;
  now: number;
  /** A recepção vê nascimento e CPF mascarado para comparar com o documento. */
  document: boolean;
  actions?: ReactNode;
  /** AD-087: o erro da ação desta linha (marcar presença, não confere), embaixo dela. */
  error?: string | null;
}) {
  const c = rowContext(i, now);
  const guardian = guardianText(i.guardian);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
      <Ticket>{i.ticket}</Ticket>
      <div className="flex min-w-56 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
          {i.name}
          {i.priority ? <Badge variant="info">prioridade</Badge> : null}
          {i.skips > 0 ? <Badge variant="warning">{i.skips === 1 ? "1 pulo" : `${i.skips} pulos`}</Badge> : null}
          {guardian ? (
            <Badge variant="outline" title={guardian.label}>
              <UsersRoundIcon aria-hidden />
              <span className="sr-only">inscrição feita </span>
              {guardian.text}
            </Badge>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <Badge variant="outline">
            <StethoscopeIcon aria-hidden />
            {i.queue}
          </Badge>
          <span className={cn("font-semibold", TONE_COLOR[c.tone])}>{c.text}</span>
          {c.time ? (
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <ClockIcon className="size-3.5" aria-hidden />
              {c.time}
            </span>
          ) : null}
          {document && i.document
            ? documentText(i.document).map((part, n) => (
                <span key={part} className="inline-flex items-center gap-1 text-muted-foreground">
                  {n === 0 ? <IdCardIcon className="size-3.5" aria-hidden /> : null}
                  {part}
                </span>
              ))
            : null}
        </span>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      {error ? (
        <div className="basis-full">
          <Notice text={error} />
        </div>
      ) : null}
    </li>
  );
}
