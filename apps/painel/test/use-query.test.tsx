import type { LiveSocket } from "@fila-saude/schemas/live";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Api } from "@/lib/api";
import { ApiProvider } from "@/lib/api-context";
import { useQuery } from "@/lib/use-query";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function apiWith(get: (c: string) => Promise<unknown>): Api {
  const nothing = async () => undefined as never;
  return { get: get as Api["get"], post: nothing, patch: nothing, put: nothing, del: nothing };
}

let reload: () => void = () => {};
function Shows({ path }: { path: string | null }) {
  const c = useQuery<{ v: number }>(path, 1000);
  reload = c.reload;
  return <p>{c.detail ? `v${c.detail.v}` : "vazio"}</p>;
}

describe("useConsulta (revisão 2026-11-13)", () => {
  it("recarregar não apaga o dado (a tela não pisca nem perde a seleção)", async () => {
    let n = 0;
    let release: () => void = () => {};
    const api = apiWith(async () => {
      n++;
      if (n === 1) return { v: 1 };
      await new Promise<void>((r) => {
        release = r;
      });
      return { v: 2 };
    });
    render(
      <ApiProvider api={api}>
        <Shows path="/x" />
      </ApiProvider>,
    );
    expect(await screen.findByText("v1")).toBeDefined();
    act(() => reload());
    expect(screen.getByText("v1")).toBeDefined();
    await act(async () => release());
    expect(await screen.findByText("v2")).toBeDefined();
  });

  it("não sobrepõe consultas: a próxima só sai depois da anterior responder", async () => {
    vi.useFakeTimers();
    let inFlight = 0;
    let maximum = 0;
    const api = apiWith(async () => {
      inFlight++;
      maximum = Math.max(maximum, inFlight);
      await new Promise((r) => setTimeout(r, 2500));
      inFlight--;
      return { v: 1 };
    });
    render(
      <ApiProvider api={api}>
        <Shows path="/x" />
      </ApiProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    expect(maximum).toBe(1);
  });
});

/** Um canal falso: o teste abre, manda telas e derruba. */
class FakeLive implements LiveSocket {
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  send(d: string) {
    this.sent.push(JSON.parse(d));
  }
  close() {
    this.onclose?.({ code: 1000 });
  }
}

let setDetail: (d: { v: number; now?: string } | null) => void = () => {};
function LiveShows({ path }: { path: string }) {
  const c = useQuery<{ v: number; now?: string }>(path, 1000, { live: true });
  setDetail = c.setDetail;
  return <p>{c.detail ? `v${c.detail.v}` : "vazio"}</p>;
}

describe("useQuery ao vivo (plano do WebSocket)", () => {
  it("com o canal: assiste a tela, mostra cada tela que chega e para de consultar; caiu, volta a consultar", async () => {
    vi.useFakeTimers();
    const sockets: FakeLive[] = [];
    let gets = 0;
    const api: Api = {
      ...apiWith(async () => {
        gets++;
        return { v: 0 };
      }),
      openLive: () => {
        const s = new FakeLive();
        sockets.push(s);
        return s;
      },
    };
    render(
      <ApiProvider api={api}>
        <LiveShows path="/v1/tv/screen" />
      </ApiProvider>,
    );
    const s = sockets[0] as FakeLive;
    act(() => {
      s.onopen?.();
      s.onmessage?.({ data: JSON.stringify({ type: "view", body: { v: 1 } }) });
    });
    expect(s.sent).toEqual([{ type: "watch", path: "/v1/tv/screen" }]);
    expect(screen.getByText("v1")).toBeDefined();
    const before = gets;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(gets).toBe(before);
    act(() => s.onmessage?.({ data: JSON.stringify({ type: "view", body: { v: 2 } }) }));
    expect(screen.getByText("v2")).toBeDefined();

    act(() => s.onclose?.({ code: 1006 }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(gets).toBeGreaterThan(before);
  });

  it("a tela que o servidor montou antes da ação (hora mais velha) não desfaz a resposta da ação", async () => {
    vi.useFakeTimers();
    const sockets: FakeLive[] = [];
    const api: Api = {
      ...apiWith(async () => ({ v: 0 })),
      openLive: () => {
        const s = new FakeLive();
        sockets.push(s);
        return s;
      },
    };
    render(
      <ApiProvider api={api}>
        <LiveShows path="/v1/panel/stations/e1/operation" />
      </ApiProvider>,
    );
    const s = sockets[0] as FakeLive;
    const view = (v: number, now: string) =>
      act(() => s.onmessage?.({ data: JSON.stringify({ type: "view", body: { v, now } }) }));
    act(() => s.onopen?.());
    view(1, "2026-12-02T12:00:00.000Z");
    // "Chamar próximo": a resposta da ação (12:00:05) vai para a tela.
    act(() => setDetail({ v: 2, now: "2026-12-02T12:00:05.000Z" }));
    // Uma montagem que começou antes da ação (12:00:04) chega depois: fica de fora.
    view(9, "2026-12-02T12:00:04.000Z");
    expect(screen.getByText("v2")).toBeDefined();
    // A montada depois da ação vale.
    view(3, "2026-12-02T12:00:06.000Z");
    expect(screen.getByText("v3")).toBeDefined();
  });

  it("sem o canal (o falso dos testes, ou fora do navegador): só a consulta, como antes", async () => {
    render(
      <ApiProvider api={apiWith(async () => ({ v: 7 }))}>
        <LiveShows path="/x" />
      </ApiProvider>,
    );
    expect(await screen.findByText("v7")).toBeDefined();
  });
});
