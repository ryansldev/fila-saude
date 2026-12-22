import type { Occupation } from "@fila-saude/domain";
import type { Queue, QueueInput } from "@fila-saude/schemas/queues";

/** O caminho de chegada como a tela pergunta: "pelo app" é um só; a requisição é a sub-pergunta. */
export type Arrival = "app" | "desk" | "regulation" | "forward";
export type Release = "opening" | "24h" | "3d";

/** As respostas de "criar a fila" (AD-085), antes de virar o corpo da API. */
export type QueueDraft = {
  name: string;
  description: string;
  channels: Arrival[];
  /** Pelo app, a pessoa manda a foto da requisição. */
  appReferral: boolean;
  release: Partial<Record<Arrival, Release>>;
  prefix: string;
  classifiesRisk: boolean;
  occupations: Occupation[];
  /** O atendimento termina aqui (sem destino). */
  ends: boolean;
  destinations: string[];
  mostCommon: string | null;
  averageTimeMin: number;
};

export const EMPTY_DRAFT: QueueDraft = {
  name: "",
  description: "",
  channels: [],
  appReferral: false,
  release: {},
  prefix: "",
  classifiesRisk: false,
  occupations: [],
  ends: true,
  destinations: [],
  mostCommon: null,
  averageTimeMin: 15,
};

export type Step =
  | "start"
  | "name"
  | "channels"
  | "release"
  | "prefix"
  | "risk"
  | "occupations"
  | "destinations"
  | "time"
  | "summary";

export const STEPS_LABEL: Record<Step, string> = {
  start: "Por onde quer começar?",
  name: "Qual o nome desta fila?",
  channels: "Como as pessoas chegam até aqui?",
  release: "Até quando cada caminho guarda as vagas dele?",
  prefix: "Qual a letra da senha?",
  risk: "Esta fila tem classificação de risco?",
  occupations: "Quem atende nesta fila?",
  destinations: "Para onde a pessoa vai depois?",
  time: "Quanto tempo leva cada pessoa, em média?",
  summary: "Tudo certo?",
};

export const isInternalDraft = (d: Pick<QueueDraft, "channels">) =>
  d.channels.length > 0 && d.channels.every((c) => c === "forward");

/** As perguntas que valem para estas respostas, na ordem (painel-fila.md). */
export function steps(d: QueueDraft, mode: "new" | "edit" | "duplicate"): Step[] {
  const all: Step[] = [];
  if (mode === "new") all.push("start");
  all.push("name", "channels");
  if (d.channels.length > 1) all.push("release");
  if (!isInternalDraft(d)) all.push("prefix");
  all.push("risk");
  if (!d.classifiesRisk) all.push("occupations");
  all.push("destinations", "time", "summary");
  return all;
}

const t = (name: string, p: Partial<QueueDraft>) => ({ name, draft: { ...EMPTY_DRAFT, name, ...p } });

/** Os modelos de "nova fila": cada um vai direto ao resumo. */
export const TEMPLATES: { name: string; draft: QueueDraft; says: string }[] = [
  {
    ...t("Triagem", {
      channels: ["app", "desk"],
      prefix: "T",
      classifiesRisk: true,
      occupations: ["nurse"],
      ends: false,
      averageTimeMin: 5,
    }),
    says: "o enfermeiro classifica o risco e encaminha",
  },
  {
    ...t("Consulta clínica", { channels: ["forward"], occupations: ["physician"], averageTimeMin: 15 }),
    says: "só para quem a triagem encaminha",
  },
  {
    ...t("Curativo", { channels: ["app", "desk"], prefix: "CU", occupations: ["nurse", "nursing_technician"] }),
    says: "pelo app e pelo balcão, com a enfermagem",
  },
  {
    ...t("Vacina", {
      channels: ["app", "desk"],
      prefix: "VA",
      occupations: ["nurse", "nursing_technician"],
      averageTimeMin: 5,
    }),
    says: "rápida, pelo app e pelo balcão",
  },
];

