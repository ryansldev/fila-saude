import { describe, expect, it } from "vitest";
import { COLOR } from "../tokens.ts";
import { contrast, READABLE, WEB } from "../web.ts";

describe("contraste (WCAG 2.1)", () => {
  it("preto no branco é 21 e a mesma cor é 1", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#1f5fbf", "#1f5fbf")).toBeCloseTo(1, 5);
  });

  it("o azul da web é o do Fila Saúde (AD-105): o mesmo `COLOR` do app e do painel", () => {
    expect(WEB.brand[50]).toBe(COLOR.primary50);
    expect(WEB.brand[500]).toBe(COLOR.primary500);
    expect(WEB.brand[600]).toBe(COLOR.action);
    expect(WEB.brand[700]).toBe(COLOR.actionPressed);
    expect(WEB.brand[900]).toBe(COLOR.primary900);
    expect(WEB.info.solid).toBe(COLOR.action);
  });

  it("a ordem das cores não muda o resultado", () => {
    expect(contrast("#ffffff", "#5d6876")).toBeCloseTo(contrast("#5d6876", "#ffffff"), 5);
  });
});

describe("tokens da web (direção B, AD-104)", () => {
  it("todo par de texto e fundo do DS passa AA: 4,5 no texto, 3 em ícone e borda de controle", () => {
    const failing = READABLE.filter((p) => contrast(p.text, p.on) < p.min).map(
      (p) => `${p.name}: ${contrast(p.text, p.on).toFixed(2)} < ${p.min}`,
    );
    expect(failing).toEqual([]);
  });

  it("as cinco cores do Manchester se distinguem também pela claridade, não só pelo matiz", () => {
    const lum = Object.values(WEB.risk).map((r) => contrast(r.solid, "#000000"));
    const sorted = [...lum].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] / sorted[i - 1]).toBeGreaterThan(1.05);
  });

  it("a interface em Inter e a marca em Nunito", () => {
    expect(WEB.font.sans).toMatch(/^var\(--font-inter\), Inter/);
    expect(WEB.font.brand).toMatch(/^var\(--font-nunito\), Nunito/);
  });
});
