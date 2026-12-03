import { LiveConnection, type View } from "infra/live/connection";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function scene(views: View[] = [{ status: 200, body: { n: 1 } }], refreshIn?: (body: unknown) => number | null) {
  const sent: unknown[] = [];
  const closed: { code: number; reason: string }[] = [];
  const watched: { path: string; token: string | null }[] = [];
  let refresh: () => unknown = () => {};
  let wants: (unitId: string) => boolean = () => false;
  const unsubscribed = vi.fn();
  let i = 0;
  const c = new LiveConnection({
    send: (m) => sent.push(JSON.parse(m)),
    close: (code, reason) => closed.push({ code, reason }),
    view: async (path, token) => {
      watched.push({ path, token });
      const v = views[Math.min(i, views.length - 1)] as View;
      i++;
      return v;
    },
    subscribe: async (_path, r, w) => {
      refresh = r;
      wants = w;
      return async () => unsubscribed();
    },
    pingMs: 25_000,
    pongTimeoutMs: 20_000,
    watchTimeoutMs: 10_000,
    ...(refreshIn ? { refreshIn: (_path: string, body: unknown) => refreshIn(body) } : {}),
  });
  c.start();
  return { c, sent, closed, watched, unsubscribed, refresh: () => refresh(), wants: (u: string) => wants(u) };
}

const watch = (path = "/v1/tv/screen", token?: string) =>
  JSON.stringify({ type: "watch", path, ...(token ? { token } : {}) });

