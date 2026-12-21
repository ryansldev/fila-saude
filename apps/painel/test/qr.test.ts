// @vitest-environment node
import { describe, expect, it } from "vitest";
import { qrRemaining, qrVisible, speechWithoutSession } from "@/lib/qr";

describe("tela do paciente sem sessão aberta", () => {
  it("o Dr. Lino diz quando a fila abre, ou que hoje não tem", () => {
    expect(speechWithoutSession("2026-11-16T16:00:00.000Z", "America/Sao_Paulo")).toBe("a fila abre às 13:00.");
    expect(speechWithoutSession(null, "America/Sao_Paulo")).toBe("hoje não tem atendimento por aqui.");
  });
});

describe("QR na tela", () => {
  it("aparece com conteúdo da API e sem erro, sem comparar com o relógio do computador (que pode estar adiantado)", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    expect(qrVisible({ content: "filasaude://check-in?t=a", expiresAt: past }, null)).toBe(true);
    expect(qrVisible({ content: null, expiresAt: null }, null)).toBe(false);
    expect(qrVisible({ content: "filasaude://check-in?t=a", expiresAt: past }, "Sem conexão")).toBe(false);
    expect(qrVisible(null, null)).toBe(false);
  });
});

describe("barrinha de troca do QR", () => {
  it("conta pelo relógio do servidor, mesmo com o do computador adiantado", () => {
    const server = Date.parse("2026-11-17T12:00:15.000Z");
    const expiresAt = "2026-11-17T12:00:30.000Z"; // faltam 15 s de 30
    const local = server + 40_000; // computador 40 s adiantado
    expect(qrRemaining(expiresAt, server, local, local, 30)).toBeCloseTo(0.5);
    expect(qrRemaining(expiresAt, server, local, local + 6_000, 30)).toBeCloseTo(0.3);
    expect(qrRemaining(expiresAt, server, local, local + 60_000, 30)).toBe(0);
    expect(qrRemaining(null, server, local, local, 30)).toBe(1);
  });
});
