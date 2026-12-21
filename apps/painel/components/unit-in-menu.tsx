"use client";

import type { TodaySummary, UnitKind } from "@fila-saude/schemas/unit";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { ItemButton } from "@fila-saude/ui/components/item";
import { Building2Icon, ChevronDownIcon, IdCardIcon, MapPinIcon } from "lucide-react";
import { useState } from "react";
import { SidePanel } from "@/components/form";
import { addressRows, summaryText, type UnitSummary, usePanelUnit } from "@/lib/current-unit";
import { useQuery } from "@/lib/use-query";
import { cn } from "@/lib/utils";

const KINDS: Record<UnitKind, string> = { ubs: "UBS", polyclinic: "Policlínica", mixed: "Unidade mista", upa: "UPA" };

const hint = (u: UnitSummary) => [u.name, ...(u.address ? addressRows(u.address) : [])].join("\n");

/**
 * A unidade em que a pessoa está trabalhando, no topo do menu (para o painel inteiro): uma linha com o
 * nome, a bolinha verde se há sessão aberta e, com mais de uma unidade, a troca num painel lateral com
 * todas as informações para confirmar que é aquela mesma.
 */
export function UnitInMenu() {
  const { all, current, choose, error, loaded, unit } = usePanelUnit();
  const today = useQuery<TodaySummary[]>(all.length > 0 ? "/v1/panel/units/today" : null, 60_000);
  const [open, setOpen] = useState(false);
  if (!loaded) return null;
  if (error || all.length === 0)
    return (
      <p className="mx-3 mb-2 rounded-md bg-neutral-50 px-3 py-2 text-sm text-muted-foreground">
        {error ?? "Nenhuma unidade"}
      </p>
    );
  const summaryOf = (id: string) => today.detail?.find((h) => h.unitId === id);
  const hasOpenSession = (summaryOf(current ?? "")?.open ?? 0) > 0;
  const several = all.length > 1;
  const content = (
    <>
      <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-brand-50 text-brand-700">
        <Building2Icon className="size-3.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 truncate text-left text-base font-medium text-foreground">
        {unit?.name ?? "Escolha a unidade"}
      </span>
      {hasOpenSession ? (
        <span className="size-2 shrink-0 rounded-full bg-success-solid" role="img" aria-label="sessão aberta" />
      ) : null}
      {several ? <ChevronDownIcon className="shrink-0 text-neutral-500" aria-hidden /> : null}
    </>
  );
  const box = "mx-3 mb-3 h-10 gap-2 px-2";
  return (
    <>
      {several ? (
        <Button
          variant="secondary"
          title={unit ? hint(unit) : undefined}
          aria-label={`Unidade: ${unit?.name ?? "nenhuma"}. Trocar de unidade`}
          onClick={() => setOpen(true)}
          className={box}
        >
          {content}
        </Button>
      ) : (
        <div
          className={cn("flex items-center rounded-md border border-border bg-card", box)}
          title={unit ? hint(unit) : undefined}
        >
          {content}
        </div>
      )}
      <SidePanel open={open} onClose={() => setOpen(false)} title="Em qual unidade você está?">
        <ul className="flex flex-col gap-3">
          {all.map((u) => {
            const chosen = u.id === current;
            const summary = summaryText(summaryOf(u.id), u.timeZone);
            return (
              <li key={u.id}>
                <ItemButton
                  variant="outline"
                  aria-current={chosen || undefined}
                  onClick={() => {
                    choose(u.id);
                    setOpen(false);
                  }}
                  className="grid grid-cols-[36px_1fr_auto] items-start gap-3 p-4"
                >
                  <span
                    className={cn(
                      "flex size-9 items-center justify-center rounded-md",
                      chosen ? "bg-primary text-white" : "bg-brand-50 text-brand-700",
                    )}
                  >
                    <Building2Icon className="size-4.5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-base font-semibold text-foreground">{u.name}</span>
                    {u.address ? (
                      <span className="flex gap-1.5 text-sm text-muted-foreground">
                        <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span className="flex flex-col">
                          {addressRows(u.address).map((l) => (
                            <span key={l}>{l}</span>
                          ))}
                        </span>
                      </span>
                    ) : null}
                    <span className="flex flex-wrap items-center gap-2">
                      {u.kind ? <Badge variant="outline">{KINDS[u.kind]}</Badge> : null}
                      <Badge variant="outline">
                        <IdCardIcon aria-hidden />
                        {u.cnes ? `CNES ${u.cnes}` : "sem CNES"}
                      </Badge>
                    </span>
                  </span>
                  {summary ? (
                    <Badge variant={(summaryOf(u.id)?.open ?? 0) > 0 ? "success" : "neutral"}>{summary}</Badge>
                  ) : null}
                </ItemButton>
              </li>
            );
          })}
        </ul>
      </SidePanel>
    </>
  );
}
