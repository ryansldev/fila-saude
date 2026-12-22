import type { LiveSocket } from "@fila-saude/schemas/live";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignalBand } from "@/components/signal-band";
import type { Api } from "@/lib/api";
import { ApiProvider } from "@/lib/api-context";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function apiWith(get: (c: string) => Promise<unknown>): Api {
  const nothing = async () => undefined as never;
  return { get: get as Api["get"], post: nothing, patch: nothing, put: nothing, del: nothing };
}

const TV = { kind: "tv", id: "t1", name: null, since: new Date(Date.now() - 5 * 60_000).toISOString() };

describe("QP2: a faixa de alerta de sinal no painel", () => {
  it("a consulta que falha some com a faixa (não fica presa no último alerta)", async () => {
    vi.useFakeTimers();
    let n = 0;
    const api = apiWith(async () => {
      n++;
      if (n === 1) return [TV];
      throw new Error("sem internet");
    });
    render(
      <ApiProvider api={api}>
        <SignalBand unitId="u1" permissions={["receive_patients"]} />
      </ApiProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole("alert").textContent).toContain("TV sem sinal");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(n).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ao vivo, com o mesmo alerta (o servidor não manda de novo), o 'há N min' continua andando", async () => {
    vi.useFakeTimers();
    const socket: LiveSocket = {
      send: () => {},
      close: () => {},
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
    };
    const api: Api = { ...apiWith(async () => [TV]), openLive: () => socket };
    render(
      <ApiProvider api={api}>
        <SignalBand unitId="u1" permissions={["receive_patients"]} />
      </ApiProvider>,
    );
    act(() => {
      socket.onopen?.();
      socket.onmessage?.({ data: JSON.stringify({ type: "view", body: [TV] }) });
    });
    expect(screen.getByRole("alert").textContent).toContain("há 5 min");
    // O canal segue vivo (ping a cada 25 s), sem tela nova: a consulta não volta.
    for (let i = 0; i < 8; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_000);
        socket.onmessage?.({ data: JSON.stringify({ type: "ping" }) });
      });
    }
    expect(screen.getByRole("alert").textContent).toContain("há 7 min");
  });

  it("sem ação da fila na unidade, nem consulta", async () => {
    const get = vi.fn(async () => [TV]);
    render(
      <ApiProvider api={apiWith(get)}>
        <SignalBand unitId="u1" permissions={[]} />
      </ApiProvider>,
    );
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
