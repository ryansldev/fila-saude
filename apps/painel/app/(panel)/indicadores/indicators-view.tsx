"use client";

import { localDate } from "@fila-saude/domain";
import type { Indicators } from "@fila-saude/schemas/unit";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { FormField, Notice, Selection, Text } from "@/components/form";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useCurrentUnit } from "@/lib/current-unit";
import {
  type Change,
  type ChangeKind,
  CUSTOM,
  change,
  type Period,
  PRESETS,
  periodErrors,
  periodFromQuery,
  periodLabel,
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
 * Indicadores (IND-01, IND-02, AD-096): a unidade do menu num período (um atalho ou De/Até), com os 4 números
 * principais e a variação em relação ao período anterior. O período fica no endereço, para o voltar do navegador.
 */
export function IndicatorsView() {
  const { units, current, unit, error, loaded, reload } = useCurrentUnit(["view_unit_metrics"]);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = unit ? localDate(Date.now(), unit.timeZone) : null;
  const selected = today ? periodFromQuery((k) => params.get(k), today) : null;
  const period = selected?.period ?? null;
  const path = current && period ? `/v1/panel/units/${current}/indicators?from=${period.from}&to=${period.to}` : null;
  const q = useQuery<Indicators>(path, 60_000);
  // "Personalizado" escolhido na lista abre os campos antes de mudar o endereço.
  const [custom, setCustom] = useState(false);
  // Mudou o endereço (voltar do navegador, outro atalho): o formulário aberto à mão fecha.
  const search = params.toString();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `search` é o gatilho.
  useEffect(() => setCustom(false), [search]);
  const showCustom = custom || selected?.choice === CUSTOM;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Indicadores"
        description={unit ? `Mostrando: ${unit.name}.` : undefined}
        actions={
          period && selected ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-bold text-slate-600">{periodLabel(period)}</span>
              <Selection
                value={showCustom ? CUSTOM : selected.choice}
                onChange={(v) => {
                  if (v === CUSTOM) return setCustom(true);
                  setCustom(false);
                  router.push(`${pathname}?periodo=${v}`);
                }}
                options={[
                  ...PRESETS.map((p) => ({ value: p.id, label: p.label })),
                  { value: CUSTOM, label: "Personalizado" },
                ]}
                className="w-48"
              />
            </div>
          ) : null
        }
      />
      {showCustom && period && today ? (
        <CustomPeriod
          key={`${period.from}${period.to}`}
          initial={period}
          today={today}
          onApply={(p) => {
            setCustom(false);
            router.push(`${pathname}?periodo=${CUSTOM}&de=${p.from}&ate=${p.to}`);
          }}
        />
      ) : null}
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

/** IND-02: De e Até, com o erro no campo; a tela só muda com um período válido. */
function CustomPeriod({ initial, today, onApply }: { initial: Period; today: string; onApply: (p: Period) => void }) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<{ from?: string; to?: string }>({});
  return (
    <form
      className="flex flex-wrap items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const found = periodErrors(draft, today);
        setErrors(found);
        if (Object.keys(found).length === 0) onApply(draft);
      }}
    >
      <FormField label="De" error={errors.from} className="sm:w-48">
        <Text type="date" max={today} value={draft.from} onChange={(from) => setDraft({ ...draft, from })} />
      </FormField>
      <FormField label="Até" error={errors.to} className="sm:w-48">
        <Text type="date" max={today} value={draft.to} onChange={(to) => setDraft({ ...draft, to })} />
      </FormField>
      <Button type="submit" className="sm:mt-7">
        Ver período
      </Button>
    </form>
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
