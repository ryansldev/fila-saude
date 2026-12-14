"use client";

import type { UnitMetrics } from "@fila-saude/schemas/unit";
import { ChevronLeftIcon, ChevronRightIcon, SmartphoneIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Notice } from "@/components/form";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useCurrentUnit } from "@/lib/current-unit";
import { appShare, dayLabel, type Outcome, outcomes, shiftDay, waitingNowText } from "@/lib/metrics";
import { useQuery } from "@/lib/use-query";

const COLORS: Record<Outcome["key"], string> = {
  attended: "bg-emerald-600",
  inQueue: "bg-primary",
  noShows: "bg-red-700",
  cancelled: "bg-slate-400",
  reassigned: "bg-amber-400",
  otherExits: "bg-slate-600",
};

function Box({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-200 bg-white p-6 ${className}`}>{children}</section>;
}

/**
 * Resumo do dia (RNF-MET-02, AD-095, direção A "Manchete"): para a gestão da SMS e o gerente da unidade, a espera
 * média por pessoa em destaque e, ao lado, o que aconteceu com quem entrou. Sem dia escolhido, a API abre em hoje ou
 * no último dia com dados.
 */
export default function DaySummaryPage() {
  const { current, unit } = useCurrentUnit(["view_unit_metrics"]);
  const [date, setDate] = useState<string | null>(null);
  // Trocar de unidade volta ao dia padrão dela.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `current` é o gatilho.
  useEffect(() => setDate(null), [current]);
  const path = current ? `/v1/panel/units/${current}/metrics${date ? `?date=${date}` : ""}` : null;
  const q = useQuery<UnitMetrics>(path, 60_000);
  const m = q.detail;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Resumo do dia"
        description={unit ? `${unit.name} (troca no menu)` : undefined}
        actions={
          m?.hasHistory && !q.error ? (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon"
                icon={ChevronLeftIcon}
                aria-label="Dia anterior"
                onClick={() => setDate(shiftDay(m.date, -1))}
              />
              <strong className="px-1 font-extrabold text-slate-900">{dayLabel(m.date, m.today)}</strong>
              <Button
                variant="secondary"
                size="icon"
                icon={ChevronRightIcon}
                aria-label="Próximo dia"
                disabled={m.date >= m.today}
                onClick={() => setDate(shiftDay(m.date, 1))}
              />
            </div>
          ) : null
        }
      />
      <Body q={q} onLastDay={() => setDate(null)} />
    </div>
  );
}

function Body({
  q,
  onLastDay,
}: {
  q: { detail: UnitMetrics | null; error: string | null; reload: () => void };
  onLastDay: () => void;
}) {
  // O erro não deixa números velhos na tela.
  if (q.error)
    return (
      <Box className="flex flex-col items-start gap-3">
        <Notice text="Não foi possível carregar o resumo." />
        <Button onClick={q.reload}>Tentar de novo</Button>
      </Box>
    );
  const m = q.detail;
  if (!m) return <Skeleton />;
  if (!m.hasHistory) return <Box>Os números aparecem depois do primeiro dia de fila.</Box>;
  if (m.empty)
    return (
      <Box className="flex flex-col items-start gap-3">
        <p className="font-semibold text-slate-700">Nenhum atendimento neste dia.</p>
        <Button variant="secondary" onClick={onLastDay}>
          Ver o último dia com dados
        </Button>
      </Box>
    );

  const list = outcomes(m.people);
  const share = appShare(m.people);
  const scale = Math.max(1, ...m.byQueue.map((b) => b.longestMin ?? 0));
  return (
    <>
      {m.fallback ? (
        <p className="-mt-3 text-sm text-slate-500">
          Hoje ainda não teve atendimento: mostrando o último dia com dados.
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Box>
          <p className="text-sm text-slate-500">Espera média dentro da unidade, por pessoa</p>
          {m.wait.averageMin === null ? (
            <p className="py-2 text-slate-600">Ninguém foi chamado na unidade ainda.</p>
          ) : (
            <p className="text-6xl leading-none font-extrabold tracking-tight text-slate-900">
              {m.wait.averageMin}
              <span className="ml-1 text-xl">min</span>
            </p>
          )}
          {m.wait.longest ? (
            <p className="mt-2 text-sm text-slate-500">
              a mais longa foi de {m.wait.longest.min} min, em {m.wait.longest.queue}
            </p>
          ) : null}
          {m.wait.calledFromHome > 0 ? (
            <p className="text-sm text-slate-500">
              {m.wait.calledFromHome === 1
                ? "1 chamado ainda em casa fica fora da média"
                : `${m.wait.calledFromHome} chamados ainda em casa ficam fora da média`}
            </p>
          ) : null}
          {m.open ? (
            <p className="mt-3 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800">
              {waitingNowText(m.waitingNow)}
            </p>
          ) : null}
          {m.byQueue.length > 0 ? (
            <div className="mt-6">
              <h2 className="mb-2 font-extrabold text-slate-900">Espera por serviço</h2>
              <ul className="flex flex-col">
                {m.byQueue.map((b) => (
                  <li
                    key={b.queue}
                    className="grid grid-cols-[8rem_minmax(0,1fr)_7.5rem] items-center gap-3 border-t border-slate-100 py-2 first:border-t-0"
                  >
                    <span className="truncate text-sm">{b.queue}</span>
                    <div className="relative h-3 rounded-full bg-slate-100">
                      <i
                        className="block h-full rounded-full bg-primary"
                        style={{ width: `${((b.averageMin ?? 0) / scale) * 100}%` }}
                      />
                      {b.longestMin !== null ? (
                        <u
                          className="absolute -top-1 h-5 w-0.5 bg-slate-900/50"
                          style={{ left: `${(b.longestMin / scale) * 100}%` }}
                        />
                      ) : null}
                    </div>
                    <span className="text-right text-sm font-extrabold">
                      {b.averageMin === null ? "sem medida" : `${b.averageMin} min · máx ${b.longestMin}`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-slate-500">Barra: espera média. Traço: a mais longa.</p>
            </div>
          ) : null}
        </Box>
        <Box>
          <h2 className="mb-3 font-extrabold text-slate-900">
            {m.people.entered === 1 ? "A pessoa que entrou" : `As ${m.people.entered} pessoas que entraram`}
            {m.open ? " até agora" : ""}
          </h2>
          <div className="flex h-7 overflow-hidden rounded-lg" aria-hidden>
            {list.map((o) => (
              <i
                key={o.key}
                className={`block h-full ${COLORS[o.key]}`}
                style={{ width: `${(o.count / m.people.entered) * 100}%` }}
              />
            ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {list.map((o) => (
              <li key={o.key} className="inline-flex items-center gap-1.5">
                <span aria-hidden className={`size-2.5 rounded-sm ${COLORS[o.key]}`} />
                {o.count} {o.label}
              </li>
            ))}
          </ul>
          {share !== null ? (
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800">
              <SmartphoneIcon className="size-4" aria-hidden />
              {share}% entraram pelo app
            </p>
          ) : null}
        </Box>
      </div>
    </>
  );
}

/** O esqueleto da mesma tela, sem nada girando. */
function Skeleton() {
  return (
    <div
      className="grid gap-4 lg:grid-cols-[1.1fr_1fr]"
      role="status"
      aria-busy="true"
      aria-label="Carregando o resumo"
    >
      {[0, 1].map((k) => (
        <Box key={k}>
          <div className="h-4 w-48 rounded bg-slate-100" />
          <div className="mt-3 h-14 w-32 rounded-lg bg-slate-100" />
          <div className="mt-6 h-3 w-full rounded bg-slate-100" />
          <div className="mt-3 h-3 w-4/5 rounded bg-slate-100" />
        </Box>
      ))}
    </div>
  );
}
