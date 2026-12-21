"use client";

import { cn } from "@fila-saude/ui/lib/utils";
import { useState } from "react";

type Point = { label: string; value: number | null };

const W = 600;
const H = 140;

/**
 * A base dos gráficos: uma série, sem legenda, em linha com área ou em barras, na cor da marca (`chart-1`). Linha de
 * base cheia e uma guia tracejada no meio, em `border`. Nas barras grandes, o número fica em cima de cada barra e o
 * nome de cada faixa embaixo (até 12 faixas); a faixa com zero ganha um traço, para a conta dos dias fechar; a faixa
 * sem medida fica vazia (a linha quebra). Na linha, um ponto marca o último valor. Passar o mouse destaca a faixa e
 * mostra o número; a tabela escondida serve ao teclado e ao leitor de tela. `small` é a versão de 40 px que vai
 * dentro do `Stat`.
 */
function Trend({
  points,
  label,
  unit = "",
  shape = "line",
  small = false,
  tall = false,
  className,
}: {
  points: Point[];
  /** O nome da série, na legenda da tabela escondida. */
  label: string;
  unit?: string;
  shape?: "line" | "bars";
  small?: boolean;
  /** A versão alta (no mínimo 240 px, e cresce com o espaço que sobrar), para o gráfico principal de uma tela. */
  tall?: boolean;
  className?: string;
}) {
  const height = small ? "h-10" : tall ? "min-h-60 flex-1" : "h-30";
  const [hover, setHover] = useState<number | null>(null);
  const n = Math.max(1, points.length);
  // Com o número em cima das barras, sobra um respiro no topo para ele.
  const labeled = !small && shape === "bars" && n <= 12;
  const max = Math.max(1, ...points.map((p) => p.value ?? 0)) * (shape === "line" ? 1.15 : labeled ? 1.25 : 1);
  const slot = W / n;
  const x = (i: number) => (n === 1 ? W / 2 : shape === "line" ? (i * W) / (n - 1) : i * slot + slot / 2);
  const y = (v: number) => H - 2 - (v / max) * (H - 12);
  // A posição em % do quadro, para o que fica em HTML por cima do desenho (números e pontos não se deformam).
  const at = (i: number, v: number) => ({ left: `${(x(i) / W) * 100}%`, bottom: `${((H - y(v)) / H) * 100}%` });
  const text = (p: Point) =>
    `${p.label}: ${p.value === null ? "sem medida" : `${p.value.toLocaleString("pt-BR")}${unit}`}`;
  const shown = hover === null ? null : points[hover];
  // A linha quebra onde falta medida.
  const runs: { i: number; v: number }[][] = [];
  for (const [i, p] of points.entries()) {
    if (p.value === null) runs.push([]);
    else (runs.at(-1) ?? runs[runs.push([]) - 1]).push({ i, v: p.value });
  }
  // O ponto marca o último valor, ou a faixa sob o mouse.
  const dot = hover !== null && shown?.value != null ? { i: hover, v: shown.value } : runs.flat().at(-1);
  const barW = Math.min(small ? 46 : 64, slot * (small ? 0.6 : 0.7));
  return (
    <div data-slot="trend" className={cn("relative", small ? "mt-1" : "mt-2", className)}>
      <div className={cn("relative", height)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="block size-full"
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
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </g>
                  );
                })
            : points.map((p, i) =>
                p.value === null ? null : (
                  <rect
                    key={p.label}
                    x={(x(i) - barW / 2).toFixed(1)}
                    // Zero vira um traço na base: o dia existe, só não teve ninguém.
                    y={p.value === 0 ? H - 5 : y(p.value).toFixed(1)}
                    width={barW.toFixed(1)}
                    height={p.value === 0 ? 4 : (H - 2 - y(p.value)).toFixed(1)}
                    rx={Math.min(3, barW / 2)}
                    className={cn(
                      "transition-opacity duration-150 ease-[ease]",
                      p.value === 0 ? "fill-neutral-300" : "fill-chart-1",
                      hover !== null && hover !== i && "opacity-35",
                    )}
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
        {labeled
          ? points.map((p, i) =>
              p.value ? (
                <span
                  key={p.label}
                  aria-hidden
                  className="ds-num pointer-events-none absolute -translate-x-1/2 pb-0.5 text-xs font-semibold text-neutral-800"
                  style={at(i, p.value)}
                >
                  {p.value.toLocaleString("pt-BR")}
                </span>
              ) : null,
            )
          : null}
        {shape === "line" && dot ? (
          <i
            aria-hidden
            className="pointer-events-none absolute box-content size-2 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-card bg-chart-1"
            style={at(dot.i, dot.v)}
          />
        ) : null}
        {/* A dica é só do mouse; teclado e leitor de tela leem a tabela escondida logo abaixo. */}
        <div className="absolute inset-0 flex" onMouseLeave={() => setHover(null)} aria-hidden>
          {points.map((p, i) => (
            // biome-ignore lint/a11y/noStaticElementInteractions: idem, a dica de cada faixa só para o mouse.
            <div key={p.label} className="h-full flex-1" onMouseEnter={() => setHover(i)} />
          ))}
        </div>
      </div>
      {shown ? (
        <span className="pointer-events-none absolute -top-7 left-0 z-10 rounded-md bg-neutral-900 px-2 py-0.5 text-sm font-medium text-white">
          {text(shown)}
        </span>
      ) : null}
      {labeled ? (
        <div className="ds-num mt-1 flex text-xs text-neutral-600" aria-hidden>
          {points.map((p) => (
            <span key={p.label} className="flex-1 text-center">
              {p.label}
            </span>
          ))}
        </div>
      ) : (
        <div className="ds-num mt-1 flex justify-between text-xs text-neutral-600" aria-hidden>
          <span>{points[0]?.label}</span>
          <span>{points.at(-1)?.label}</span>
        </div>
      )}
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

/**
 * O anel: uma parte do todo (0 a 1) em volta, com o número no meio. A parte em `chart-1` (ou no verde de "deu
 * certo", com `tone="success"`), o resto em cinza-claro. Quem usa escreve a legenda ao lado, na mesma cor.
 */
function Ring({
  value,
  label,
  tone = "chart",
  className,
}: {
  value: number;
  tone?: "chart" | "success";
  /** O que vai no meio (ex.: "85%"). */
  label: string;
  className?: string;
}) {
  const r = 42;
  const length = 2 * Math.PI * r;
  const part = Math.max(0, Math.min(1, value));
  return (
    <div data-slot="ring" className={cn("relative size-36", className)}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true" focusable="false">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="11" className="stroke-neutral-100" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${part * length} ${length}`}
          className={cn(
            "transition-[stroke-dasharray] duration-300 ease-(--ds-ease-out) motion-reduce:transition-none",
            tone === "success" ? "stroke-success-solid" : "stroke-chart-1",
          )}
        />
      </svg>
      <span className="ds-num absolute inset-0 flex items-center justify-center text-2xl font-semibold tracking-tight">
        {label}
      </span>
    </div>
  );
}

export { Columns, Meter, Ring, Trend };
