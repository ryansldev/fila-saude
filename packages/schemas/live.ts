/**
 * Tempo real (`/v1/live`): o cliente do canal, igual no painel, na TV e no app. Sem React nem WebSocket de
 * verdade aqui: quem usa passa a fábrica do socket (o `WebSocket` do navegador ou do React Native).
 *
 * Protocolo: o cliente manda `{ type: "watch", path, token? }` ao abrir e `{ type: "pong" }` a cada ping; o
 * servidor manda `{ type: "view", body }`, `{ type: "error", status, body }` e `{ type: "ping" }` (a cada 25 s, como o
 * Socket.IO; sem `pong` em 20 s, o servidor fecha).
 * Fechamentos definitivos (não reconecta): 4400 mensagem errada, 4401 sem autenticação, 4403 sem permissão,
 * 4404 tela fora da lista.
 */

/** O mínimo do WebSocket que o cliente usa (o do navegador e o do React Native servem). */
export type LiveSocket = {
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: ((e: { code: number }) => void) | null;
  onerror: (() => void) | null;
};

export type LiveOptions = {
  /** `ws(s)://…/v1/live`. */
  url: string;
  /** A tela, o mesmo caminho da consulta (ex.: `/v1/panel/stations/…/operation`). */
  path: string;
  /** O token da TV ou do app; o painel vai pelo cookie. */
  token?: string | null;
  socket: (url: string) => LiveSocket;
  onView: (body: unknown) => void;
  onError?: (status: number, body: unknown) => void;
  /** Conectado (a tela chegou) ou não (caiu, ou veio um erro; até a próxima tela, quem usa consulta como antes). */
  onConnected?: (connected: boolean) => void;
  /** Fechou de vez (código 4400, 4401, 4403 ou 4404): quem usa segue só com a consulta. */
  onEnd?: (code: number) => void;
  /** Sem nenhuma mensagem nesse tempo, a conexão morreu calada (padrão 45 s: o ping a cada 25 s mais
   * os 20 s que o servidor espera o `pong`, como o Socket.IO). */
  silenceMs?: number;
  /** O sorteio da espera (testes); padrão `Math.random`. */
  random?: () => number;
};

const FINAL_CODES = new Set([4400, 4401, 4403, 4404]);
/** Sem mensagem há mais que isso, a conexão "conectada" pode estar morta (o ping vem a cada 25 s). */
const STALE_MS = 30_000;

/**
 * Espera antes de reconectar: 1, 2, 4… até 30 s, sorteada entre a metade e o total. Num deploy, todas as telas
 * caem juntas: sem o sorteio, voltariam todas no mesmo instante e cada uma remonta a tela no banco.
 */
export function backoffMs(attempt: number, random: () => number = Math.random, max = 30_000): number {
  const base = Math.min(max, 1000 * 2 ** attempt);
  return Math.round(base / 2 + (random() * base) / 2);
}

type Message = { type?: unknown; status?: unknown; body?: unknown };

function parse(data: unknown): Message | null {
  try {
    const m = JSON.parse(String(data));
    return m !== null && typeof m === "object" ? (m as Message) : null;
  } catch {
    return null;
  }
}

export class LiveClient {
  private socket: LiveSocket | null = null;
  private attempt = 0;
  private connected = false;
  private stopped = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private silence: ReturnType<typeof setTimeout> | null = null;
  private lastMessageAt = 0;

  constructor(private readonly options: LiveOptions) {}

  start() {
    this.stopped = false;
    this.connect();
  }

  stop() {
    this.stopped = true;
    this.clearTimers();
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    const s = this.socket;
    this.socket = null;
    s?.close();
  }

  /**
   * Reconecta agora, sem esperar a espera crescente (o app voltou para o primeiro plano). Conectado, só se nada chegou
   * em 30 s (o ping vem a cada 25 s): em segundo plano o sistema pode ter derrubado a conexão sem avisar.
   */
  reconnectNow() {
    if (this.stopped) return;
    if (this.connected && Date.now() - this.lastMessageAt < STALE_MS) return;
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    this.clearTimers();
    this.setConnected(false);
    const s = this.socket;
    this.socket = null;
    if (s) {
      s.onclose = null;
      s.close();
    }
    this.connect();
  }

  private connect() {
    const s = this.options.socket(this.options.url);
    this.socket = s;
    s.onopen = () => {
      const { path, token } = this.options;
      s.send(JSON.stringify({ type: "watch", path, ...(token ? { token } : {}) }));
      this.listen();
    };
    s.onmessage = (e) => {
      if (this.socket !== s) return;
      this.lastMessageAt = Date.now();
      this.listen();
      const m = parse(e.data);
      if (m?.type === "ping") return s.send(JSON.stringify({ type: "pong" }));
      if (m?.type === "view") {
        this.attempt = 0;
        this.setConnected(true);
        this.options.onView(m.body);
      } else if (m?.type === "error" && typeof m.status === "number") {
        // A tela que está aí ficou velha: conta como desconectado até a próxima, e quem usa volta a consultar (e
        // mostra o erro) em vez de ficar parado nela.
        this.setConnected(false);
        this.options.onError?.(m.status, m.body);
      }
    };
    s.onerror = () => {};
    s.onclose = (e) => {
      if (this.socket !== s) return;
      this.socket = null;
      this.clearTimers();
      this.setConnected(false);
      if (this.stopped) return;
      if (FINAL_CODES.has(e.code)) {
        this.stopped = true;
        this.options.onEnd?.(e.code);
        return;
      }
      this.retry = setTimeout(
        () => {
          this.retry = null;
          this.connect();
        },
        backoffMs(this.attempt, this.options.random),
      );
      this.attempt++;
    };
  }

  /** Reinicia o relógio do silêncio: sem mensagem até ele vencer, fecha (e o `onclose` reconecta). */
  private listen() {
    if (this.silence) clearTimeout(this.silence);
    const s = this.socket;
    this.silence = setTimeout(() => {
      if (this.socket !== s || !s) return;
      s.close();
      // O navegador pode demorar a avisar o fechamento de uma conexão morta: trata como caída já.
      s.onclose?.({ code: 1006 });
    }, this.options.silenceMs ?? 45_000);
  }

  private setConnected(c: boolean) {
    if (this.connected === c) return;
    this.connected = c;
    this.options.onConnected?.(c);
  }

  private clearTimers() {
    if (this.silence) clearTimeout(this.silence);
    this.silence = null;
  }
}
