import { LiveHub } from "infra/live/hub";
import { nextRefreshMs, watchable, watchedSlug } from "infra/live/views";
import { describe, expect, it, vi } from "vitest";

describe("tempo real: as telas que o canal transmite", () => {
  it("só as telas que mudam com a fila", () => {
    expect(watchable("/v1/panel/stations/abc/operation")).toBe(true);
    expect(watchable("/v1/panel/units/abc/today-queue")).toBe(true);
    expect(watchable("/v1/panel/units/abc/signal-alerts")).toBe(true);
    expect(watchable("/v1/tv/screen")).toBe(true);
    expect(watchable("/v1/municipalities/exemplo/mine")).toBe(true);
    // Fora da lista: nenhuma outra leitura, e nada com query, barra a mais ou caminho que sobe.
    expect(watchable("/v1/panel/users")).toBe(false);
    expect(watchable("/v1/panel/stations/abc/operation?x=1")).toBe(false);
    expect(watchable("/v1/panel/stations/abc/operation/")).toBe(false);
    expect(watchable("/v1/panel/stations/../users/operation")).toBe(false);
    expect(watchable("/v1/municipalities/exemplo/mine/../../panel/users")).toBe(false);
  });

  it("só a TV tem remontagem própria, quando o QR vence ou esperando o pareamento; as outras, pelos avisos e pelo ping", () => {
    const now = Date.parse("2026-12-02T12:00:00.000Z");
    const qr = { state: "paired", qr: { content: "x", expiresAt: "2026-12-02T12:00:20.000Z" } };
    // Meio segundo depois de vencer, para cair já na janela nova.
    expect(nextRefreshMs("/v1/tv/screen", qr, now)).toBe(20_500);
    // Esperando o pareamento: a cada 5 s, porque parear não passa pelo aviso de mudança (e a TV ainda não tem
    // unidade); a TV pareada sai da tela do código logo, como antes.
    expect(nextRefreshMs("/v1/tv/screen", { state: "waiting", expiresAt: "2026-12-02T12:05:00.000Z" }, now)).toBe(
      5_000,
    );
    // Sem QR (nenhuma sessão aberta): o QR que aparece vem com o aviso da abertura.
    expect(nextRefreshMs("/v1/tv/screen", { state: "paired", qr: null }, now)).toBeNull();
    // O relógio pode ter passado da hora (a montagem demorou): no mínimo 1 s, sem laço apertado.
    expect(nextRefreshMs("/v1/tv/screen", qr, now + 60_000)).toBe(1_000);
    expect(nextRefreshMs("/v1/panel/stations/abc/operation", qr, now)).toBeNull();
  });

  it("o município vem do caminho do app; no painel e na TV, do Host", () => {
    expect(watchedSlug("/v1/municipalities/exemplo/mine")).toBe("exemplo");
    expect(watchedSlug("/v1/tv/screen")).toBeNull();
  });
});

