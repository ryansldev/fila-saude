import { TV_FRESH_MS } from "@fila-saude/domain";
import { describe, expect, it } from "vitest";
import {
  advanceAnnouncements,
  EMPTY_ANNOUNCEMENTS,
  forgetsToken,
  lastAnnounced,
  liveFreshness,
  receiveCalls,
  TV_SILENCE_MS,
} from "@/lib/tv";

const ch = (ticket: string, at: number) => ({
  id: `${ticket}:${at}`,
  ticket,
  destination: "Sala 1",
  at: new Date(at).toISOString(),
});

describe("fila de anúncios da TV (RN-TV-07, RN-TV-04)", () => {
  it("na primeira leitura só guarda o histórico, sem anunciar nem tocar", () => {
    const e = receiveCalls(EMPTY_ANNOUNCEMENTS, [ch("C-002", 2), ch("C-001", 1)]);
    expect(e.queue).toEqual([]);
    expect(e.seen).toEqual(["C-002:2", "C-001:1"]);
  });

  it("duas chamadas juntas entram em fila, a mais antiga primeiro; cada uma fica o tempo do destaque", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, []);
    e = receiveCalls(e, [ch("C-002", 2), ch("C-001", 1)]);
    expect(e.queue.map((c) => c.ticket)).toEqual(["C-001", "C-002"]);

    const a = advanceAnnouncements(e, 1000, 10_000);
    expect(a.tap).toBe(true);
    expect(a.state.current?.call.ticket).toBe("C-001");

    const b = advanceAnnouncements(a.state, 5000, 10_000);
    expect(b.tap).toBe(false);
    expect(b.state.current?.call.ticket).toBe("C-001");

    const c = advanceAnnouncements(b.state, 11_000, 10_000);
    expect(c.tap).toBe(true);
    expect(c.state.current?.call.ticket).toBe("C-002");

    const d = advanceAnnouncements(c.state, 21_000, 10_000);
    expect(d.tap).toBe(false);
    expect(d.state.current).toBeNull();
  });

  it("AD-083: o destaque conta da hora da chamada (no servidor), não de quando a TV a recebeu", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, []);
    e = receiveCalls(e, [ch("C-001", 0)]);
    // A TV recebeu 2,8 s depois (consulta, rede): sai do destaque às 10 s, quando a estação libera.
    expect(advanceAnnouncements(e, 2_800, 10_000).state.current?.until).toBe(10_000);
  });

  it("AD-083: recebida muito tarde, ainda fica pelo menos 3 s em destaque", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, []);
    e = receiveCalls(e, [ch("C-001", 0)]);
    expect(advanceAnnouncements(e, 9_000, 10_000).state.current?.until).toBe(12_000);
  });

  it("nunca mais que o destaque a partir de agora (o relógio da TV pode pular)", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, []);
    e = receiveCalls(e, [ch("C-001", 120_000)]);
    expect(advanceAnnouncements(e, 0, 10_000).state.current?.until).toBe(10_000);
  });

  it("na fila atrás de outra, conta de quando a anterior saiu (cada uma com o seu tempo)", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, []);
    e = receiveCalls(e, [ch("C-001", 0), ch("C-002", 3_000)]);
    const a = advanceAnnouncements(e, 100, 10_000).state;
    expect(advanceAnnouncements(a, 10_100, 10_000).state.current).toMatchObject({ until: 20_000 });
  });

  it("rechamada é uma chamada nova (outro horário) e é anunciada de novo; a já vista não volta", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, [ch("C-001", 1)]);
    e = receiveCalls(e, [ch("C-001", 1)]);
    expect(e.queue).toEqual([]);
    e = receiveCalls(e, [ch("C-001", 5), ch("C-001", 1)]);
    expect(e.queue.map((c) => c.id)).toEqual(["C-001:5"]);
  });
});

describe("TV (revisão 2026-11-13)", () => {
  it("depois de reconectar, chamada velha não é anunciada de novo (só entra no histórico)", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, []);
    const now = 100_000;
    e = receiveCalls(e, [ch("C-009", now - 1000), ch("C-008", now - 60_000)], now, 20_000);
    expect(e.queue.map((c) => c.ticket)).toEqual(["C-009"]);
    expect(e.seen).toContain("C-008:40000");
  });

  it("'últimas chamadas' só mostra o que já foi anunciado", () => {
    let e = receiveCalls(EMPTY_ANNOUNCEMENTS, [ch("C-001", 1)]);
    e = receiveCalls(e, [ch("C-003", 3), ch("C-002", 2), ch("C-001", 1)]);
    const a = advanceAnnouncements(e, 10, 10_000).state; // C-002 em destaque, C-003 na fila
    expect(lastAnnounced(a, [ch("C-003", 3), ch("C-002", 2), ch("C-001", 1)]).map((c) => c.ticket)).toEqual(["C-001"]);
  });
});

describe("tempo real da TV: quando esquecer o token (AD-082)", () => {
  it("o canal fechou por falta de autenticação (4401) com o token que ainda está guardado: esquece", () => {
    expect(forgetsToken(4401, "a", "a")).toBe(true);
  });

  it("um canal antigo, com o token revogado, não apaga o token novo já pareado", () => {
    expect(forgetsToken(4401, "a", "b")).toBe(false);
  });

  it("outro fechamento não mexe no token", () => {
    expect(forgetsToken(4404, "a", "a")).toBe(false);
  });
});

describe("TV: consulta e canal ao vivo juntos", () => {
  it("a resposta de uma consulta que saiu antes da última tela ao vivo é velha e fica de fora", () => {
    const f = liveFreshness();
    const before = f.start();
    f.live();
    expect(before()).toBe(false);
    const after = f.start();
    expect(after()).toBe(true);
  });

  it("o silêncio que derruba o canal da TV, somado à gravação do sinal (10 s) e à consulta, cabe antes de virar queda", () => {
    // Sem isso, a TV ligada com o canal morto em silêncio ficaria 'em contingência' antes de perceber.
    expect(TV_SILENCE_MS).toBeGreaterThan(25_000);
    expect(TV_SILENCE_MS + 10_000 + 2_000).toBeLessThan(TV_FRESH_MS);
  });
});