describe("tempo real: a conexão de uma tela", () => {
  it("manda a tela ao assistir e de novo só quando ela muda", async () => {
    const s = scene([
      { status: 200, body: { n: 1 } },
      { status: 200, body: { n: 1 } },
      { status: 200, body: { n: 2 } },
    ]);
    await s.c.message(watch("/v1/tv/screen", "tok"));
    expect(s.watched).toEqual([{ path: "/v1/tv/screen", token: "tok" }]);
    expect(s.sent).toEqual([{ type: "view", body: { n: 1 } }]);
    await s.refresh();
    expect(s.sent).toHaveLength(1);
    await s.refresh();
    expect(s.sent).toEqual([
      { type: "view", body: { n: 1 } },
      { type: "view", body: { n: 2 } },
    ]);
  });

  it("a hora do servidor (`now`) sozinha não é mudança: a tela não sai de novo só por ela", async () => {
    const s = scene([
      { status: 200, body: { n: 1, now: "2026-12-01T15:00:00.000Z" } },
      { status: 200, body: { n: 1, now: "2026-12-01T15:00:15.000Z" } },
      { status: 200, body: { n: 2, now: "2026-12-01T15:00:30.000Z" } },
    ]);
    await s.c.message(watch());
    await s.refresh();
    await s.refresh();
    expect(s.sent).toEqual([
      { type: "view", body: { n: 1, now: "2026-12-01T15:00:00.000Z" } },
      { type: "view", body: { n: 2, now: "2026-12-01T15:00:30.000Z" } },
    ]);
  });

  it("tela fora da lista: fecha com 4404, sem montar nada", async () => {
    const s = scene();
    await s.c.message(watch("/v1/panel/users"));
    expect(s.watched).toEqual([]);
    expect(s.closed).toEqual([{ code: 4404, reason: "not_watchable" }]);
  });

  it("mensagem que não é o 'assistir', ou nenhuma em 10 s: fecha com 4400", async () => {
    const s = scene();
    await s.c.message("{oi");
    expect(s.closed).toEqual([{ code: 4400, reason: "bad_message" }]);
    const t = scene();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.closed).toEqual([{ code: 4400, reason: "no_watch" }]);
  });

  it("sem autenticação (401) ou sem permissão (403): manda o erro e fecha com 4401/4403", async () => {
    const s = scene([{ status: 401, body: { error: "unauthenticated" } }]);
    await s.c.message(watch());
    expect(s.sent).toEqual([{ type: "error", status: 401, body: { error: "unauthenticated" } }]);
    expect(s.closed).toEqual([{ code: 4401, reason: "unauthenticated" }]);
  });

  it("outro erro (a sessão fechou, 409): manda o erro e segue assistindo", async () => {
    const s = scene([
      { status: 409, body: { error: "session_closed" } },
      { status: 200, body: { n: 1 } },
    ]);
    await s.c.message(watch());
    expect(s.closed).toEqual([]);
    await s.refresh();
    expect(s.sent).toEqual([
      { type: "error", status: 409, body: { error: "session_closed" } },
      { type: "view", body: { n: 1 } },
    ]);
  });

  it("ping a cada 25 s; o pong remonta a tela (é o sinal de vida); sem pong em 20 s, fecha", async () => {
    const s = scene();
    await s.c.message(watch());
    await vi.advanceTimersByTimeAsync(25_000);
    expect(s.sent.at(-1)).toEqual({ type: "ping" });
    await s.c.message(JSON.stringify({ type: "pong" }));
    expect(s.watched).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(s.closed).toEqual([]);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(s.sent.at(-1)).toEqual({ type: "ping" });
    await vi.advanceTimersByTimeAsync(19_999);
    expect(s.closed).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.closed).toEqual([{ code: 4408, reason: "no_pong" }]);
  });

  it("pong sem ping pendente não remonta (um cliente não força remontagens em laço)", async () => {
    const s = scene();
    await s.c.message(watch());
    for (let i = 0; i < 50; i++) await s.c.message(JSON.stringify({ type: "pong" }));
    expect(s.watched).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(25_000);
    await s.c.message(JSON.stringify({ type: "pong" }));
    await s.c.message(JSON.stringify({ type: "pong" }));
    expect(s.watched).toHaveLength(2);
    expect(s.closed).toEqual([]);
  });

  it("a TV é remontada também quando o QR vence (não pode esperar o ping), e de novo pelo QR novo", async () => {
    const s = scene(
      [
        { status: 200, body: { qr: "a", in: 10_000 } },
        { status: 200, body: { qr: "b", in: 10_000 } },
        { status: 200, body: { qr: "c", in: null } },
      ],
      (body) => (body as { in: number | null }).in,
    );
    await s.c.message(watch());
    await vi.advanceTimersByTimeAsync(9_999);
    expect(s.watched).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.sent.filter((m) => (m as { type: string }).type === "view")).toEqual([
      { type: "view", body: { qr: "a", in: 10_000 } },
      { type: "view", body: { qr: "b", in: 10_000 } },
      { type: "view", body: { qr: "c", in: null } },
    ]);
    await s.c.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.watched).toHaveLength(3);
  });

  it("WS2: a montagem diz de que unidades é a tela; o aviso de outra unidade não a remonta", async () => {
    const s = scene([
      { status: 200, body: { n: 1 }, topics: ["centro"] },
      { status: 200, body: { n: 1 }, topics: ["centro", "bairro"] },
    ]);
    await s.c.message(watch());
    expect(s.wants("centro")).toBe(true);
    expect(s.wants("bairro")).toBe(false);
    await s.refresh();
    expect(s.wants("bairro")).toBe(true);
  });

  it("WS2: a montagem que não diz os assuntos recebe o aviso de qualquer um; a que deu erro mantém os de antes", async () => {
    const s = scene([{ status: 200, body: { n: 1 } }]);
    await s.c.message(watch());
    expect(s.wants("centro")).toBe(true);
    // A primeira montagem com erro (a estação apagada): nenhum aviso a remonta, só o ping.
    const e = scene([{ status: 404, body: { error: "not_found" } }]);
    await e.c.message(watch());
    expect(e.wants("centro")).toBe(false);
    // Uma tela com erro (a estação apagada) não passa a ser remontada por todo aviso do município.
    const t = scene([
      { status: 200, body: { n: 1 }, topics: ["centro"] },
      { status: 404, body: { error: "not_found" } },
    ]);
    await t.c.message(watch());
    await t.refresh();
    expect(t.wants("bairro")).toBe(false);
    expect(t.wants("centro")).toBe(true);
  });

  it("a montagem que quebra no servidor (não um erro da tela) vai para o log, e a conexão segue", async () => {
    const errors: unknown[] = [];
    const c = new LiveConnection({
      send: () => {},
      close: () => {},
      view: async () => {
        throw new Error("banco fora");
      },
      subscribe: async () => async () => {},
      pingMs: 25_000,
      pongTimeoutMs: 20_000,
      watchTimeoutMs: 10_000,
      onError: (e) => errors.push(e),
    });
    c.start();
    await c.message(watch());
    expect(errors).toEqual([new Error("banco fora")]);
    await c.stop();
  });

  it("assina os avisos antes de montar a primeira tela: nenhuma mudança se perde entre as duas coisas", async () => {
    const order: string[] = [];
    const c = new LiveConnection({
      send: () => {},
      close: () => {},
      view: async () => {
        order.push("view");
        return { status: 200, body: {} };
      },
      subscribe: async () => {
        order.push("subscribe");
        return async () => {};
      },
      pingMs: 25_000,
      pongTimeoutMs: 20_000,
      watchTimeoutMs: 10_000,
    });
    c.start();
    await c.message(watch());
    expect(order).toEqual(["subscribe", "view"]);
    await c.stop();
  });

  it("sem os avisos (a escuta falhou): fecha com 1011, e o cliente reconecta e consulta enquanto isso", async () => {
    const closed: { code: number; reason: string }[] = [];
    const errors: unknown[] = [];
    const c = new LiveConnection({
      send: () => {},
      close: (code, reason) => closed.push({ code, reason }),
      view: async () => ({ status: 200, body: {} }),
      subscribe: async () => {
        throw new Error("banco reiniciando");
      },
      pingMs: 25_000,
      pongTimeoutMs: 20_000,
      watchTimeoutMs: 10_000,
      onError: (e) => errors.push(e),
    });
    c.start();
    await c.message(watch());
    expect(closed).toEqual([{ code: 1011, reason: "no_listen" }]);
    expect(errors).toEqual([new Error("banco reiniciando")]);
  });

  it("avisos em rajada viram no máximo uma remontagem em curso e uma esperando (sem fila crescendo)", async () => {
    let mounts = 0;
    let release = () => {};
    const c = new LiveConnection({
      send: () => {},
      close: () => {},
      view: async () => {
        mounts++;
        if (mounts === 2) await new Promise<void>((r) => (release = r));
        return { status: 200, body: { n: mounts } };
      },
      subscribe: async (_p, refresh) => {
        notify = refresh;
        return async () => {};
      },
      pingMs: 25_000,
      pongTimeoutMs: 20_000,
      watchTimeoutMs: 10_000,
    });
    let notify: () => Promise<void> = async () => {};
    c.start();
    await c.message(watch());
    expect(mounts).toBe(1);
    // 20 avisos juntos: uma remontagem só.
    const burst = Array.from({ length: 20 }, () => notify());
    await vi.advanceTimersByTimeAsync(0);
    expect(mounts).toBe(2);
    // Mais 20 enquanto ela monta: uma esperando, não 20.
    const during = Array.from({ length: 20 }, () => notify());
    release();
    await Promise.all([...burst, ...during]);
    expect(mounts).toBe(3);
    await c.stop();
  });

  it("a escuta do município caiu: fecha com 1011, e o cliente consulta até reconectar", async () => {
    const closed: { code: number; reason: string }[] = [];
    let drop = () => {};
    const c = new LiveConnection({
      send: () => {},
      close: (code, reason) => closed.push({ code, reason }),
      view: async () => ({ status: 200, body: {} }),
      subscribe: async (_p, _r, _w, d) => {
        drop = d;
        return async () => {};
      },
      pingMs: 25_000,
      pongTimeoutMs: 20_000,
      watchTimeoutMs: 10_000,
    });
    c.start();
    await c.message(watch());
    drop();
    await vi.advanceTimersByTimeAsync(0);
    expect(closed).toEqual([{ code: 1011, reason: "no_listen" }]);
  });

  it("ao fechar, deixa de assistir e para o ping", async () => {
    const s = scene();
    await s.c.message(watch());
    await s.c.stop();
    expect(s.unsubscribed).toHaveBeenCalledTimes(1);
    const before = s.sent.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.sent).toHaveLength(before);
  });

  it("um segundo 'assistir' é recusado (uma tela por conexão)", async () => {
    const s = scene();
    await s.c.message(watch());
    await s.c.message(watch());
    expect(s.closed).toEqual([{ code: 4400, reason: "bad_message" }]);
  });
});
