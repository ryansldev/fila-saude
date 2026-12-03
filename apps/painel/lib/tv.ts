import type { CallInTv } from "@fila-saude/schemas/tv";

/** RN-TV-07: o que já foi visto, o que espera para ser anunciado e o anúncio em destaque. */
export type Announcements = {
  started: boolean;
  seen: string[];
  queue: CallInTv[];
  current: { call: CallInTv; until: number } | null;
};

export const EMPTY_ANNOUNCEMENTS: Announcements = { started: false, seen: [], queue: [], current: null };

const SEEN_LIMIT = 50;

/**
 * Junta as chamadas da última leitura. Na primeira, só guarda o histórico (não anuncia o que já passou).
 * As novas entram na fila da mais antiga para a mais nova; rechamar gera uma chamada nova (outro horário).
 */
export function receiveCalls(
  e: Announcements,
  calls: CallInTv[],
  now = Number.POSITIVE_INFINITY,
  maxDelayMs = Number.POSITIVE_INFINITY,
): Announcements {
  const ids = calls.map((c) => c.id);
  if (!e.started) return { ...e, started: true, seen: ids };
  const fresh = calls.filter((c) => !e.seen.includes(c.id)).sort((a, b) => a.at.localeCompare(b.at));
  if (fresh.length === 0) return e;
  // Depois de uma queda, as chamadas que passaram há muito tempo só vão para o histórico.
  const recent = fresh.filter((c) => now - Date.parse(c.at) <= maxDelayMs);
  return {
    ...e,
    seen: [...fresh.map((c) => c.id), ...e.seen].slice(0, SEEN_LIMIT),
    queue: [...e.queue, ...recent],
  };
}

/** "Últimas chamadas": as já anunciadas (nem na fila de anúncios, nem a do destaque). */
export function lastAnnounced(e: Announcements, calls: CallInTv[]): CallInTv[] {
  const pending = new Set([...e.queue.map((c) => c.id), ...(e.current ? [e.current.call.id] : [])]);
  return calls.filter((c) => !pending.has(c.id));
}

/** Recebida muito tarde (a TV consultando, ou voltando), a senha ainda fica este tempo em destaque. */
const MIN_HIGHLIGHT_MS = 3_000;

/**
 * Cada anúncio fica `highlightMs` em destaque; ao trocar, a TV toca o aviso (RN-TV-04). AD-083: conta da hora da
 * chamada no servidor (`now` também é a do servidor), ou de quando a anterior saiu, se esperou na fila: recebida uns
 * segundos depois, a TV libera quando a estação libera. Atrás da chamada de outra sala, ou recebida muito tarde
 * (fica ao menos 3 s), a TV libera depois da estação.
 */
export function advanceAnnouncements(
  e: Announcements,
  now: number,
  highlightMs: number,
): { state: Announcements; tap: boolean } {
  if (e.current && now < e.current.until) return { state: e, tap: false };
  const [next, ...rest] = e.queue;
  if (!next) return { state: e.current ? { ...e, current: null } : e, tap: false };
  const start = Math.max(Date.parse(next.at), e.current?.until ?? Number.NEGATIVE_INFINITY);
  // Entre 3 s e o destaque inteiro a partir de agora (o relógio da TV pode pular).
  const until = Math.min(Math.max(start + highlightMs, now + MIN_HIGHLIGHT_MS), now + highlightMs);
  return { state: { ...e, queue: rest, current: { call: next, until } }, tap: true };
}

/**
 * Tempo real (AD-082): o canal da TV fechou por falta de autenticação (4401). Esquece o token só se ele ainda é
 * o guardado: um canal antigo, que reconectou com o token revogado, não apaga o novo que a consulta já registrou.
 */
export function forgetsToken(code: number, watched: string, current: string | null): boolean {
  return code === 4401 && watched === current;
}

/**
 * Sem mensagem nesse tempo, o canal da TV morreu calado (o ping vem a cada 25 s). Menor que o padrão (45 s): a TV
 * grava o sinal ao remontar, e com o canal morto e sem perceber, o sinal envelheceria além da folga da queda
 * (`TV_FRESH_MS`) com a TV ligada.
 */
export const TV_SILENCE_MS = 30_000;

/**
 * Consulta e canal ao vivo juntos (a TV consulta enquanto o canal reconecta): a resposta de uma consulta que saiu
 * antes da última tela ao vivo é velha. `start` ao sair a consulta devolve se ela ainda vale; `live` a cada tela.
 */
export function liveFreshness() {
  let generation = 0;
  return {
    live() {
      generation++;
    },
    start() {
      const mine = generation;
      return () => mine === generation;
    },
  };
}
