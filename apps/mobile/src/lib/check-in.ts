import { firstName, properName } from "@fila-saude/domain";
import type { CheckIn, MyEntry } from "@fila-saude/schemas/queue";
import { isToday } from "./dates";
import { entrySituation, type Situation } from "./texts";
import { rowFor } from "./today";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ReadQr = { municipality: string; unitId: string; tokens: string[] };

/**
 * Lê o link do QR de entrada (`filasaude://check-in?m=<slug>&u=<unidade>&t=<tok1>,<tok2>`). Parse à mão:
 * o `URL` do React Native não garante `searchParams` para esquema próprio.
 */
export function readQr(content: string): ReadQr | null {
  const m = /^filasaude:\/\/check-in\?(.+)$/.exec(content.trim());
  if (!m?.[1]) return null;
  const params = new Map<string, string>();
  for (const pair of m[1].split("&")) {
    const [k, v = ""] = pair.split("=");
    if (!k) continue;
    try {
      params.set(k, decodeURIComponent(v));
    } catch {
      return null; // codificação quebrada: outro QR qualquer, não o da unidade
    }
  }
  return fromParameters({ m: params.get("m"), u: params.get("u"), t: params.get("t") });
}

/** Os mesmos dados quando o link abriu o app direto (parâmetros da rota). */
export function fromParameters(p: {
  m?: string | undefined;
  u?: string | undefined;
  t?: string | undefined;
}): ReadQr | null {
  const tokens = (p.t ?? "").split(",").filter(Boolean);
  if (!p.m || !p.u || !UUID.test(p.u) || tokens.length === 0) return null;
  return { municipality: p.m, unitId: p.u, tokens };
}

export type CheckInView =
  | { kind: "arrived"; title: string; lines: string[]; entryIds: string[] }
  | { kind: "reception"; bring: string[]; others: boolean }
  | { kind: "other_unit"; lines: string[]; entry: MyEntry }
  | { kind: "none" };

const FINAL: Situation["kind"][] = ["cancelled", "left", "referred", "referred_outside", "reassigned", "completed"];

/**
 * RN-PRES-01 / RN-FILA-05 (design de 2026-11-26): o que a tela mostra depois de ler o QR. Quem tem pendência
 * passa na recepção com o documento de quem vai ser atendido; sem senha aqui, a senha de hoje em outra unidade
 * diz qual é a certa.
 */
export function checkInView(p: {
  results: CheckIn;
  mine: MyEntry[];
  qrUnitId: string;
  qrUnitName: string | null;
  /** Nome de quem está com o celular (a conta). */
  account: string | null;
  now: number;
}): CheckInView {
  if (p.results.length === 0) {
    const elsewhere = p.mine.find(
      (e) =>
        e.unitId !== p.qrUnitId &&
        e.session !== null &&
        isToday(e.session.start, p.now, e.timeZone) &&
        !FINAL.includes(entrySituation(e, p.now).kind),
    );
    if (!elsewhere) return { kind: "none" };
    return {
      kind: "other_unit",
      lines: [
        p.qrUnitName ? `este QR é da ${p.qrUnitName}.` : "este QR é de outra unidade.",
        `o seu atendimento é na ${elsewhere.unit}.`,
      ],
      entry: elsewhere,
    };
  }
  const pending = p.results.filter((r) => r.result === "pending_check");
  if (pending.length > 0) {
    const tickets = pending.map((r) => r.ticket);
    return {
      kind: "reception",
      bring: [
        ...[...new Set(pending.map((r) => properName(r.person)))].map((n) => `um documento com foto de ${n}`),
        tickets.length === 1
          ? `a senha ${tickets[0]}`
          : `as senhas ${tickets.slice(0, -1).join(", ")} e ${tickets.at(-1)}`,
        // RN-PRE-02: o ID de quem tem o pré-cadastro para conferir.
        ...[
          ...new Set(pending.flatMap((r) => (r.pendingChecks.includes("pre_registration") && r.code ? [r.code] : []))),
        ].map((code) => `o ID de atendimento ${code}`),
      ],
      others: pending.length < p.results.length,
    };
  }
  const entryIds = p.results.map((r) => r.entryId);
  if (p.results.some((r) => r.result === "called"))
    return { kind: "arrived", title: "já é a sua vez!", lines: ["vá para a sala que aparece na TV."], entryIds };
  const others = [
    ...new Set(
      p.results
        .filter((r) => p.mine.find((e) => e.entryId === r.entryId)?.forMe === false)
        .map((r) => properName(r.person)),
    ),
  ];
  const forWhom =
    others.length === 0
      ? []
      : others.length === 1
        ? [`o atendimento é para ${others[0]}.`]
        : [`os atendimentos são para ${others.slice(0, -1).join(", ")} e ${others.at(-1)}.`];
  return {
    kind: "arrived",
    title: p.account ? `você chegou, ${firstName(p.account)}!` : "você chegou!",
    lines: [...forWhom, "agora é com a TV."],
    entryIds,
  };
}

/** A pílula do bilhete verde depois do QR: a posição e o tempo, como na linha de "também hoje". */
export function arrivedPill(en: MyEntry, now: number): string {
  const sit = entrySituation(en, now);
  const sentence = rowFor(sit).sentence;
  return sit.kind === "position" ? `${sit.position}º na fila, ${sentence}` : sentence;
}
