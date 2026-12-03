import { watchable } from "./views";

/**
 * A tela montada pela rota HTTP (o mesmo status e o mesmo corpo da consulta) e os assuntos que ela disse ser
 * (WS2: unidades e a conta; `null` ou ausente: recebe o aviso de qualquer assunto).
 */
export type View = { status: number; body: unknown; topics?: string[] | null };

export type ConnectionDeps = {
  send: (message: string) => void;
  close: (code: number, reason: string) => void;
  /** Monta a tela com a rota HTTP, com o token (TV e app) quando veio. */
  view: (path: string, token: string | null) => Promise<View>;
  /** Passa a receber os avisos de mudança do município da tela; devolve a função que para. */
  subscribe: (
    path: string,
    refresh: () => Promise<void>,
    wants: (topic: string) => boolean,
    drop: () => void,
  ) => Promise<() => Promise<void>>;
  pingMs: number;
  /** Sem `pong` nesse tempo depois do ping, a conexão morreu calada e fecha. */
  pongTimeoutMs: number;
  watchTimeoutMs: number;
  /** A montagem que quebrou no servidor (não um erro da tela, que vai para o cliente): para o log. */
  onError?: (error: unknown) => void;
  /** Remontagem própria da tela, daqui a quanto tempo pelo que ela mostra (a TV, pelo QR); `null`, só pelos avisos e pelo ping. */
  refreshIn?: (path: string, body: unknown) => number | null;
};

type Watch = { type: "watch"; path: string; token?: string };

function parse(text: string): { type?: unknown; path?: unknown; token?: unknown } | null {
  try {
    const m = JSON.parse(text);
    return m !== null && typeof m === "object" ? m : null;
  } catch {
    return null;
  }
}

/**
 * O que conta como mudança: a tela sem a hora do servidor (`now`, que a estação e a TV usam só para acertar o
 * relógio delas; a diferença entre os relógios não muda de uma tela para a outra).
 */
function fingerprint(v: View): string {
  const body = v.body;
  if (body === null || typeof body !== "object" || Array.isArray(body) || !("now" in body)) {
    return JSON.stringify([v.status, body]);
  }
  const { now: _, ...rest } = body as Record<string, unknown>;
  return JSON.stringify([v.status, rest]);
}

const isWatch = (m: ReturnType<typeof parse>): m is Watch =>
  m?.type === "watch" && typeof m.path === "string" && (m.token === undefined || typeof m.token === "string");

/**
 * Tempo real (`/v1/live`): uma conexão assiste uma tela. A primeira mensagem diz qual (`watch`); o servidor manda a
 * tela e, a cada aviso de mudança do município, de novo se ela mudou. Ping a cada `pingMs`: o `pong` remonta a tela
 * (é o sinal de vida da TV e da estação, como a consulta) e, sem ele em `pongTimeoutMs`, a conexão fecha.
 * Fechamentos: 4400 mensagem errada ou nenhum `watch`; 4404 tela fora da lista; 4401/4403 sem autenticação ou
 * permissão; 4408 sem `pong`. Outro erro da tela vai como mensagem e a conexão segue (a próxima mudança pode corrigir).
 */
export class LiveConnection {
  private watching: { path: string; token: string | null } | null = null;
  private last: string | null = null;
  /** Os assuntos da última montagem (WS2); `null`, qualquer um. */
  private topics: Set<string> | null = null;
  private waitPong: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private ping: ReturnType<typeof setInterval> | null = null;
  private own: ReturnType<typeof setTimeout> | null = null;
  private waitWatch: ReturnType<typeof setTimeout> | null = null;
  private unsubscribe: (() => Promise<void>) | null = null;
  /** Uma remontagem por vez: a resposta de uma montagem antiga nunca chega depois da nova. */
  private queue: Promise<void> = Promise.resolve();
  /** A remontagem que espera a vez (ainda não começou): os pedidos que chegam até ela começar ficam nela. */
  private waiting: Promise<void> | null = null;

  constructor(private readonly deps: ConnectionDeps) {}

  start() {
    this.waitWatch = setTimeout(() => this.end(4400, "no_watch"), this.deps.watchTimeoutMs);
  }

