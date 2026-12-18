"use client";

import { AGE_BANDS, localDate } from "@fila-saude/domain";
import type { Indicators, NetworkIndicators } from "@fila-saude/schemas/unit";
import { SmartphoneIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { FormField, Notice, Text } from "@/components/form";
import { Button } from "@/components/ui/button";
import { LineTabs } from "@/components/ui/line-tabs";
import { PeriodPicker } from "@/components/ui/period-picker";
import { UnitPicker } from "@/components/ui/unit-picker";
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
  liveUnits,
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
  servicesReading,
  summaryHeadline,
  systemRows,
  teamReading,
  versus,
  WEEKDAY_SHORT,
  whoReading,
} from "@/lib/indicators";
import { useMe } from "@/lib/session";
import { useQuery } from "@/lib/use-query";
import { cn } from "@/lib/utils";

// Direção "sóbria" (Linear, Stripe, Vercel): a variação é só texto colorido, sem pílula.
const TONES: Record<Change["tone"], string> = {
  good: "text-emerald-700",
  bad: "text-red-700",
  neutral: "text-neutral-500",
};

function Box({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-lg border border-neutral-200 bg-white p-5", className)}>{children}</section>;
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
  // No seletor, as unidades sem ninguém no período ficam apagadas ("sem dados").
  const idleUnits = new Set(
    netQ.detail
      ? networkCards(netQ.detail)
          .cards.filter((c) => c.idle)
          .map((c) => c.id)
      : [],
  );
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
    // Trocar a unidade ou o período não volta ao topo: a pessoa continua onde estava.
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const choices = [
    ...PRESETS.map((p) => ({ id: p.id as Choice, label: p.label })),
    { id: CUSTOM as Choice, label: "Personalizado" },
  ];

  return (
    <div className="flex flex-col gap-5 font-[family-name:var(--font-geist)] text-[14px] text-neutral-900 [&_b]:font-semibold">
      <Header
        // Com o seletor no cabeçalho, ele já diz o que a tela mostra.
        description={canNetwork || units.length > 1 ? undefined : unit ? `Mostrando: ${unit.name}.` : undefined}
        actions={
          period && selected && today ? (
            <div className="flex flex-wrap items-center gap-2">
              {canNetwork || units.length > 1 ? (
                <UnitPicker
                  first={
                    canNetwork ? { id: NETWORK, label: "Toda a rede", hint: `${units.length} unidades` } : undefined
                  }
                  options={units.map((u) => ({
                    id: u.id,
                    label: u.name,
                    muted: idleUnits.has(u.id) ? "sem dados" : undefined,
                  }))}
                  current={onNetwork ? NETWORK : (current ?? "")}
                  pick={(id) => {
                    if (id === NETWORK) return go({ escopo: NETWORK });
                    choose(id);
                    go({ escopo: null });
                  }}
                />
              ) : null}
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
            </div>
          ) : null
        }
      />
      {unit || onNetwork ? (
        <Body
          q={q}
          name={onNetwork ? "A rede" : (unit?.name ?? "")}
          network={
            canNetwork && netQ.detail ? (
              <>
                <LiveNetwork net={netQ.detail} />
                <Network net={netQ.detail} chosen={onNetwork ? NETWORK : current} />
              </>
            ) : null
          }
        />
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

/** O título da tela, mais leve que o `PageHeader` das outras (a direção sóbria dos Indicadores). */
function Header({ description, actions }: { description?: string; actions: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em]">Indicadores</h1>
        {description ? <p className="text-neutral-500">{description}</p> : null}
      </div>
      {actions}
    </header>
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
      {compared ? <p className="text-sm text-neutral-500">Comparado com {compared}</p> : null}
      <Button type="submit">Aplicar</Button>
    </form>
  );
}

const PILL: Record<NetworkCard["waitTone"], string> = {
  good: "text-emerald-700",
  warn: "text-amber-700",
  bad: "text-red-700",
  neutral: "text-neutral-900",
};

const TH = "px-5 py-2.5 text-left text-xs font-medium text-neutral-500";
const TD = "border-t border-neutral-100 px-5 py-3 tabular-nums";

/** O cabeçalho de um painel com tabela: título, a frase e uma nota à direita. */
function PanelHead({ title, phrase, note }: { title: string; phrase?: string | null; note: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-200 px-5 py-4">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        {phrase ? <p className="mt-0.5 text-[13px] text-neutral-500">{phrase}</p> : null}
      </div>
      <span className="flex items-center gap-1.5 text-xs text-neutral-500">{note}</span>
    </div>
  );
}

/**
 * IND-04: a comparação da rede numa tabela (só a gestão da SMS), da que mais atende, com uma barra fina dos atendidos.
 * Só leitura: a unidade se escolhe no cabeçalho. As sem ninguém no período ficam numa linha só, embaixo.
 */
function Network({ net, chosen }: { net: NetworkIndicators; chosen: string | null }) {
  const { cards } = networkCards(net);
  const idle = cards.filter((c) => c.idle);
  return (
    <Box className="overflow-hidden p-0">
      <PanelHead title="Comparação na rede" phrase={networkReading(net)} note="só a gestão da SMS vê" />
      <table className="w-full">
        <thead>
          <tr>
            <th className={TH}>Unidade</th>
            <th className={TH}>Atendidos</th>
            <th className={`${TH} text-right`}>Espera</th>
            <th className={`${TH} text-right`}>Faltas</th>
          </tr>
        </thead>
        <tbody>
          {cards
            .filter((c) => !c.idle)
            .map((c) => (
              <tr
                key={c.id}
                aria-current={c.id === chosen || undefined}
                className={c.id === chosen ? "bg-[#f7faff]" : ""}
              >
                <td className={`${TD} font-medium`}>{c.name}</td>
                <td className={TD}>
                  <span className="flex items-center gap-3">
                    <span className="block h-1.5 w-40 flex-none rounded-full bg-neutral-100" aria-hidden>
                      <i
                        className={`block h-full rounded-full ${c.id === NETWORK ? "bg-neutral-900" : "bg-primary"}`}
                        style={{ width: `${c.bar * 100}%` }}
                      />
                    </span>
                    {c.attended.toLocaleString("pt-BR")}
                  </span>
                </td>
                <td className={`${TD} text-right ${PILL[c.waitTone]}`}>
                  {c.wait === null ? "sem medida" : `${c.wait} min`}
                </td>
                <td className={`${TD} text-right ${PILL[c.noShowsTone]}`}>
                  {c.noShows === null ? "sem medida" : `${c.noShows}%`}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      {idle.length > 0 ? (
        <p className="border-t border-neutral-100 px-5 py-3 text-[13px] text-neutral-500">
          Sem ninguém no período: {idle.map((c) => c.name).join(", ")}.
        </p>
      ) : null}
    </Box>
  );
}

const LIVE_TONE = { good: "text-emerald-700", warn: "text-amber-700", neutral: "text-neutral-500" };
const LIVE_NOTE = (
  <>
    <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
    atualiza a cada minuto, sem nomes de pacientes
  </>
);

/** O agora de cada unidade, sem nomes de pacientes (só a gestão da SMS; só com hoje no período). */
function LiveNetwork({ net }: { net: NetworkIndicators }) {
  const live = liveUnits(net);
  if (!live) return null;
  return (
    <Box className="overflow-hidden p-0">
      <PanelHead title="Agora" note={LIVE_NOTE} />
      {live.active.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-neutral-500">Nenhuma unidade atendendo agora.</p>
      ) : (
        <table className="w-full">
          <thead>
            <tr>
              <th className={TH}>Unidade</th>
              <th className={`${TH} text-right`}>Esperando</th>
              <th className={`${TH} text-right`}>Salas chamando</th>
              <th className={`${TH} text-right`}>Espera hoje</th>
            </tr>
          </thead>
          <tbody>
            {live.active.map((u) => (
              <tr key={u.id}>
                <td className={`${TD} font-medium`}>
                  {u.name}{" "}
                  <span className={`ml-1.5 text-xs font-normal ${LIVE_TONE[u.state.tone]}`}>{u.state.text}</span>
                </td>
                <td className={`${TD} text-right`}>{u.waiting}</td>
                <td className={`${TD} text-right ${u.state.tone === "warn" ? LIVE_TONE.warn : ""}`}>
                  {u.roomsCalling} de {u.roomsOpen}
                </td>
                <td className={`${TD} text-right`}>{u.averageMin === null ? "sem medida" : `${u.averageMin} min`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {live.idle.length > 0 && live.active.length > 0 ? (
        <p className="border-t border-neutral-100 px-5 py-3 text-[13px] text-neutral-500">
          Sem atendimento agora: {live.idle.join(", ")}.
        </p>
      ) : null}
    </Box>
  );
}

function Body({
  q,
  name,
  network,
}: {
  q: { detail: Indicators | null; error: string | null; reload: () => void };
  name: string;
  network: ReactNode;
}) {
  // Trocando de unidade ou de período, os números anteriores ficam (esmaecidos) até os novos chegarem: a página não
  // encolhe nem pula. Os novos entram com um fade curto. (Ajuste de estado no render, o padrão do React para isso.)
  const [last, setLast] = useState<{ m: Indicators; name: string } | null>(null);
  const [tab, setTab] = useState<Tab>("todos");
  if (q.detail && q.detail !== last?.m) setLast({ m: q.detail, name });
  // A rede continua com erro ou carregando: é por ela que a gestão troca de unidade.
  if (q.error)
    return (
      <>
        <Box className="flex flex-col items-start gap-3">
          <Notice text="Não foi possível carregar os indicadores." />
          <Button onClick={q.reload}>Tentar de novo</Button>
        </Box>
        {network}
      </>
    );
  const shown = last;
  if (!shown)
    return (
      <>
        <Skeleton />
        {network}
      </>
    );
  const { m } = shown;
  const stale = q.detail === null;
  const look = `motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 transition-opacity ${stale ? "opacity-50" : ""}`;
  const key = `${shown.name}|${m.from}|${m.to}`;
  return (
    <>
      <div key={`s${key}`} className={look} aria-busy={stale}>
        <Summary m={m} name={shown.name} />
      </div>
      {network ?? (m.now ? <Now now={m.now} /> : null)}
      <div key={`c${key}`} className={`flex flex-col gap-4 ${look}`} aria-busy={stale}>
        <LineTabs label="O que ver nos indicadores" options={TABS} current={tab} change={setTab} />
        <div
          key={tab}
          className="flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
        >
          {tab === "todos" || tab === "procura" ? (
            <Group id="procura" titled={tab === "todos"}>
              <Demand m={m} />
              <div className="grid gap-4 lg:grid-cols-2">
                <Services s={m.sections.services} />
                <Advance a={m.sections.advance} />
              </div>
            </Group>
          ) : null}
          {tab === "todos" || tab === "pessoas" ? (
            <Group id="pessoas" titled={tab === "todos"}>
              <div className="grid items-start gap-4 lg:grid-cols-2">
                <section
                  className="overflow-hidden rounded-lg border border-neutral-200 bg-white pt-4"
                  aria-label="O que aconteceu com quem entrou"
                >
                  <InPeriod people={m.current.people} outside={m.sections.referredOutside} />
                </section>
                <Who w={m.sections.who} />
              </div>
            </Group>
          ) : null}
          {/* O cartão já se chama "Equipe e salas": o grupo não repete o título. */}
          {tab === "todos" || tab === "equipe" ? (
            <Group id="equipe" titled={false}>
              <Team t={m.operations.team} />
            </Group>
          ) : null}
          {tab === "todos" || tab === "sistema" ? (
            <Group id="sistema" titled={tab === "todos"}>
              <div className="grid gap-4 lg:grid-cols-2">
                <SystemHealth s={m.operations.system} />
                <Slots o={m.operations} />
              </div>
            </Group>
          ) : null}
          {tab === "todos" ? (
            <section className="rounded-lg border border-dashed border-neutral-300 px-5 py-4">
              <h2 className="text-[15px] font-semibold text-neutral-700">Em breve</h2>
              <p className="mt-1 text-[13px] text-neutral-500">
                Tempo de atendimento na sala (falta guardar a hora do "Finalizar"), por que as pessoas desistem e
                satisfação (NPS), as duas com uma pergunta no app.
              </p>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** As abas dos indicadores: "Todos" mostra tudo; cada outra, só o seu grupo. */
const GROUPS = [
  { id: "procura", label: "Procura" },
  { id: "pessoas", label: "Quem atendemos" },
  { id: "equipe", label: "Equipe e salas" },
  { id: "sistema", label: "O sistema e as vagas" },
] as const;
type Tab = "todos" | (typeof GROUPS)[number]["id"];
const TABS: { id: Tab; label: string }[] = [{ id: "todos", label: "Todos" }, ...GROUPS];

/** Um grupo da aba; o título só em "Todos" (numa aba, o nome dela já diz). */
function Group({ id, titled, children }: { id: Tab; titled: boolean; children: ReactNode }) {
  const title = GROUPS.find((g) => g.id === id)?.label;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      {titled ? <h2 className="pt-3 text-[17px] font-semibold tracking-[-0.01em]">{title}</h2> : null}
      {children}
    </section>
  );
}

const KPIS: { card: CardId; label: string; unit: string; kind: ChangeKind; shape: Shape }[] = [
  { card: "attended", label: "Atendidos", unit: "", kind: "count", shape: "bars" },
  { card: "wait", label: "Espera média por pessoa", unit: " min", kind: "wait", shape: "line" },
  { card: "noShows", label: "Faltas", unit: "%", kind: "rate", shape: "bars" },
  { card: "viaApp", label: "Entraram pelo app", unit: "%", kind: "share", shape: "line" },
];

/** O resumo do topo: a conclusão numa frase e os 4 números com a variação e a tendência, num painel só. */
function Summary({ m, name }: { m: Indicators; name: string }) {
  return (
    <section aria-labelledby="resumo" className="flex flex-col gap-3">
      <h2 id="resumo" className="max-w-[860px] text-[15px] font-normal text-neutral-600">
        {summaryHeadline(name, m)}
      </h2>
      <section
        aria-label="Números do período"
        className="grid overflow-hidden rounded-lg border border-neutral-200 bg-white sm:grid-cols-2 xl:grid-cols-4"
      >
        {KPIS.map((c) => {
          const value = cardValue(m.current, c.card);
          const delta = change(value, cardValue(m.previous, c.card), c.kind);
          return (
            <div
              key={c.card}
              className="flex flex-col gap-1 border-neutral-200 px-5 pt-4 pb-3 max-xl:border-b xl:not-last:border-r sm:max-xl:odd:border-r"
            >
              <p className="text-[13px] font-medium text-neutral-500">{c.label}</p>
              {value === null ? (
                <span className="py-1.5 text-base text-neutral-500">sem medida</span>
              ) : (
                <span className="text-[30px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">
                  {value.toLocaleString("pt-BR")}
                  <span className="ml-0.5 text-base font-medium text-neutral-500">{c.unit.trim()}</span>
                </span>
              )}
              {delta ? (
                <span className="text-xs">
                  <span className={`font-medium ${TONES[delta.tone]}`}>{delta.text}</span>{" "}
                  <span className="text-neutral-500">{versus(m)}</span>
                </span>
              ) : null}
              <Trend
                points={m.series.map((b) => ({ label: bucketLabel(b.key, m.bucket), value: cardValue(b, c.card) }))}
                unit={c.unit}
                label={c.label}
                shape={c.shape}
                small
              />
            </div>
          );
        })}
      </section>
    </section>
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
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        {note ? <span className="text-xs text-neutral-500">{note}</span> : null}
      </div>
      {phrase ? <p className="mt-0.5 text-[13px] text-neutral-500">{phrase}</p> : null}
      <div className="mt-4">{children}</div>
    </Box>
  );
}

const HEAT = [
  "bg-neutral-50 text-neutral-400",
  "bg-[#e3eefa] text-neutral-700",
  "bg-[#a9cbee] text-neutral-900",
  "bg-[#4a90d9] text-white",
  "bg-[#1a5fa8] text-white",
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
          <p className="text-sm text-neutral-500">Ninguém chegou à unidade no dia.</p>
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
        <p className="text-sm text-neutral-500">Ninguém chegou à unidade no período.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-separate border-spacing-1 text-xs text-neutral-500">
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
                    <th scope="row" className="w-11 text-left font-medium">
                      {WEEKDAY_SHORT[r.weekday]}
                    </th>
                    {r.cells.map((c) => (
                      <td
                        key={c.hour}
                        className={`h-[30px] rounded text-center font-medium tabular-nums ${HEAT[c.level]}`}
                      >
                        {c.perDay === 0 ? "" : c.perDay.toLocaleString("pt-BR")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-neutral-500" aria-hidden>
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
    <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100" aria-hidden>
      <i
        className={`block h-full rounded-full ${tone}`}
        style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }}
      />
    </div>
  );
}

/** IND-08: procura por serviço: pessoas e espera média de cada fila de entrada. */
function Services({ s }: { s: Indicators["sections"]["services"] }) {
  const max = Math.max(1, ...s.map((x) => x.entered));
  return (
    <Section title="Procura por serviço" phrase={servicesReading(s)}>
      {s.length === 0 ? (
        <p className="text-sm text-neutral-500">Ninguém entrou numa fila no período.</p>
      ) : (
        <ul className="flex flex-col">
          {s.map((x) => (
            <li
              key={x.queueId}
              className="grid grid-cols-[150px_minmax(0,1fr)_auto] items-center gap-2.5 py-1.5 text-sm"
            >
              <span>{x.name}</span>
              <Bar share={x.entered / max} />
              <span className="text-right tabular-nums">
                <b>{x.entered.toLocaleString("pt-BR")}</b>{" "}
                <span className="ml-1 text-xs text-neutral-500">
                  {x.waitMin === null ? "espera sem medida" : `espera ${x.waitMin} min`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-neutral-500">Pessoas e espera média de cada serviço.</p>
    </Section>
  );
}

/** IND-09: quem atendemos: classificação de risco, prioridade, urgência, retorno e idade. */
function Who({ w }: { w: Indicators["sections"]["who"] }) {
  const total = Object.values(w.risk).reduce((a, b) => a + b, 0);
  const urgent = w.risk.urgent + w.risk.very_urgent + w.risk.emergency;
  const risk = [
    { label: "rotina", n: w.risk.routine, tone: "bg-[#a9cbee]" },
    { label: "atenção", n: w.risk.attention, tone: "bg-amber-300" },
    { label: "urgente", n: urgent, tone: "bg-orange-600" },
  ].filter((r) => r.n > 0);
  const aged = Object.values(w.ages).reduce((a, b) => a + b, 0);
  const maxAge = Math.max(1, ...Object.values(w.ages));
  const pct = (n: number, of: number) => `${of === 0 ? 0 : Math.round((n / of) * 100)}%`;
  if (total === 0)
    return (
      <Section title="Risco, prioridade e idade">
        <p className="text-sm text-neutral-500">Ninguém entrou numa fila no período.</p>
      </Section>
    );
  return (
    <Section title="Risco, prioridade e idade" phrase={whoReading(w)}>
      <p className="mb-1.5 text-[13px] font-medium text-neutral-500">Classificação de risco</p>
      {/* A barra só com a cor; os nomes e as % na legenda (uma fatia estreita cortava o texto). */}
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {risk.map((r) => (
          <span key={r.label} className={r.tone} style={{ width: `${(r.n / total) * 100}%` }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-neutral-600">
        {risk.map((r) => (
          <span key={r.label} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${r.tone}`} aria-hidden />
            {r.label} <b className="tabular-nums">{pct(r.n, total)}</b>
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
        <span className="text-neutral-600">
          <b>{w.legalPriority.toLocaleString("pt-BR")}</b> com prioridade legal
        </span>
        <span className="text-neutral-600">
          <b>{w.urgencyConfirmed.toLocaleString("pt-BR")}</b> com urgência confirmada
        </span>
        <span className="text-neutral-600">
          <b>{w.returning.toLocaleString("pt-BR")}</b> voltaram no período
        </span>
      </div>
      {aged > 0 ? (
        <>
          <p className="mt-3.5 mb-1.5 text-[13px] font-medium text-neutral-500">Idade</p>
          <div className="flex h-24 items-end gap-2.5">
            {AGE_BANDS.map((b) => (
              <div key={b} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs font-semibold">{pct(w.ages[b], aged)}</span>
                <i
                  className={`block w-full max-w-12 rounded-t ${b === "60+" ? "bg-primary" : "bg-primary/30"}`}
                  style={{ height: `${(w.ages[b] / maxAge) * 56}px` }}
                />
                <span className="text-xs text-neutral-500">{b}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </Section>
  );
}

/** IND-11: equipe e salas: chegadas e salas chamando por hora (dois gráficos, cada um na sua escala) e as pausas. */
function Team({ t }: { t: Indicators["operations"]["team"] }) {
  const points = (values: number[]) => t.hours.map((h, i) => ({ label: `${h}h`, value: values[i] ?? 0 }));
  return (
    <Section title="Equipe e salas" phrase={teamReading(t)}>
      {t.hours.length === 0 ? (
        <p className="text-sm text-neutral-500">Nenhuma chegada nem chamada no período.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-[13px] font-medium text-neutral-500">Chegadas por hora, média por dia</p>
            <Trend points={points(t.arrivals)} unit="" label="Chegadas por hora" shape="bars" />
          </div>
          <div>
            <p className="text-[13px] font-medium text-neutral-500">Salas chamando por hora, média por dia</p>
            <Trend points={points(t.rooms)} unit="" label="Salas chamando por hora" shape="bars" />
          </div>
        </div>
      )}
      <p className="mt-3 text-[13px]">
        <span className="text-neutral-600">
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
          <li key={r.label} className="flex items-center gap-2.5 border-t border-neutral-200 py-2.5 text-sm">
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
        <div className="mb-3 flex h-[22px] gap-0.5 overflow-hidden rounded text-xs font-medium">
          <span
            className="flex items-center bg-primary px-2 whitespace-nowrap text-white"
            style={{ width: `${100 - idle}%` }}
          >
            ocupadas {100 - idle}%
          </span>
          {idle > 0 ? (
            <span
              className="flex items-center bg-neutral-100 px-2 whitespace-nowrap text-neutral-700"
              style={{ width: `${idle}%` }}
            >
              ociosas {idle}%
            </span>
          ) : null}
        </div>
      ) : null}
      <p className="mb-1.5 text-[13px] font-medium text-neutral-500">Lista de espera da agenda: dias até a vaga</p>
      {o.agenda.queues.length === 0 ? (
        <p className="text-sm text-neutral-500">Ninguém saiu da lista de espera para uma vaga no período.</p>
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
        <span className="text-neutral-600">
          <b>{o.agenda.refusals.toLocaleString("pt-BR")}</b> recusas de vaga
        </span>
        <span className="text-neutral-600">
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
        <p className="text-sm text-neutral-500">Ninguém entrou numa fila no período.</p>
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
type Point = { label: string; value: number | null };

const W = 600;
const H = 140;

/**
 * IND-03: a tendência do número no período (uma série, sem legenda): linha com área ou barras, com a linha de base e
 * uma guia tracejada no meio. A faixa sem medida fica vazia. Passar o mouse mostra a faixa e o número; a tabela
 * escondida serve ao leitor de tela.
 */
function Trend({
  points,
  unit,
  label,
  shape,
  small = false,
}: {
  points: Point[];
  unit: string;
  label: string;
  shape: Shape;
  small?: boolean;
}) {
  const height = small ? "h-[40px]" : "h-[120px]";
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
        className={`block ${height} w-full`}
        aria-hidden="true"
        focusable="false"
      >
        <line x1="0" y1={H - 1} x2={W} y2={H - 1} stroke="#ededed" strokeWidth="2" />
        {small ? null : <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="#ededed" strokeDasharray="4 6" />}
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
                  className={hover === i ? "fill-primary" : "fill-primary/30"}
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
      <div className={`absolute inset-x-0 top-0 flex ${height}`} onMouseLeave={() => setHover(null)} aria-hidden>
        {points.map((p, i) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: idem, a dica de cada faixa só para o mouse.
          <div key={p.label} className="h-full flex-1" onMouseEnter={() => setHover(i)} />
        ))}
      </div>
      {shown ? (
        <span className="pointer-events-none absolute -top-6 left-0 rounded-md bg-neutral-900 px-2 py-0.5 text-xs font-medium text-white">
          {text(shown)}
        </span>
      ) : null}
      <div className="flex justify-between text-[11px] text-neutral-400 tabular-nums" aria-hidden>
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
  attended: "#1a73c8",
  inQueue: "#a9cbee",
  noShows: "#c2410c",
  cancelled: "#a3a3a3",
  reassigned: "#d4d4d4",
  otherExits: "#525252",
};

/** IND-06: o que acontece agora na unidade (a tela busca de novo a cada minuto). */
function Now({ now }: { now: NonNullable<Indicators["now"]> }) {
  const cells = [
    {
      label: "Esperando agora",
      value: `${now.waiting}`,
      note: now.oldestMin !== null ? `a mais antiga há ${now.oldestMin} min` : null,
    },
    { label: "Salas chamando", value: `${now.roomsCalling} de ${now.roomsOpen}`, note: null },
    { label: "Chamados hoje", value: `${now.calledToday}`, note: null },
    {
      label: "Espera agora, na média",
      value: now.averageMin === null ? "sem medida" : `${now.averageMin} min`,
      note: null,
    },
  ];
  return (
    <Box className="overflow-hidden p-0">
      <PanelHead
        title="Agora"
        note={
          <>
            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
            atualiza a cada minuto, só com o dia de hoje no período
          </>
        }
      />
      <dl className="grid sm:grid-cols-2 xl:grid-cols-4">
        {cells.map((c) => (
          <div key={c.label} className="flex flex-col gap-0.5 border-neutral-100 px-5 py-4 xl:not-last:border-r">
            <dt className="text-[13px] text-neutral-500">{c.label}</dt>
            <dd className="text-[22px] font-semibold tracking-[-0.02em] tabular-nums">{c.value}</dd>
            {c.note ? <dd className="text-xs text-neutral-500">{c.note}</dd> : null}
          </div>
        ))}
      </dl>
    </Box>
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
        <p className="px-5 pb-4 text-sm text-neutral-500">Ninguém entrou numa fila no período.</p>
      ) : (
        <>
          <p className="px-5 pb-1.5 text-[13px] text-neutral-500">
            O que aconteceu com as <b className="text-neutral-900">{people.entered.toLocaleString("pt-BR")}</b> pessoas
            que entraram
          </p>
          <div className="mx-5 my-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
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
              <li key={o.key} className="flex items-center gap-2.5 border-t border-neutral-100 px-5 py-2.5 text-sm">
                <span className="size-2 flex-none rounded-full" style={{ background: OUTCOME_COLORS[o.key] }} />
                <span className="flex-1">{o.label}</span>
                <span className="tabular-nums">{o.count.toLocaleString("pt-BR")}</span>
                <span className="w-14 text-right text-neutral-500 tabular-nums">{o.pct}</span>
              </li>
            ))}
          </ul>
          {sent ? (
            <div className="flex flex-col gap-2 border-t border-neutral-100 px-5 py-3 text-sm">
              <p>
                <b>{sent.total.toLocaleString("pt-BR")}</b> dos atendidos encaminhados para fora da unidade
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {sent.rows.map((o) => (
                  <li
                    key={o.label}
                    className="rounded border border-neutral-200 px-1.5 py-0.5 text-xs text-neutral-600"
                  >
                    {o.label}: {o.count.toLocaleString("pt-BR")}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="flex items-center gap-2.5 border-t border-neutral-100 px-5 py-3 text-[13px] text-neutral-600">
            <SmartphoneIcon className="size-4" aria-hidden />
            {people.viaApp.toLocaleString("pt-BR")} entraram pelo app
          </p>
        </>
      )}
    </div>
  );
}

/** O esqueleto do resumo, sem nada girando. */
function Skeleton() {
  return (
    <div
      className="flex flex-col gap-5 rounded-lg border border-neutral-200 bg-white p-5"
      role="status"
      aria-busy="true"
      aria-label="Carregando os indicadores"
    >
      <div className="h-7 w-2/3 rounded bg-neutral-100" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="h-[130px] rounded bg-neutral-50" />
        ))}
      </div>
    </div>
  );
}
