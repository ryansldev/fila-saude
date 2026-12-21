"use client";

import { cn } from "@fila-saude/ui/lib/utils";
import { useState } from "react";

type Point = { label: string; value: number | null };

const W = 600;
const H = 140;

/**
 * A base dos gráficos: uma série, sem legenda, em linha com área ou em barras, na cor da marca (`chart-1`). Linha de
 * base cheia e uma guia tracejada no meio, em `border`. A faixa sem medida fica vazia (a linha quebra). Passar o
 * mouse mostra a faixa e o número; a tabela escondida serve ao teclado e ao leitor de tela. `small` é a versão de
 * 40 px que vai dentro do `Stat`.
 */
function Trend({
  points,
  label,
  unit = "",
  shape = "line",
  small = false,
  className,
}: {
  points: Point[];
  /** O nome da série, na legenda da tabela escondida. */
  label: string;
  unit?: string;
  shape?: "line" | "bars";
  small?: boolean;
  className?: string;
}) {
  const height = small ? "h-10" : "h-30";
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.value ?? 0)) * (shape === "line" ? 1.15 : 1);
  const n = Math.max(1, points.length);
  const slot = W / n;
  const x = (i: number) => (n === 1 ? W / 2 : shape === "line" ? (i * W) / (n - 1) : i * slot + slot / 2);
  const y = (v: number) => H - 2 - (v / max) * (H - 12);
  const text = (p: Point) =>
    `${p.label}: ${p.value === null ? "sem medida" : `${p.value.toLocaleString("pt-BR")}${unit}`}`;
  const shown = hover === null ? null : points[hover];
  // A linha quebra onde falta medida.
  const runs: { i: number; v: number }[][] = [];
  for (const [i, p] of points.entries()) {
    if (p.value === null) runs.push([]);
    else (runs.at(-1) ?? runs[runs.push([]) - 1]).push({ i, v: p.value });
  }
  const barW = Math.min(46, slot * 0.6);
  return (
    <div data-slot="trend" className={cn("relative mt-1", className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className={cn("block w-full", height)}
        aria-hidden="true"
        focusable="false"
      >
        <line x1="0" y1={H - 1} x2={W} y2={H - 1} className="stroke-border" strokeWidth="2" />
        {small ? null : <line x1="0" y1={H / 2} x2={W} y2={H / 2} className="stroke-border" strokeDasharray="4 6" />}
        {shape === "line"
          ? runs
              .filter((r) => r.length > 0)
              .map((r) => {
                const pts = r.map((p) => `${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
                return (
                  <g key={r[0].i}>
                    <polygon
                      points={`${x(r[0].i).toFixed(1)},${H - 1} ${pts} ${x(r[r.length - 1].i).toFixed(1)},${H - 1}`}
                      className="fill-chart-1/10"
                    />
                    <polyline
                      points={pts}
                      fill="none"
                      className="stroke-chart-1"
                      strokeWidth="1.75"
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
                  rx={Math.min(3, barW / 2)}
                  className={hover === i ? "fill-chart-1" : "fill-chart-1/30"}
                />
              ),
            )}
        {shape === "line" && hover !== null && shown?.value != null ? (
          <line
            x1={x(hover)}
            y1="0"
            x2={x(hover)}
            y2={H}
            className="stroke-neutral-500"
            strokeDasharray="3 4"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
      </svg>
      {/* A dica é só do mouse; teclado e leitor de tela leem a tabela escondida logo abaixo. */}
      <div className={cn("absolute inset-x-0 top-0 flex", height)} onMouseLeave={() => setHover(null)} aria-hidden>
        {points.map((p, i) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: idem, a dica de cada faixa só para o mouse.
          <div key={p.label} className="h-full flex-1" onMouseEnter={() => setHover(i)} />
        ))}
      </div>
      {shown ? (
        <span className="pointer-events-none absolute -top-7 left-0 rounded-md bg-neutral-900 px-2 py-0.5 text-sm font-medium text-white">
          {text(shown)}
        </span>
      ) : null}
      <div className="ds-num flex justify-between text-xs text-neutral-600" aria-hidden>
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

/**
 * A barra de parte do todo (0 a 1), para listas como "procura por serviço" (o número vem escrito ao lado) e para o
 * avanço de um assistente (`tone="primary"`).
 */
function Meter({
  value,
  tone = "chart",
  className,
}: {
  value: number;
  tone?: "chart" | "primary" | "ink";
  className?: string;
}) {
  return (
    <div data-slot="meter" className={cn("h-1.5 overflow-hidden rounded-full bg-neutral-100", className)} aria-hidden>
      <i
        className={cn(
          "block h-full rounded-full transition-[width] motion-reduce:transition-none",
          { chart: "bg-chart-1", primary: "bg-primary", ink: "bg-neutral-900" }[tone],
        )}
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
      />
    </div>
  );
}

/**
 * Colunas lado a lado (ex.: as faixas de idade): o percentual em cima, a coluna e o nome embaixo. `strong` pinta a
 * coluna que a frase destaca; as outras ficam claras.
 */
function Columns({
  items,
  className,
}: {
  items: { label: string; value: string; share: number; strong?: boolean }[];
  className?: string;
}) {
  return (
    <div data-slot="columns" className={cn("flex h-24 items-end gap-2.5", className)}>
      {items.map((c) => (
        <div key={c.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="ds-num text-xs font-semibold">{c.value}</span>
          <i
            aria-hidden
            className={cn("block w-full max-w-12 rounded-t-sm", c.strong ? "bg-primary" : "bg-primary/30")}
            style={{ height: `${Math.max(0, Math.min(1, c.share)) * 56}px` }}
          />
          <span className="text-xs text-muted-foreground">{c.label}</span>
        </div>
      ))}
    </div>
  );
}

export { Columns, Meter, Trend };
