import { EventEmitter } from "node:events";
import { pgListen } from "infra/live/listen";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Um cliente do Postgres de mentira: a conferência (`select 1`) responde ou não, como o teste mandar. */
function fakeClient() {
  const c = Object.assign(new EventEmitter(), {
    healthy: true,
    ended: false,
    options: undefined as unknown,
    connect: vi.fn(async () => {}),
    query: vi.fn(async (q: string) => {
      if (q === "select 1" && !c.healthy) throw new Error("tempo esgotado");
      return { rows: [] };
    }),
    end: vi.fn(async () => {
      c.ended = true;
    }),
  });
  return c;
}

const pools = { get: async () => ({ db: { $client: { options: { connectionString: "postgres://x" } } } }) };

describe("tempo real: a escuta dos avisos do município", () => {
  it("conexão que morre calada (NAT, firewall): a conferência periódica falha e a escuta é dada como caída", async () => {
    const client = fakeClient();
    const onLost = vi.fn();
    const listen = pgListen(pools as never, {
      client: (options) => {
        client.options = options;
        return client as never;
      },
      healthMs: 30_000,
    });
    await listen("exemplo", () => {}, onLost);
    // Keepalive do TCP e prazo nas consultas: a conferência que não volta vira erro.
    expect(client.options).toMatchObject({ keepAlive: true, query_timeout: 10_000 });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(onLost).not.toHaveBeenCalled();
    client.healthy = false;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(onLost).toHaveBeenCalledTimes(1);
    expect(client.ended).toBe(true);
  });

  it("parar a escuta para a conferência", async () => {
    const client = fakeClient();
    const stop = await pgListen(pools as never, { client: () => client as never, healthMs: 30_000 })(
      "exemplo",
      () => {},
      () => {},
    );
    await stop();
    client.query.mockClear();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(client.query).not.toHaveBeenCalled();
  });
});