/** O corpo da API: só o que estas respostas mostram (a fila interna sem letra, a que termina sem destino). */
export function queueBody(d: QueueDraft): QueueInput {
  const internal = isInternalDraft(d);
  const destinations = d.ends ? [] : d.destinations;
  const mostCommon =
    destinations.length === 1
      ? (destinations[0] ?? null)
      : d.mostCommon && destinations.includes(d.mostCommon)
        ? d.mostCommon
        : null;
  return {
    name: d.name.trim(),
    description: d.description.trim() || null,
    prefix: internal ? null : d.prefix.trim().toUpperCase() || null,
    channels: d.channels.map((c) => ({
      channel: c === "app" && d.appReferral ? "app_referral" : c,
      releaseBefore: d.channels.length > 1 ? (d.release[c] ?? "opening") : "opening",
    })),
    classifiesRisk: d.classifiesRisk,
    occupations: d.classifiesRisk ? ["nurse"] : d.occupations,
    destinations,
    mostCommon,
    averageTimeMin: d.averageTimeMin,
  };
}

type QueueLike = Omit<Queue, "unitId" | "active" | "description"> & { description: string | null };

export function draftFromQueue(q: QueueLike): QueueDraft {
  return {
    name: q.name,
    description: q.description ?? "",
    channels: q.channels.map((c) => (c.channel === "app_referral" ? "app" : c.channel)),
    appReferral: q.channels.some((c) => c.channel === "app_referral"),
    release: Object.fromEntries(
      q.channels.map((c) => [c.channel === "app_referral" ? "app" : c.channel, c.releaseBefore]),
    ),
    prefix: q.prefix ?? "",
    classifiesRisk: q.classifiesRisk,
    occupations: q.occupations,
    ends: q.destinations.length === 0,
    destinations: q.destinations,
    mostCommon: q.mostCommon,
    averageTimeMin: q.averageTimeMin,
  };
}

/** Duplicar: a mesma fila com outro nome, pedindo só a letra nova. */
export const duplicateDraft = (q: QueueLike): QueueDraft => ({
  ...draftFromQueue(q),
  name: `${q.name} (cópia)`,
  prefix: "",
});

/** As perguntas cuja resposta mudou (a pílula "alterado" e o "salvar N alterações"). */
export function changedFields(before: QueueDraft, after: QueueDraft): Step[] {
  const a = queueBody(before);
  const b = queueBody(after);
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  const by: [Step, boolean][] = [
    ["name", !same([a.name, a.description], [b.name, b.description])],
    [
      "channels",
      !same(
        a.channels.map((c) => c.channel),
        b.channels.map((c) => c.channel),
      ),
    ],
    [
      "release",
      !same(a.channels, b.channels) &&
        same(
          a.channels.map((c) => c.channel),
          b.channels.map((c) => c.channel),
        ),
    ],
    ["prefix", a.prefix !== b.prefix],
    ["risk", a.classifiesRisk !== b.classifiesRisk],
    ["occupations", !same(a.occupations, b.occupations)],
    ["destinations", !same([a.destinations, a.mostCommon], [b.destinations, b.mostCommon])],
    ["time", a.averageTimeMin !== b.averageTimeMin],
  ];
  return by.filter(([, changed]) => changed).map(([s]) => s);
}

type Listed = Pick<Queue, "id" | "name" | "channels" | "destinations" | "mostCommon">;

/** A lista em dois grupos: por onde a pessoa entra e as internas, que só recebem de outra fila. */
export function queueGroups<Q extends Listed>(queues: Q[]): { entry: Q[]; internal: Q[] } {
  const internal = (q: Q) => q.channels.length > 0 && q.channels.every((c) => c.channel === "forward");
  return { entry: queues.filter((q) => !internal(q)), internal: queues.filter(internal) };
}

/** O caminho de uma fila nos dois sentidos: quem encaminha para ela e para onde ela manda (a mais comum primeiro). */
export function queuePath<Q extends Listed>(q: Q, all: Q[]) {
  const from = all.filter((o) => o.destinations.includes(q.id)).map((o) => o.name);
  const to = q.destinations
    .map((id) => ({ id, name: all.find((o) => o.id === id)?.name ?? "?", mostCommon: id === q.mostCommon }))
    .sort((a, b) => Number(b.mostCommon) - Number(a.mostCommon));
  /** Espera encaminhamento, mas nenhuma fila manda para cá: ninguém chega por esse caminho. */
  const unreachable = from.length === 0 && q.channels.some((c) => c.channel === "forward");
  return { from, to, unreachable };
}