  async message(text: string): Promise<void> {
    if (this.closed) return;
    const m = parse(text);
    if (m?.type === "pong" && this.watching) {
      // Só o pong de um ping pendente remonta: um cliente não força remontagens em laço.
      if (!this.waitPong) return;
      clearTimeout(this.waitPong);
      this.waitPong = null;
      return this.refresh();
    }
    if (!isWatch(m) || this.watching) return this.end(4400, "bad_message");
    if (!watchable(m.path)) return this.end(4404, "not_watchable");
    if (this.waitWatch) clearTimeout(this.waitWatch);
    this.watching = { path: m.path, token: m.token ?? null };
    // Assina antes de montar: uma mudança gravada entre a montagem e a assinatura não se perde.
    try {
      this.unsubscribe = await this.deps.subscribe(
        m.path,
        () => this.refresh(),
        (topic) => this.topics === null || this.topics.has(topic),
        // A escuta do município caiu: sem avisos, o cliente consulta até reconectar.
        () => void this.end(1011, "no_listen"),
      );
    } catch (error) {
      // Sem os avisos a tela só mudaria a cada ping: fecha (código que reconecta), e o cliente consulta enquanto isso.
      this.deps.onError?.(error);
      return this.end(1011, "no_listen");
    }
    if (this.closed) return void (await this.unsubscribe?.());
    await this.refresh();
    if (this.closed) return;
    this.ping = setInterval(() => this.heartbeat(), this.deps.pingMs);
  }

  /** Fechou do lado do cliente (ou da rede). */
  async stop(): Promise<void> {
    this.closed = true;
    this.clearTimers();
    const off = this.unsubscribe;
    this.unsubscribe = null;
    await off?.();
  }

  private heartbeat() {
    if (this.waitPong) return;
    this.deps.send(JSON.stringify({ type: "ping" }));
    this.waitPong = setTimeout(() => void this.end(4408, "no_pong"), this.deps.pongTimeoutMs);
  }

  /** No máximo uma remontagem em curso e uma esperando: uma rajada de avisos vira uma remontagem só. */
  private refresh(): Promise<void> {
    if (this.waiting) return this.waiting;
    const next = this.queue
      .then(() => {
        this.waiting = null;
        return this.mount();
      })
      .catch((error) => this.deps.onError?.(error));
    this.waiting = next;
    this.queue = next;
    return next;
  }

  private async mount() {
    if (this.closed || !this.watching) return;
    const v = await this.deps.view(this.watching.path, this.watching.token);
    if (this.closed) return;
    // A montagem com erro mantém os assuntos de antes: não passa a ser remontada por todo aviso do município.
    if (v.status >= 200 && v.status < 300) this.topics = v.topics ? new Set(v.topics) : null;
    // A primeira já com erro (a estação apagada): nenhum aviso a remonta, só o ping.
    else if (this.topics === null) this.topics = new Set();
    this.schedule(v);
    const key = fingerprint(v);
    if (key !== this.last) {
      this.last = key;
      this.deps.send(
        v.status >= 200 && v.status < 300
          ? JSON.stringify({ type: "view", body: v.body })
          : JSON.stringify({ type: "error", status: v.status, body: v.body }),
      );
    }
    if (v.status === 401 || v.status === 403) {
      const error = (v.body as { error?: unknown } | null)?.error;
      await this.end(4000 + v.status, typeof error === "string" ? error : "forbidden");
    }
  }

  /** A próxima remontagem própria, pelo que a tela mostra agora (a TV, quando o QR vence). */
  private schedule(v: View) {
    if (this.own) clearTimeout(this.own);
    this.own = null;
    if (!this.watching || v.status < 200 || v.status >= 300) return;
    const ms = this.deps.refreshIn?.(this.watching.path, v.body) ?? null;
    if (ms !== null) this.own = setTimeout(() => void this.refresh(), ms);
  }

  private async end(code: number, reason: string) {
    if (this.closed) return;
    this.deps.close(code, reason);
    await this.stop();
  }

  private clearTimers() {
    if (this.ping) clearInterval(this.ping);
    if (this.own) clearTimeout(this.own);
    if (this.waitWatch) clearTimeout(this.waitWatch);
    if (this.waitPong) clearTimeout(this.waitPong);
    this.waitPong = null;
    this.ping = null;
    this.own = null;
    this.waitWatch = null;
  }
}
