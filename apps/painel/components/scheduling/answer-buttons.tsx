import { Button } from "@fila-saude/ui/components/button";
import { Notice } from "@/components/form";
import type { Answer } from "./kinds";

/**
 * RN-CONF-02: o que a pessoa respondeu na ligação; o mesmo trio na sessão e na lista de ligação. O erro de registrar
 * a resposta fica embaixo dos botões (AD-087).
 */
export function AnswerButtons({
  sending,
  onAnswer,
  error,
}: {
  sending: boolean;
  onAnswer: (answer: Answer) => void;
  error: string | null;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button size="compact" variant="success" disabled={sending} onClick={() => onAnswer("confirmed")}>
          Confirmou
        </Button>
        <Button size="compact" variant="secondary" disabled={sending} onClick={() => onAnswer("no_contact")}>
          Sem contato
        </Button>
        <Button size="compact" variant="outlineDanger" disabled={sending} onClick={() => onAnswer("refused")}>
          Recusou
        </Button>
      </div>
      <Notice text={error} />
    </div>
  );
}
