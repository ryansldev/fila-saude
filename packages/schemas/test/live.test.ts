import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backoffMs, LiveClient, type LiveSocket } from "../live";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Um WebSocket falso: guarda o que o cliente mandou e deixa o teste abrir, falar e fechar. */
class FakeSocket implements LiveSocket {
  sent: unknown[] = [];
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {}
  send(d: string) {
    this.sent.push(JSON.parse(d));
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.onclose?.({ code: 1000 });
  }
  open() {
    this.onopen?.();
  }
  say(m: unknown) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
  drop(code = 1006) {
    this.closed = true;
    this.onclose?.({ code });
  }
}

function scene(token?: string) {
  const sockets: FakeSocket[] = [];
  const views: unknown[] = [];
  const errors: { status: number; body: unknown }[] = [];
  const states: boolean[] = [];
  const ends: number[] = [];
  const client = new LiveClient({
    url: "ws://exemplo.localhost:3333/v1/live",
    path: "/v1/tv/screen",
    ...(token ? { token } : {}),
    socket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
    onView: (b) => views.push(b),
    onError: (status, body) => errors.push({ status, body }),
    onConnected: (c) => states.push(c),
    onEnd: (code) => ends.push(code),
    // Sem sorteio nos testes: a espera inteira (o sorteio é testado à parte).
    random: () => 1,
  });
  client.start();
  const last = () => sockets.at(-1) as FakeSocket;
  return { client, sockets, views, errors, states, ends, last };
}

describe("tempo real no cliente (painel, TV e app)", () => {
  it("espera crescente: 1, 2, 4… até 30 s", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((a) => backoffMs(a, () => 1))).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000,
    ]);
  });

  it("deploy: a espera é sorteada entre a metade e o total, para as telas não voltarem todas no mesmo instante", () => {
    expect(backoffMs(0, () => 0)).toBe(500);
    expect(backoffMs(0, () => 0.5)).toBe(750);
    expect(backoffMs(5, () => 0)).toBe(15_000);
    const many = new Set(Array.from({ length: 50 }, () => backoffMs(3)));
    expect(many.size).toBeGreaterThan(1);
    for (const ms of many) expect(ms).toBeGreaterThanOrEqual(4_000);
  });

  it("ao abrir, pede a tela (com o token, se houver); a tela chega e o cliente está conectado", () => {
    const s = scene("tok");
    s.last().open();
    expect(s.last().sent).toEqual([{ type: "watch", path: "/v1/tv/screen", token: "tok" }]);
    s.last().say({ type: "view", body: { n: 1 } });
    expect(s.views).toEqual([{ n: 1 }]);
    expect(s.states).toEqual([true]);
  });

  it("responde o ping com pong", () => {
    const s = scene();
    s.last().open();
    s.last().say({ type: "ping" });
    expect(s.last().sent.at(-1)).toEqual({ type: "pong" });
  });

  it("caiu: desconectado e reconecta com espera crescente; a tela que chega zera a espera", async () => {
    const s = scene();
    s.last().open();
    s.last().say({ type: "view", body: 1 });
    s.last().drop();
    expect(s.states).toEqual([true, false]);
    await vi.advanceTimersByTimeAsync(999);
    expect(s.sockets).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.sockets).toHaveLength(2);
    s.last().drop();
    await vi.advanceTimersByTimeAsync(1999);
    expect(s.sockets).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.sockets).toHaveLength(3);
    s.last().open();
    s.last().say({ type: "view", body: 2 });
    s.last().drop();
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.sockets).toHaveLength(4);
  });

  it("45 s sem nenhuma mensagem (nem ping, que vem a cada 25 s): a conexão morreu calada; fecha e reconecta", async () => {
    const s = scene();
    s.last().open();
    s.last().say({ type: "view", body: 1 });
    await vi.advanceTimersByTimeAsync(44_999);
    expect(s.sockets[0]?.closed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.sockets[0]?.closed).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.sockets).toHaveLength(2);
  });

  it("sem autenticação, sem permissão ou tela fora da lista: não reconecta e avisa o fim", async () => {
    for (const code of [4400, 4401, 4403, 4404]) {
      const s = scene();
      s.last().open();
      s.last().say({ type: "error", status: 401, body: { error: "unauthenticated" } });
      s.last().drop(code);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(s.sockets).toHaveLength(1);
      expect(s.ends).toEqual([code]);
    }
  });

  it("o erro da tela chega como erro e a conexão segue, mas conta como desconectada até a próxima tela", () => {
    const s = scene();
    s.last().open();
    s.last().say({ type: "view", body: 1 });
    // Com a tela velha e um erro, quem usa volta a consultar (e mostra o erro) em vez de ficar parado.
    s.last().say({ type: "error", status: 500, body: { error: "internal" } });
    expect(s.errors).toEqual([{ status: 500, body: { error: "internal" } }]);
    expect(s.states).toEqual([true, false]);
    expect(s.sockets).toHaveLength(1);
    s.last().say({ type: "view", body: 2 });
    expect(s.states).toEqual([true, false, true]);
  });

  it("parar fecha e não reconecta", async () => {
    const s = scene();
    s.last().open();
    s.client.stop();
    expect(s.last().closed).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.sockets).toHaveLength(1);
  });

  it("parar durante a espera para reconectar: não reconecta", async () => {
    const s = scene();
    s.last().drop();
    s.client.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.sockets).toHaveLength(1);
  });

  it("voltando do segundo plano com a conexão morta em silêncio (ainda 'conectada'): reconecta já", async () => {
    const s = scene();
    s.last().open();
    s.last().say({ type: "view", body: 1 });
    // Com mensagem recente, a conexão está viva: nada a fazer.
    await vi.advanceTimersByTimeAsync(10_000);
    s.client.reconnectNow();
    expect(s.sockets).toHaveLength(1);
    // 30 s sem nada (o ping vem a cada 25 s): o sistema derrubou a conexão sem avisar.
    await vi.advanceTimersByTimeAsync(20_000);
    s.client.reconnectNow();
    expect(s.sockets).toHaveLength(2);
    expect(s.sockets[0]?.closed).toBe(true);
  });

  it("reconectar já (o app voltou para o primeiro plano): sem esperar a espera crescente", async () => {
    const s = scene();
    s.last().drop();
    s.client.reconnectNow();
    expect(s.sockets).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.sockets).toHaveLength(2);
  });
});
