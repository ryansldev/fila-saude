import type { SessionAllocation } from "@fila-saude/schemas/queue";
import { Badge } from "@fila-saude/ui/components/badge";
import { Card } from "@fila-saude/ui/components/card";
import { allocatedSituation, allocateUntil, slotText, TONE_BADGE, whenInTimeZone } from "@/lib/scheduling";
import { AnswerButtons } from "./answer-buttons";
import type { Answer } from "./kinds";
import { SlotBars } from "./slot-bars";

/** As vagas da sessão escolhida: quantas, até quando alocar e quem já está nelas. */
export function SessionSlots({
  d,
  timeZone,
  sending,
  answer,
  errorFor,
}: {
  d: SessionAllocation;
  timeZone: string;
  sending: boolean;
  answer: (entryId: string, name: string, r: Answer) => void;
  /** AD-087: o erro de registrar a resposta fica junto dos botões da pessoa. */
  errorFor: (entryId: string) => string | null;
}) {
  const confirmed = d.allocated.filter((a) => a.state !== "allocated").length;
  const pending = d.allocated.length - confirmed;
  return (
    <Card className="gap-0 py-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold text-foreground">
            {d.session.slots === null
              ? slotText(d.session.taken, null)
              : `Vagas ocupadas · ${d.session.taken} de ${d.session.slots}`}
          </h2>
          <span className="text-sm text-muted-foreground">
            {d.session.canAllocate ? `alocação até ${allocateUntil(d.session.start, timeZone)}` : d.session.reason}
          </span>
        </div>
        <SlotBars slots={d.session.slots} taken={d.session.taken} confirmed={confirmed} pending={pending} />
      </header>
      {d.allocated.length === 0 ? (
        <p className="px-5 py-4 text-neutral-600">Ninguém alocado ainda. Comece pela sugestão abaixo.</p>
      ) : (
        <ul>
          {d.allocated.map((a) => {
            const s = allocatedSituation(a);
            return (
              <li
                key={a.entryId}
                className="flex flex-wrap items-center gap-3 border-t border-neutral-100 px-5 py-3 first:border-t-0"
              >
                <div className="min-w-40 flex-1">
                  <span className="font-bold text-foreground">{a.name}</span>
                  <span className="text-muted-foreground"> · {a.age} anos</span>
                  {a.deadline ? (
                    <div className="text-sm text-muted-foreground">
                      confirmar até {whenInTimeZone(a.deadline, timeZone)}
                    </div>
                  ) : null}
                </div>
                <Badge variant={TONE_BADGE[s.tone]}>{s.label}</Badge>
                {a.state === "allocated" ? (
                  <AnswerButtons
                    sending={sending}
                    onAnswer={(r) => answer(a.entryId, a.name, r)}
                    error={errorFor(a.entryId)}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