describe("tempo real: o aviso de mudança chega a quem assiste o município", () => {
  const fakeListen = () => {
    const channels = new Map<string, (sessionId: string) => void>();
    const stopped: string[] = [];
    const listen = vi.fn(async (slug: string, on: (sessionId: string) => void) => {
      channels.set(slug, on);
      return async () => {
        stopped.push(slug);
        channels.delete(slug);
      };
    });
    return { listen, channels, stopped };
  };

  it("escuta o município no primeiro assinante e para no último; avisos seguidos viram uma remontagem", async () => {
    vi.useFakeTimers();
    try {
      const f = fakeListen();
      const hub = new LiveHub(f.listen, 50);
      const a = vi.fn();
      const b = vi.fn();
      const other = vi.fn();
      const offA = await hub.add("exemplo", a);
      const offB = await hub.add("exemplo", b);
      await hub.add("outro", other);
      expect(f.listen).toHaveBeenCalledTimes(2);

      f.channels.get("exemplo")?.("s1");
      f.channels.get("exemplo")?.("s2");
      await vi.advanceTimersByTimeAsync(50);
      expect(a).toHaveBeenCalledTimes(1);
      expect(b).toHaveBeenCalledTimes(1);
      expect(other).not.toHaveBeenCalled();

      await offA();
      expect(f.stopped).toEqual([]);
      await offB();
      expect(f.stopped).toEqual(["exemplo"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("WS2: o aviso de uma unidade remonta só quem assiste aquela unidade (e quem não diz a sua)", async () => {
    vi.useFakeTimers();
    try {
      const f = fakeListen();
      const hub = new LiveHub(f.listen, 50);
      const centro = vi.fn();
      const bairro = vi.fn();
      const any = vi.fn();
      await hub.add("exemplo", centro, (u) => u === "centro");
      await hub.add("exemplo", bairro, (u) => u === "bairro");
      await hub.add("exemplo", any);
      f.channels.get("exemplo")?.("centro");
      await vi.advanceTimersByTimeAsync(50);
      expect([centro.mock.calls.length, bairro.mock.calls.length, any.mock.calls.length]).toEqual([1, 0, 1]);
      // Avisos das duas unidades juntos: uma remontagem para cada tela das duas.
      f.channels.get("exemplo")?.("centro");
      f.channels.get("exemplo")?.("bairro");
      await vi.advanceTimersByTimeAsync(50);
      expect([centro.mock.calls.length, bairro.mock.calls.length, any.mock.calls.length]).toEqual([2, 1, 2]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("dois assinantes ao mesmo tempo num município novo: uma escuta só", async () => {
    const f = fakeListen();
    const hub = new LiveHub(f.listen, 0);
    await Promise.all([hub.add("exemplo", vi.fn()), hub.add("exemplo", vi.fn())]);
    expect(f.listen).toHaveBeenCalledTimes(1);
  });

  it("a escuta que cai volta sozinha e remonta todo mundo, de toda unidade (algum aviso pode ter se perdido)", async () => {
    vi.useFakeTimers();
    try {
      let lost = () => {};
      let listens = 0;
      const listen = vi.fn(async (_slug: string, _on: (s: string) => void, onLost: () => void) => {
        listens++;
        lost = onLost;
        return async () => {};
      });
      const hub = new LiveHub(listen, 0, 1_000);
      const a = vi.fn();
      // A escuta que voltou não sabe de que unidade era o aviso perdido: remonta até quem filtra.
      await hub.add("exemplo", a, () => false);
      lost();
      await vi.advanceTimersByTimeAsync(999);
      expect(listens).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(listens).toBe(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(a).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uma remontagem que falha não impede as outras", async () => {
    vi.useFakeTimers();
    try {
      const f = fakeListen();
      const hub = new LiveHub(f.listen, 10);
      const ok = vi.fn();
      await hub.add("exemplo", async () => {
        throw new Error("caiu");
      });
      await hub.add("exemplo", ok);
      f.channels.get("exemplo")?.("s1");
      await vi.advanceTimersByTimeAsync(10);
      expect(ok).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a escuta que não volta (o município saiu): tenta de novo com espera crescente, até 30 s, sem martelar", async () => {
    vi.useFakeTimers();
    try {
      let lost = () => {};
      let listens = 0;
      const listen = vi.fn(async (_slug: string, _on: (s: string) => void, onLost: () => void) => {
        listens++;
        if (listens > 1) throw new Error("município sem banco");
        lost = onLost;
        return async () => {};
      });
      const hub = new LiveHub(listen, 0, 1_000);
      await hub.add("exemplo", vi.fn());
      lost();
      // Tentativas em 1, 2 (3), 4 (7), 8 (15) e 16 s (31): 5 em 31 s, não 31.
      await vi.advanceTimersByTimeAsync(31_000);
      expect(listens).toBe(6);
      // Daí em diante, de 30 em 30 s.
      await vi.advanceTimersByTimeAsync(30_000);
      expect(listens).toBe(7);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fechar o hub (a API fechando) para as escutas e as novas tentativas", async () => {
    vi.useFakeTimers();
    try {
      let lost = () => {};
      const stopped: string[] = [];
      let listens = 0;
      const listen = vi.fn(async (slug: string, _on: (s: string) => void, onLost: () => void) => {
        listens++;
        lost = onLost;
        return async () => void stopped.push(slug);
      });
      const hub = new LiveHub(listen, 0, 1_000);
      await hub.add("exemplo", vi.fn());
      await hub.add("outro", vi.fn());
      lost();
      await hub.close();
      expect(stopped.sort()).toEqual(["exemplo", "outro"]);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(listens).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a escuta que cai derruba as telas do município: elas consultam até ela voltar (sem avisos, só o ping)", async () => {
    let lost = () => {};
    const listen = vi.fn(async (_slug: string, _on: (s: string) => void, onLost: () => void) => {
      lost = onLost;
      return async () => {};
    });
    const hub = new LiveHub(listen, 0, 1_000);
    const dropA = vi.fn();
    const dropB = vi.fn();
    await hub.add("exemplo", vi.fn(), undefined, dropA);
    await hub.add("exemplo", vi.fn(), undefined, dropB);
    lost();
    expect(dropA).toHaveBeenCalledTimes(1);
    expect(dropB).toHaveBeenCalledTimes(1);
    await hub.close();
  });

  it("derrubadas todas as telas do município, nenhuma nova tentativa fica agendada (não segura o desligamento)", async () => {
    vi.useFakeTimers();
    try {
      let lost = () => {};
      const listen = vi.fn(async (_slug: string, _on: (s: string) => void, onLost: () => void) => {
        lost = onLost;
        return async () => {};
      });
      const hub = new LiveHub(listen, 0, 1_000);
      let off: () => Promise<void> = async () => {};
      off = await hub.add("exemplo", vi.fn(), undefined, () => void off());
      lost();
      await vi.advanceTimersByTimeAsync(0);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
