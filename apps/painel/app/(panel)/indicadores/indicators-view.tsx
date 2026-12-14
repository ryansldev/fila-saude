"use client";

import { localDate } from "@fila-saude/domain";
import type { Indicators } from "@fila-saude/schemas/unit";
import { SmartphoneIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { FormField, Notice, Text } from "@/components/form";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { PeriodPicker } from "@/components/ui/period-picker";
import { useCurrentUnit } from "@/lib/current-unit";
import {
  bucketLabel,
  type Change,
  type ChangeKind,
  type Choice,
  CUSTOM,
  cardValue,
  change,
  outcomes,
  type Period,
  PRESETS,
  periodErrors,
  periodFromQuery,
  periodLabel,
  reading,
  versus,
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
 * Indicadores (IND-01 a IND-03, AD-096): a unidade do menu num período (um atalho ou De/Até), com os 4 números
 * principais, a variação em relação ao período anterior e a tendência. O período fica no endereço.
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
  const [open, setOpen] = useState(false);
  // Mudou o endereço (voltar do navegador, outro atalho): a janela do período fecha.
  const search = params.toString();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `search` é o gatilho.
  useEffect(() => setOpen(false), [search]);
  const go = (query: string) => {
    setOpen(false);
    router.push(`${pathname}?${query}`);
  };
  const choices = [
    ...PRESETS.map((p) => ({ id: p.id as Choice, label: p.label })),
    { id: CUSTOM as Choice, label: "Personalizado" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Indicadores"
        description={unit ? `Mostrando: ${unit.name}.` : undefined}
        actions={
          period && selected && today ? (
            <PeriodPicker
              label={choices.find((c) => c.id === selected.choice)?.label ?? ""}
              range={periodLabel(period)}
              options={choices}
              current={selected.choice}
              pick={(id) => (id === CUSTOM ? undefined : go(`periodo=${id}`))}
              open={open}
              onOpenChange={setOpen}
            >
              <CustomPeriod
                key={`${period.from}${period.to}`}
                initial={period}
                today={today}
                compared={q.detail ? periodLabel({ from: q.detail.previousFrom, to: q.detail.previousTo }) : null}
                onApply={(p) => go(`periodo=${CUSTOM}&de=${p.from}&ate=${p.to}`)}
              />
            </PeriodPicker>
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

/** IND-02: De e Até, com o erro no campo; a tela só muda com um período válido. */
function CustomPeriod({
  initial,
  today,
  compared,
  onApply,
}: {
  initial: Period;
  today: string;
  compared: string | null;
  onApply: (p: Period) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<{ from?: string; to?: string }>({});
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const found = periodErrors(draft, today);
        setErrors(found);
        if (Object.keys(found).length === 0) onApply(draft);
      }}
    >
      <FormField label="De" error={errors.from}>
        <Text type="date" max={today} value={draft.from} onChange={(from) => setDraft({ ...draft, from })} />
      </FormField>
      <FormField label="Até" error={errors.to}>
        <Text type="date" max={today} value={draft.to} onChange={(to) => setDraft({ ...draft, to })} />
      </FormField>
      {compared ? <p className="text-sm text-slate-500">Comparado com {compared}.</p> : null}
      <Button type="submit">Aplicar</Button>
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
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-4 md:grid-cols-2">
        {CARDS.map((c) => {
          const value = cardValue(m.current, c.card);
          const before = cardValue(m.previous, c.card);
          return (
            <Card
              key={c.card}
              label={c.label}
              value={value}
              unit={c.unit}
              delta={change(value, before, c.kind)}
              against={versus(m)}
              phrase={reading(c.card, value, before, m.from === m.to)}
              shape={c.shape}
              trend={m.series.map((b) => ({ label: bucketLabel(b.key, m.bucket), value: cardValue(b, c.card) }))}
            />
          );
        })}
      </div>
      <InPeriod people={m.current.people} />
    </div>
  );
}

type CardId = Parameters<typeof cardValue>[1];
type Shape = "line" | "bars";
// Protótipo: espera e desistência são linhas (taxas que andam juntas); atendidos e faltas, barras (contagens).
const CARDS: { card: CardId; label: string; unit: string; kind: ChangeKind; shape: Shape }[] = [
  { card: "wait", label: "Espera média por pessoa", unit: " min", kind: "wait", shape: "line" },
  { card: "attended", label: "Atendidos", unit: "", kind: "count", shape: "bars" },
  { card: "cancelled", label: "Desistências", unit: "%", kind: "rate", shape: "line" },
  { card: "noShows", label: "Faltas", unit: "%", kind: "rate", shape: "bars" },
];

type Point = { label: string; value: number | null };

function Card({
  label,
  value,
  unit,
  delta,
  against,
  phrase,
  shape,
  trend,
}: {
  label: string;
  value: number | null;
  unit: string;
  delta: Change | null;
  against: string;
  phrase: string | null;
  shape: Shape;
  trend: Point[];
}) {
  return (
    <Box className="flex flex-col gap-1.5 px-5 py-4">
      <p className="text-sm font-bold text-slate-500">{label}</p>
      <div className="flex flex-wrap items-baseline gap-2">
        {value === null ? (
          <span className="py-1 text-lg font-bold text-slate-500">sem medida</span>
        ) : (
          <span className="text-[38px] leading-tight font-extrabold tracking-tight text-slate-900">
            {value.toLocaleString("pt-BR")}
            {unit}
          </span>
        )}
        {delta ? (
          <>
            <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${TONES[delta.tone]}`}>{delta.text}</span>
            <span className="text-sm text-slate-500">{against}</span>
          </>
        ) : null}
      </div>
      <Trend points={trend} unit={unit} label={label} shape={shape} />
      {phrase ? <p className="mt-1 text-sm text-slate-700">{phrase}</p> : null}
    </Box>
  );
}

const W = 600;
const H = 140;

/**
 * IND-03: a tendência do número no período (uma série, sem legenda): linha com área ou barras, com a linha de base e
 * uma guia tracejada no meio. A faixa sem medida fica vazia. Passar o mouse mostra a faixa e o número; a tabela
 * escondida serve ao leitor de tela.
 */
function Trend({ points, unit, label, shape }: { points: Point[]; unit: string; label: string; shape: Shape }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.value ?? 0)) * (shape === "line" ? 1.15 : 1);
  const n = Math.max(1, points.length);
  const slot = W / n;
  const x = (i: number) => (n === 1 ? W / 2 : shape === "line" ? (i * W) / (n - 1) : i * slot + slot / 2);
  const y = (v: number) => H - 2 - (v / max) * (H - 12);
  const shown = hover === null ? null : points[hover];
  const text = (p: Point) =>
    `${p.label}: ${p.value === null ? "sem medida" : `${p.value.toLocaleString("pt-BR")}${unit}`}`;
  // A linha quebra onde falta medida.
  const runs: { i: number; v: number }[][] = [];
  for (const [i, p] of points.entries()) {
    if (p.value === null) runs.push([]);
    else (runs.at(-1) ?? runs[runs.push([]) - 1]).push({ i, v: p.value });
  }
  const barW = Math.min(46, slot * 0.6);
  return (
    <div className="relative mt-1">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-[120px] w-full"
        aria-hidden="true"
        focusable="false"
      >
        <line x1="0" y1={H - 1} x2={W} y2={H - 1} stroke="#e1e8ea" strokeWidth="2" />
        <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="#e1e8ea" strokeDasharray="4 6" />
        {shape === "line"
          ? runs
              .filter((r) => r.length > 0)
              .map((r) => {
                const pts = r.map((p) => `${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
                return (
                  <g key={r[0].i}>
                    <polygon
                      points={`${x(r[0].i).toFixed(1)},${H - 1} ${pts} ${x(r[r.length - 1].i).toFixed(1)},${H - 1}`}
                      className="fill-primary/10"
                    />
                    <polyline
                      points={pts}
                      fill="none"
                      className="stroke-primary"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })
          : points.map((p, i) =>
              p.value === null || p.value === 0 ? null : (
                <rect
                  key={p.label}
                  x={(x(i) - barW / 2).toFixed(1)}
                  y={y(p.value).toFixed(1)}
                  width={barW.toFixed(1)}
                  height={(H - 2 - y(p.value)).toFixed(1)}
                  rx={Math.min(10, barW / 2)}
                  className={hover === i ? "fill-primary" : "fill-primary/35"}
                />
              ),
            )}
        {shape === "line" && hover !== null && shown?.value != null ? (
          <line
            x1={x(hover)}
            y1="0"
            x2={x(hover)}
            y2={H}
            stroke="#646b6c"
            strokeDasharray="3 4"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
      </svg>
      {/* A dica é só do mouse; teclado e leitor de tela leem a tabela escondida logo abaixo. */}
      <div className="absolute inset-x-0 top-0 flex h-[120px]" onMouseLeave={() => setHover(null)} aria-hidden>
        {points.map((p, i) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: idem, a dica de cada faixa só para o mouse.
          <div key={p.label} className="h-full flex-1" onMouseEnter={() => setHover(i)} />
        ))}
      </div>
      {shown ? (
        <span className="pointer-events-none absolute -top-6 left-0 rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
          {text(shown)}
        </span>
      ) : null}
      <div className="flex justify-between text-[11px] text-slate-500" aria-hidden>
        <span>{points[0]?.label}</span>
        <span>{points.at(-1)?.label}</span>
      </div>
      <table className="sr-only">
        <caption>{label}, por faixa do período</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>{p.value === null ? "sem medida" : `${p.value}${unit}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const OUTCOME_COLORS: Record<string, string> = {
  attended: "#2f9e44",
  inQueue: "#1a73c8",
  noShows: "#993029",
  cancelled: "#8a9496",
  reassigned: "#d9a400",
  otherExits: "#3d4445",
};

/** IND-05: a coluna "No período": o que aconteceu com quem entrou, somando o total, e quantos entraram pelo app. */
function InPeriod({ people }: { people: Indicators["current"]["people"] }) {
  const list = outcomes(people);
  return (
    <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-label="No período">
      <h2 className="px-4 pt-4 text-base font-extrabold text-slate-900">No período</h2>
      {people.entered === 0 ? (
        <p className="p-4 text-sm text-slate-500">Ninguém entrou numa fila no período.</p>
      ) : (
        <>
          <p className="px-4 pt-1 pb-1.5 text-sm text-slate-500">
            O que aconteceu com as <b className="text-slate-900">{people.entered.toLocaleString("pt-BR")}</b> pessoas
            que entraram
          </p>
          <div className="mx-4 my-1.5 flex h-3 gap-0.5 overflow-hidden rounded-md" aria-hidden>
            {list.map((o) => (
              <i
                key={o.key}
                className="block"
                style={{ width: `${o.share * 100}%`, background: OUTCOME_COLORS[o.key] }}
              />
            ))}
          </div>
          <ul>
            {list.map((o) => (
              <li key={o.key} className="flex items-center gap-2.5 border-t border-slate-200 px-4 py-2.5 text-sm">
                <span className="size-2.5 flex-none rounded-[3px]" style={{ background: OUTCOME_COLORS[o.key] }} />
                <b className="min-w-[52px] text-primary">{o.count.toLocaleString("pt-BR")}</b>
                <span className="flex-1">{o.label}</span>
                <span className="text-slate-500">{o.pct}</span>
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-2.5 border-t border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-900">
            <SmartphoneIcon className="size-4" aria-hidden />
            {people.viaApp.toLocaleString("pt-BR")} entraram pelo app
          </p>
        </>
      )}
    </aside>
  );
}

/** O esqueleto dos 4 cartões e da coluna, sem nada girando. */
function Skeleton() {
  return (
    <div
      className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]"
      role="status"
      aria-busy="true"
      aria-label="Carregando os indicadores"
    >
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((k) => (
          <Box key={k}>
            <div className="h-4 w-32 rounded bg-slate-100" />
            <div className="mt-3 h-12 w-24 rounded-lg bg-slate-100" />
            <div className="mt-4 h-[120px] rounded-lg bg-slate-50" />
          </Box>
        ))}
      </div>
      <Box>
        <div className="h-4 w-24 rounded bg-slate-100" />
        <div className="mt-3 h-3 rounded bg-slate-100" />
      </Box>
    </div>
  );
}
