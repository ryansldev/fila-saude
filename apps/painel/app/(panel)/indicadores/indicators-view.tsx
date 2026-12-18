"use client";

import { AGE_BANDS, localDate } from "@fila-saude/domain";
import type { Indicators, NetworkIndicators } from "@fila-saude/schemas/unit";
import { SmartphoneIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { FormField, Notice, Text } from "@/components/form";
import { PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { PeriodPicker } from "@/components/ui/period-picker";
import { PickCard } from "@/components/ui/pick-card";
import { Segmented } from "@/components/ui/segmented";
import { useCurrentUnit, userUnits } from "@/lib/current-unit";
import {
  advanceRows,
  bucketLabel,
  type Change,
  type ChangeKind,
  type Choice,
  CUSTOM,
  cardValue,
  change,
  demandReading,
  heatRows,
  idleSlots,
  NETWORK,
  type NetworkCard,
  networkCards,
  networkReading,
  outcomes,
  outsideRows,
  type Period,
  PRESETS,
  periodErrors,
  periodFromQuery,
  periodLabel,
  reading,
  servicesReading,
  systemRows,
  teamReading,
  versus,
  WEEKDAY_SHORT,
  whoReading,
} from "@/lib/indicators";
import { useMe } from "@/lib/session";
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
  const { units, current, unit, choose, error, loaded, reload } = useCurrentUnit(["view_unit_metrics"]);
  const me = useMe();
  // IND-04: a rede é da gestão da SMS (perfil no município); o gerente vê só a unidade dele.
  const canNetwork = me.state === "authenticated" && userUnits(me.me).all;
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = unit ? localDate(Date.now(), unit.timeZone) : null;
  const selected = today ? periodFromQuery((k) => params.get(k), today) : null;
  const period = selected?.period ?? null;
  const range = period ? `from=${period.from}&to=${period.to}` : null;
  const onNetwork = canNetwork && params.get("escopo") === NETWORK;
  // Só um período que chega a hoje muda sozinho: o passado recarrega de hora em hora, não a cada minuto.
  const every = period && today && period.to < today ? 3_600_000 : 60_000;
  const unitQ = useQuery<Indicators>(
    current && range && !onNetwork ? `/v1/panel/units/${current}/indicators?${range}` : null,
    every,
  );
  const netQ = useQuery<NetworkIndicators>(canNetwork && range ? `/v1/panel/indicators?${range}` : null, every);
  const q = onNetwork ? netQ : unitQ;
  const [open, setOpen] = useState(false);
  // Mudou o endereço (voltar do navegador, outro atalho): a janela do período fecha.
  const search = params.toString();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `search` é o gatilho.
  useEffect(() => setOpen(false), [search]);
  // Troca parte do endereço e mantém o resto (o período ao trocar a unidade, a unidade ao trocar o período).
  const go = (change: Record<string, string | null>) => {
    setOpen(false);
    const next = new URLSearchParams(search);
    for (const [k, v] of Object.entries(change)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    router.push(`${pathname}?${next.toString()}`);
  };
  const choices = [
    ...PRESETS.map((p) => ({ id: p.id as Choice, label: p.label })),
    { id: CUSTOM as Choice, label: "Personalizado" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Indicadores"
        description={onNetwork ? "Mostrando: toda a rede." : unit ? `Mostrando: ${unit.name}.` : undefined}
        actions={
          period && selected && today ? (
            <PeriodPicker
              label={choices.find((c) => c.id === selected.choice)?.label ?? ""}
              range={periodLabel(period)}
              options={choices}
              current={selected.choice}
              pick={(id) => (id === CUSTOM ? undefined : go({ periodo: id, de: null, ate: null }))}
              open={open}
              onOpenChange={setOpen}
            >
              <CustomPeriod
                key={`${period.from}${period.to}`}
                initial={period}
                today={today}
                compared={q.detail ? periodLabel({ from: q.detail.previousFrom, to: q.detail.previousTo }) : null}
                onApply={(p) => go({ periodo: CUSTOM, de: p.from, ate: p.to })}
              />
            </PeriodPicker>
          ) : null
        }
      />
      {canNetwork && netQ.detail ? (
        <Network
          net={netQ.detail}
          chosen={onNetwork ? NETWORK : current}
          pick={(id) => {
            if (id === NETWORK) return go({ escopo: NETWORK });
            choose(id);
            go({ escopo: null });
          }}
        />
      ) : null}
      {unit || onNetwork ? (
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
      noValidate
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
      {compared ? <p className="text-sm text-slate-500">Comparado com {compared}</p> : null}
      <Button type="submit">Aplicar</Button>
    </form>
  );
}

const PILL: Record<NetworkCard["waitTone"], string> = {
  good: "bg-emerald-50 text-emerald-800",
  warn: "bg-amber-50 text-amber-900",
  bad: "bg-red-50 text-red-800",
  neutral: "bg-slate-100 text-slate-700",
};

/** IND-04: os cartões da rede (só a gestão da SMS). Escolher um muda a tela toda; o traço é a média da rede. */
function Network({ net, chosen, pick }: { net: NetworkIndicators; chosen: string | null; pick: (id: string) => void }) {
  const { cards, average } = networkCards(net);
  const phrase = networkReading(net);
  return (
    <Box className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[17px] font-extrabold text-slate-900">Unidades da rede, por atendimento</h2>
        <span className="rounded-full bg-[#e8f1fb] px-2.5 py-0.5 text-xs font-extrabold text-[#145a9b]">
          só a gestão da SMS vê
        </span>
      </div>
      <p className="mt-1.5 mb-3.5 text-sm text-slate-700">
        {phrase ? `${phrase} ` : ""}Escolha uma unidade, ou a rede inteira, e a tela toda mostra os números dela. O
        traço é a média da rede.
      </p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        {cards.map((c) => (
          <PickCard
            key={c.id}
            selected={c.id === chosen}
            onClick={() => pick(c.id)}
            className="flex flex-col gap-2 p-3.5"
          >
            <span className="flex items-center justify-between gap-1.5">
              <b className="text-[15px]">{c.name}</b>
              <span className="text-xs text-slate-500">{c.position}</span>
            </span>
            <span className="flex items-baseline gap-1.5">
              <span className="text-[26px] font-extrabold">{c.attended.toLocaleString("pt-BR")}</span>
              <span className="text-[13px] text-slate-500">atendidos</span>
            </span>
            <span className="relative block h-2.5 rounded-[5px] bg-slate-100" aria-hidden>
              <i
                className={`absolute inset-y-0 left-0 block rounded-[5px] ${c.id === NETWORK ? "bg-blue-900" : "bg-primary"}`}
                style={{ width: `${c.bar * 100}%` }}
              />
              {c.id === NETWORK ? null : (
                <i
                  className="absolute -inset-y-1 block border-l-2 border-dashed border-slate-900"
                  style={{ left: `${average * 100}%` }}
                />
              )}
            </span>
            <span className="flex flex-wrap gap-1.5 text-[13px]">
              <span className={`rounded-full px-2.5 py-1 ${PILL[c.waitTone]}`}>
                espera {c.wait === null ? "sem medida" : `${c.wait} min`}
              </span>
              <span className={`rounded-full px-2.5 py-1 ${PILL[c.noShowsTone]}`}>
                faltas {c.noShows === null ? "sem medida" : `${c.noShows}%`}
              </span>
              <span className={`rounded-full px-2.5 py-1 ${PILL.neutral}`}>
                app {c.app === null ? "sem medida" : `${c.app}%`}
              </span>
            </span>
          </PickCard>
        ))}
      </div>
    </Box>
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
    <>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="grid gap-4 md:grid-cols-2" aria-label="Números do período">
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
        </section>
        <Aside m={m} />
      </div>
      <Demand m={m} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Services s={m.sections.services} />
        <Who w={m.sections.who} />
        <Advance a={m.sections.advance} />
        <NextStep
          title="Tempo de atendimento na sala"
          text='Precisa guardar a hora do "Finalizar" de cada atendimento, que hoje o sistema não registra. Próximo passo.'
        />
      </div>
      <Team t={m.operations.team} />
      <div className="grid gap-4 lg:grid-cols-2">
        <SystemHealth s={m.operations.system} />
        <Slots o={m.operations} />
        <NextStep
          title="Por que desistem"
          text='Precisa de uma pergunta de um toque no app ao desistir ("melhorei", "não consigo ir", "demorou demais"…). Próximo passo.'
        />
        <NextStep
          title="Satisfação (NPS)"
          text='Precisa de uma pergunta no app depois do atendimento ("de 0 a 10, quanto recomendaria?"). Próximo passo.'
        />
      </div>
    </>
  );
}

function Section({
  title,
  note,
  phrase,
  children,
}: {
  title: string;
  note?: string;
  phrase?: string | null;
  children: ReactNode;
}) {
  return (
    <Box className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[17px] font-extrabold text-slate-900">{title}</h2>
        {note ? <span className="text-[13px] text-slate-500">{note}</span> : null}
      </div>
      {phrase ? <p className="mt-1 text-sm text-slate-700">{phrase}</p> : null}
      <div className="mt-3">{children}</div>
    </Box>
  );
}

const HEAT = [
  "bg-slate-50 text-slate-400",
  "bg-[#e8f1fb] text-slate-700",
  "bg-[#8cb9e6] text-[#0b2f52]",
  "bg-[#1a73c8] text-white",
  "bg-[#0f4a82] text-white",
];

/** IND-07: quando a procura aperta. Num período, o mapa dia × hora; num dia só, as chegadas hora a hora. */
function Demand({ m }: { m: Indicators }) {
  const d = m.sections.demand;
  const rows = heatRows(d);
  // Num dia só, o mapa seria uma linha: as chegadas hora a hora em barras.
  if (m.from === m.to)
    return (
      <Section title="Quando a procura aperta" note="chegadas à unidade, hora a hora" phrase={demandReading(d)}>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">Ninguém chegou à unidade no dia.</p>
        ) : (
          <Trend
            points={(rows[0]?.cells ?? []).map((c) => ({ label: `${c.hour}h`, value: c.perDay }))}
            unit=""
            label="Chegadas à unidade"
            shape="bars"
          />
        )}
      </Section>
    );
  return (
    <Section
      title="Quando a procura aperta"
      note="chegadas por hora, média por dia no período"
      phrase={demandReading(d)}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">Ninguém chegou à unidade no período.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-separate border-spacing-1 text-xs text-slate-500">
              <caption className="sr-only">Chegadas por dia da semana e hora, média por dia</caption>
              <thead>
                <tr>
                  <td />
                  {d.hours.map((h) => (
                    <th key={h} scope="col" className="font-normal">
                      {h}h
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.weekday}>
                    <th scope="row" className="w-11 text-left font-bold">
                      {WEEKDAY_SHORT[r.weekday]}
                    </th>
                    {r.cells.map((c) => (
                      <td key={c.hour} className={`h-[30px] rounded-md text-center font-extrabold ${HEAT[c.level]}`}>
                        {c.perDay === 0 ? "" : c.perDay.toLocaleString("pt-BR")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500" aria-hidden>
            menos
            {HEAT.slice(1).map((c) => (
              <span key={c} className={`h-2.5 w-[18px] rounded-[3px] ${c}`} />
            ))}
            mais
          </div>
        </>
      )}
    </Section>
  );
}

function Bar({ share, tone = "bg-primary" }: { share: number; tone?: string }) {
  return (
    <div className="h-3 overflow-hidden rounded-md bg-slate-100" aria-hidden>
      <i className={`block h-full rounded-md ${tone}`} style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
    </div>
  );
}

/** IND-08: procura por serviço: pessoas e espera média de cada fila de entrada. */
function Services({ s }: { s: Indicators["sections"]["services"] }) {
  const max = Math.max(1, ...s.map((x) => x.entered));
  return (
    <Section title="Procura por serviço" phrase={servicesReading(s)}>
      {s.length === 0 ? (
        <p className="text-sm text-slate-500">Ninguém entrou numa fila no período.</p>
      ) : (
        <ul className="flex flex-col">
          {s.map((x) => (
            <li
              key={x.queueId}
              className="grid grid-cols-[150px_minmax(0,1fr)_auto] items-center gap-2.5 py-1.5 text-sm"
            >
              <span>{x.name}</span>
              <Bar share={x.entered / max} />
              <span className="text-right font-extrabold">
                {x.entered.toLocaleString("pt-BR")}{" "}
                <span className="rounded-full bg-[#e8f1fb] px-2 py-px text-xs font-bold text-[#145a9b]">
                  {x.waitMin === null ? "espera sem medida" : `espera ${x.waitMin} min`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-500">Pessoas e espera média de cada serviço.</p>
    </Section>
  );
}

/** IND-09: quem atendemos: classificação de risco, prioridade, urgência, retorno e idade. */
function Who({ w }: { w: Indicators["sections"]["who"] }) {
  const total = Object.values(w.risk).reduce((a, b) => a + b, 0);
  const urgent = w.risk.urgent + w.risk.very_urgent + w.risk.emergency;
  const risk = [
    { label: "rotina", n: w.risk.routine, tone: "bg-[#e8f1fb] text-[#145a9b]" },
    { label: "atenção", n: w.risk.attention, tone: "bg-[#fffae8] text-[#66520a]" },
    { label: "urgente", n: urgent, tone: "bg-[#fef2f1] text-[#993029]" },
  ].filter((r) => r.n > 0);
  const aged = Object.values(w.ages).reduce((a, b) => a + b, 0);
  const maxAge = Math.max(1, ...Object.values(w.ages));
  const pct = (n: number, of: number) => `${of === 0 ? 0 : Math.round((n / of) * 100)}%`;
  if (total === 0)
    return (
      <Section title="Quem atendemos">
        <p className="text-sm text-slate-500">Ninguém entrou numa fila no período.</p>
      </Section>
    );
  return (
    <Section title="Quem atendemos" phrase={whoReading(w)}>
      <p className="mb-1.5 text-[13px] font-bold text-slate-500">Classificação de risco</p>
      {/* A barra só com a cor; os nomes e as % na legenda (uma fatia estreita cortava o texto). */}
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-lg" aria-hidden="true">
        {risk.map((r) => (
          <span key={r.label} className={r.tone} style={{ width: `${(r.n / total) * 100}%` }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs font-extrabold">
        {risk.map((r) => (
          <span key={r.label} className={`rounded-full px-2.5 py-1 ${r.tone}`}>
            {r.label} {pct(r.n, total)}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
          <b>{w.legalPriority.toLocaleString("pt-BR")}</b> com prioridade legal
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
          <b>{w.urgencyConfirmed.toLocaleString("pt-BR")}</b> com urgência confirmada
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
          <b>{w.returning.toLocaleString("pt-BR")}</b> voltaram no período
        </span>
      </div>
      {aged > 0 ? (
        <>
          <p className="mt-3.5 mb-1.5 text-[13px] font-bold text-slate-500">Idade</p>
          <div className="flex h-24 items-end gap-2.5">
            {AGE_BANDS.map((b) => (
              <div key={b} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs font-extrabold">{pct(w.ages[b], aged)}</span>
                <i
                  className={`block w-full max-w-12 rounded-t-lg rounded-b-sm ${b === "60+" ? "bg-primary" : "bg-primary/35"}`}
                  style={{ height: `${(w.ages[b] / maxAge) * 56}px` }}
                />
                <span className="text-xs text-slate-500">{b}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </Section>
  );
}

/** Um dado que ainda não existe: o cartão tracejado do protótipo, com o que falta para medir. */
function NextStep({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-4">
      <h2 className="text-[17px] font-extrabold text-slate-700">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{text}</p>
    </section>
  );
}

/** IND-11: equipe e salas: chegadas e salas chamando por hora (dois gráficos, cada um na sua escala) e as pausas. */
function Team({ t }: { t: Indicators["operations"]["team"] }) {
  const points = (values: number[]) => t.hours.map((h, i) => ({ label: `${h}h`, value: values[i] ?? 0 }));
  return (
    <Section title="Equipe e salas" phrase={teamReading(t)}>
      {t.hours.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhuma chegada nem chamada no período.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-[13px] font-bold text-slate-500">Chegadas por hora, média por dia</p>
            <Trend points={points(t.arrivals)} unit="" label="Chegadas por hora" shape="bars" />
          </div>
          <div>
            <p className="text-[13px] font-bold text-slate-500">Salas chamando por hora, média por dia</p>
            <Trend points={points(t.rooms)} unit="" label="Salas chamando por hora" shape="bars" />
          </div>
        </div>
      )}
      <p className="mt-3 text-[13px]">
        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-900">
          <b>{t.breakMin.toLocaleString("pt-BR")} min</b> de pausa planejada nas sessões
        </span>
      </p>
    </Section>
  );
}

/** IND-12: o sistema está funcionando? */
function SystemHealth({ s }: { s: Indicators["operations"]["system"] }) {
  return (
    <Section title="O sistema está funcionando?">
      <ul>
        {systemRows(s).map((r) => (
          <li key={r.label} className="flex items-center gap-2.5 border-t border-slate-200 py-2.5 text-sm">
            <span className="flex-1">{r.label}</span>
            <b>{r.value}</b>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** IND-13: vagas e agenda: vagas usadas e ociosas; da lista de espera, dias até a vaga, recusas e "ainda precisa?". */
function Slots({ o }: { o: Indicators["operations"] }) {
  const idle = idleSlots(o.slots);
  const maxDays = Math.max(1, ...o.agenda.queues.map((q) => q.averageDays));
  return (
    <Section
      title="Vagas e agenda"
      phrase={idle === null ? null : `${idle}% das vagas das sessões ficaram sem ninguém.`}
    >
      {idle !== null ? (
        <div className="mb-3 flex h-[26px] gap-0.5 overflow-hidden rounded-lg text-xs font-extrabold">
          <span
            className="flex items-center bg-primary px-2 whitespace-nowrap text-white"
            style={{ width: `${100 - idle}%` }}
          >
            ocupadas {100 - idle}%
          </span>
          {idle > 0 ? (
            <span
              className="flex items-center bg-slate-100 px-2 whitespace-nowrap text-slate-700"
              style={{ width: `${idle}%` }}
            >
              ociosas {idle}%
            </span>
          ) : null}
        </div>
      ) : null}
      <p className="mb-1.5 text-[13px] font-bold text-slate-500">Lista de espera da agenda: dias até a vaga</p>
      {o.agenda.queues.length === 0 ? (
        <p className="text-sm text-slate-500">Ninguém saiu da lista de espera para uma vaga no período.</p>
      ) : (
        <ul>
          {o.agenda.queues.map((q) => (
            <li key={q.queueId} className="grid grid-cols-[150px_minmax(0,1fr)_70px] items-center gap-2.5 py-1 text-sm">
              <span>{q.name}</span>
              <Bar share={q.averageDays / maxDays} />
              <b className="text-right">
                {q.averageDays.toLocaleString("pt-BR")} {q.averageDays === 1 ? "dia" : "dias"}
              </b>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
          <b>{o.agenda.refusals.toLocaleString("pt-BR")}</b> recusas de vaga
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
          <b>{o.agenda.askedStillNeed.toLocaleString("pt-BR")}</b> receberam o "ainda precisa?"
        </span>
      </div>
    </Section>
  );
}

/** IND-10: com quanto tempo se inscrevem antes do dia. */
function Advance({ a }: { a: Indicators["sections"]["advance"] }) {
  const rows = advanceRows(a);
  const max = Math.max(1, ...rows.map((r) => r.pct));
  const total = rows.reduce((n, r) => n + r.count, 0);
  return (
    <Section
      title="Com quanto tempo se inscrevem"
      phrase={total === 0 ? null : `${rows[0].pct}% se inscrevem no próprio dia.`}
    >
      {total === 0 ? (
        <p className="text-sm text-slate-500">Ninguém entrou numa fila no período.</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[130px_minmax(0,1fr)_46px] items-center gap-2.5 py-1.5 text-sm">
              <span>{r.label}</span>
              <Bar share={r.pct / max} />
              <b className="text-right">{r.pct}%</b>
            </li>
          ))}
        </ul>
      )}
    </Section>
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

/** A coluna ao lado dos cartões: "No período" e, com hoje no período e uma unidade, "Agora" (IND-05, IND-06). */
function Aside({ m }: { m: Indicators }) {
  const [tab, setTab] = useState<"period" | "now">("period");
  const now = m.now;
  return (
    <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-label="Resumo do período">
      <div className="p-3">
        {now ? (
          <Segmented
            label="O que ver"
            options={[
              { id: "period", label: "No período" },
              { id: "now", label: "Agora" },
            ]}
            current={tab}
            change={setTab}
          />
        ) : (
          <h2 className="px-1 pt-1 text-base font-extrabold text-slate-900">No período</h2>
        )}
      </div>
      {now && tab === "now" ? (
        <Now now={now} />
      ) : (
        <InPeriod people={m.current.people} outside={m.sections.referredOutside} />
      )}
    </aside>
  );
}

/** IND-06: o que acontece agora na unidade (a tela busca de novo a cada minuto). */
function Now({ now }: { now: NonNullable<Indicators["now"]> }) {
  const row = "flex justify-between border-t border-slate-200 pt-2.5 text-sm";
  return (
    <div className="flex flex-col gap-3 px-4 pt-1 pb-4">
      <div className="rounded-xl bg-emerald-50 px-3.5 py-3 text-emerald-900">
        <b className="text-[26px]">{now.waiting}</b> esperando agora
        {now.oldestMin !== null ? (
          <span className="block text-[13px]">a mais antiga há {now.oldestMin} min</span>
        ) : null}
      </div>
      <p className={row}>
        <span>Salas chamando</span>
        <b>
          {now.roomsCalling} de {now.roomsOpen}
        </b>
      </p>
      <p className={row}>
        <span>Chamados hoje</span>
        <b>{now.calledToday}</b>
      </p>
      <p className={row}>
        <span>Espera agora, na média</span>
        <b>{now.averageMin === null ? "sem medida" : `${now.averageMin} min`}</b>
      </p>
      <p className="text-xs text-slate-500">Atualiza a cada minuto. Só aparece com o dia de hoje no período.</p>
    </div>
  );
}

/** IND-05: "No período": o que aconteceu com quem entrou, somando o total, e quantos entraram pelo app. */
function InPeriod({
  people,
  outside,
}: {
  people: Indicators["current"]["people"];
  outside: Indicators["sections"]["referredOutside"];
}) {
  const list = outcomes(people);
  const sent = outsideRows(outside);
  return (
    <div>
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
          {sent ? (
            <div className="flex flex-col gap-2 border-t border-slate-200 px-4 py-3 text-sm">
              <p>
                <b className="text-primary">{sent.total.toLocaleString("pt-BR")}</b> dos atendidos encaminhados para
                fora da unidade
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {sent.rows.map((o) => (
                  <li
                    key={o.label}
                    className="rounded-full border border-[#fed7aa] bg-[#fff7ed] px-2.5 py-0.5 text-xs font-extrabold text-[#9a3412]"
                  >
                    {o.label}: {o.count.toLocaleString("pt-BR")}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="flex items-center gap-2.5 border-t border-slate-200 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-900">
            <SmartphoneIcon className="size-4" aria-hidden />
            {people.viaApp.toLocaleString("pt-BR")} entraram pelo app
          </p>
        </>
      )}
    </div>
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
