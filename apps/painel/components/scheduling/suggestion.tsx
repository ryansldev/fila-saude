import type { SessionAllocation } from "@fila-saude/schemas/queue";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { Notice } from "@/components/form";
import { reasonRow, riskBadge, TONE_BADGE } from "@/lib/scheduling";

/**
 * RN-AL-01/02: quem o sistema sugere para as vagas, na ordem, com os motivos. Só o primeiro leva o
 * botão principal (uma ação principal por área); nada é alocado sozinho (INV-08).
 */
export function Suggestion({
  d,
  sending,
  allocate,
  errorFor,
}: {
  d: SessionAllocation;
  sending: boolean;
  allocate: (entryId: string, name: string) => void;
  /** AD-087: o erro de alocar fica na linha da pessoa. */
  errorFor: (entryId: string) => string | null;
}) {
  const free = d.session.slots === null ? null : Math.max(0, d.session.slots - d.session.taken);
  const title =
    free === null
      ? "Sugestão"
      : free === 0
        ? "Sugestão (sem vagas livres)"
        : `Sugestão para ${free === 1 ? "a vaga livre" : `as ${free} vagas livres`}`;
  return (
    <Card className="gap-0 py-0">
      <header className="border-b px-5 py-4">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
      </header>
      {d.suggestion.length === 0 ? (
        <p className="px-5 py-4 text-neutral-600">Ninguém na lista para esta sessão.</p>
      ) : (
        <ul>
          {d.suggestion.map((x, i) => {
            const risk = riskBadge(x.risk);
            return (
              <li
                key={x.entryId}
                className={`flex flex-wrap items-center gap-3 border-t border-neutral-100 px-5 py-3 first:border-t-0 ${x.alert ? "bg-warning-bg" : ""}`}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground">{x.name}</span>
                    <span className="text-muted-foreground">· {x.age} anos</span>
                    {x.withoutApp ? <span className="text-muted-foreground">· sem app</span> : null}
                    {risk ? <Badge variant={TONE_BADGE[risk.tone]}>{risk.label}</Badge> : null}
                    {x.selfHarm ? <Badge variant="danger">Risco de autolesão · CVV 188 · SAMU 192</Badge> : null}
                    {x.noShowAlert ? <Badge variant="neutral">{x.noShows} faltas recentes</Badge> : null}
                  </div>
                  <span className="text-sm text-neutral-600" title={x.risk.rule}>
                    {reasonRow(x.risk, x.reasons)}
                  </span>
                </div>
                <Button
                  size="compact"
                  variant={i === 0 ? "primary" : "secondary"}
                  disabled={sending || !d.session.canAllocate}
                  onClick={() => allocate(x.entryId, x.name)}
                >
                  Alocar
                </Button>
                {errorFor(x.entryId) ? (
                  <div className="basis-full">
                    <Notice text={errorFor(x.entryId)} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
