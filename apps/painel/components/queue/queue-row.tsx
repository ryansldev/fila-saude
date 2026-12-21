import type { TodayItem } from "@fila-saude/schemas/queue";
import { Badge } from "@fila-saude/ui/components/badge";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { UsersRoundIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Notice } from "@/components/form";
import { documentText, guardianText, rowContext } from "@/lib/queue";

/** As colunas da tabela: a linha de erro ocupa todas. */
const COLUMNS = 5;

/** A cor da situação: chamado em verde, conferir em amarelo, na unidade em azul, em casa e o resto em cinza. */
const situation = (tone: string, state: string) =>
  tone === "called" ? "success" : tone === "alert" ? "warning" : state === "present" ? "info" : "neutral";

/** O cabeçalho das colunas da tabela da fila. */
export function QueueHead() {
  return (
    <thead className="sticky top-0 z-10 bg-card text-left text-sm text-muted-foreground">
      <tr>
        <th scope="col" className="px-5 py-2 font-normal">
          Senha
        </th>
        <th scope="col" className="py-2 pr-4 font-normal">
          Pessoa
        </th>
        <th scope="col" className="py-2 pr-4 font-normal">
          Situação
        </th>
        <th scope="col" className="py-2 pr-4 font-normal">
          Tempo
        </th>
        <th scope="col" className="py-2 pr-5">
          <span className="sr-only">Ações</span>
        </th>
      </tr>
    </thead>
  );
}

/** Uma pessoa na tabela da fila: senha, nome e selos (e embaixo o serviço), situação, tempo e as ações. */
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
    <>
      <tr className="align-middle">
        <td className="w-24 py-3 pr-3 pl-5">
          <Ticket className="w-18 py-0.5 text-base">{i.ticket}</Ticket>
        </td>
        <td className="min-w-56 py-3 pr-4">
          <span className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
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
          <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm whitespace-nowrap text-muted-foreground">
            <span>{i.queue}</span>
            {document && i.document ? documentText(i.document).map((part) => <span key={part}>{part}</span>) : null}
          </span>
        </td>
        <td className="py-3 pr-4">
          <Badge variant={situation(c.tone, i.state)} className="whitespace-nowrap">
            {c.text}
          </Badge>
        </td>
        <td className="ds-num py-3 pr-4 text-sm whitespace-nowrap text-muted-foreground">{c.time}</td>
        <td className="py-3 pr-5">
          {actions ? <div className="flex flex-wrap justify-end gap-2">{actions}</div> : null}
        </td>
      </tr>
      {error ? (
        <tr>
          <td colSpan={COLUMNS} className="px-5 pb-3">
            <Notice text={error} />
          </td>
        </tr>
      ) : null}
    </>
  );
}
