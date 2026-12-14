"use client";

import { localDate } from "@fila-saude/domain";
import type { Indicators } from "@fila-saude/schemas/unit";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Notice, Selection } from "@/components/form";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useCurrentUnit } from "@/lib/current-unit";
import {
  type Change,
  type ChangeKind,
  change,
  PRESETS,
  periodFromQuery,
  periodLabel,
  presetRange,
  rate,
} from "@/lib/indicators";
import { useQuery } from "@/lib/use-query";

const TONES: Record<Change["tone"], string> = {
  good: "bg-emerald-50 text-emerald-800",
  bad: "bg-red-50 text-red-800",
  neutral: "bg-slate-100 text-slate-700",
};

function Box({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-200 bg-white p-6 ${className}`}>{children}</section>;
}

/**
 * Indicadores (IND-01, AD-096): a unidade do menu num período escolhido por atalho, com os 4 números principais e a
 * variação em relação ao período anterior. O atalho fica no endereço (`?periodo=`), para o voltar do navegador.
 */
export function IndicatorsView() {
  const { units, current, unit, error, loaded, reload } = useCurrentUnit(["view_unit_metrics"]);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const preset = periodFromQuery(params.get("periodo"));
  const period = unit ? presetRange(preset, localDate(Date.now(), unit.timeZone)) : null;
  const path = current && period ? `/v1/panel/units/${current}/indicators?from=${period.from}&to=${period.to}` : null;
  const q = useQuery<Indicators>(path, 60_000);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Indicadores"
        description={unit ? `Mostrando: ${unit.name}.` : undefined}
        actions={
          period ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-bold text-slate-600">{periodLabel(period)}</span>
              <Selection
                value={preset}
                onChange={(v) => router.push(`${pathname}?periodo=${v}`)}
                options={PRESETS.map((p) => ({ value: p.id, label: p.label }))}
                className="w-48"
              />
            </div>
          ) : null
        }
      />
      {unit ? (
        <Body q={q} />
      ) : error ? (
        <Box className="flex flex-col items-start gap-3">
          <Notice text="Não foi possível carregar as unidades." />
          <Button onClick={reload}>Tentar de novo</Button>
        </Box>
      ) : loaded && units.length === 0 ? (
        <Box>Nenhuma unidade com indicadores para você.</Box>
      ) : (
        <Skeleton />
      )}
    </div>
  );
}

function Body({ q }: { q: { detail: Indicators | null; error: string | null; reload: () => void } }) {
  if (q.error)
    return (
      <Box className="flex flex-col items-start gap-3">
        <Notice text="Não foi possível carregar os indicadores." />
        <Button onClick={q.reload}>Tentar de novo</Button>
      </Box>
    );
  const m = q.detail;
  if (!m) return <Skeleton />;
  const now = m.current;
  const before = m.previous;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card
        label="Espera média por pessoa"
        value={now.wait.averageMin}
        unit=" min"
        delta={change(now.wait.averageMin, before.wait.averageMin, "wait")}
      />
      <Card
        label="Atendidos"
        value={now.people.attended}
        delta={change(now.people.attended, before.people.attended, "count")}
      />
      <RateCard label="Desistência" kind="rate" part={(p) => p.cancelled} m={m} />
      <RateCard label="Faltas" kind="rate" part={(p) => p.noShows} m={m} />
    </div>
  );
}

type People = Indicators["current"]["people"];

function RateCard({
  label,
  kind,
  part,
  m,
}: {
  label: string;
  kind: ChangeKind;
  part: (p: People) => number;
  m: Indicators;
}) {
  const now = rate(part(m.current.people), m.current.people.entered);
  const before = rate(part(m.previous.people), m.previous.people.entered);
  return <Card label={label} value={now} unit="%" delta={change(now, before, kind)} />;
}

function Card({
  label,
  value,
  unit = "",
  delta,
}: {
  label: string;
  value: number | null;
  unit?: string;
  delta: Change | null;
}) {
  return (
    <Box>
      <p className="text-sm text-slate-500">{label}</p>
      {value === null ? (
        <p className="py-3 text-lg font-bold text-slate-500">sem medida</p>
      ) : (
        <p className="text-5xl leading-none font-extrabold tracking-tight text-slate-900">
          {value}
          <span className="text-xl">{unit}</span>
        </p>
      )}
      {delta ? (
        <p className={`mt-3 inline-flex rounded-full px-3 py-1 text-sm font-bold ${TONES[delta.tone]}`}>
          {delta.text}
          <span className="sr-only"> em relação ao período anterior</span>
        </p>
      ) : null}
    </Box>
  );
}

/** O esqueleto dos 4 cartões, sem nada girando. */
function Skeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      role="status"
      aria-busy="true"
      aria-label="Carregando os indicadores"
    >
      {[0, 1, 2, 3].map((k) => (
        <Box key={k}>
          <div className="h-4 w-32 rounded bg-slate-100" />
          <div className="mt-3 h-12 w-24 rounded-lg bg-slate-100" />
        </Box>
      ))}
    </div>
  );
}
