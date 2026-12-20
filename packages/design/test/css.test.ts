import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateCss, generateWebCss } from "../index.ts";

const without = (s: string) => s.replace(/\s+/g, "");

describe("tokens.css do painel", () => {
  it("as classes do botão saem dos mesmos tokens", () => {
    const css = without(generateCss());
    expect(css).toMatch(/\.ds-btn-primary\{[^}]*background:#1a73c8/);
    expect(css).toMatch(/\.ds-btn-compact\{[^}]*min-height:32px/);
    expect(css).toMatch(/\.ds-btn-default:active:not\(:disabled\)\{[^}]*translateY\(1px\)/);
    expect(css).toContain("--ds-action:#1a73c8");
  });

  it("as classes ficam na camada components do Tailwind: utilitários de layout (px-12, text-4xl) continuam valendo", () => {
    const css = generateCss();
    const layer = css.indexOf("@layer components {");
    expect(layer).toBeGreaterThan(-1);
    expect(css.indexOf(".ds-btn {")).toBeGreaterThan(layer);
    expect(css.indexOf(".ds-btn-default {")).toBeGreaterThan(layer);
  });

  it("números e dados em Geist com algarismos de mesma largura; o resto continua em Nunito", () => {
    const css = without(generateCss());
    expect(css).toMatch(/\.ds-num\{[^}]*font-family:var\(--font-geist\)/);
    expect(css).toMatch(/\.ds-num\{[^}]*font-variant-numeric:tabular-nums/);
    expect(css).toMatch(/\.ds-btn\{[^}]*font-family:var\(--font-nunito\)/);
  });

  it("texto pequeno (13 px ou menos) em Geist, sem mudar o tamanho de quem usa", () => {
    const css = without(generateCss());
    expect(css).toMatch(/\.ds-small\{[^}]*font-family:var\(--font-geist\)/);
    expect(css).not.toMatch(/\.ds-small\{[^}]*font-size/);
  });

  it("movimento: a curva ease-out forte, o popover que nasce do gatilho e a entrada de conteúdo, com movimento reduzido só no fade", () => {
    const raw = generateCss();
    const css = without(raw);
    expect(css).toContain("--ds-ease-out:cubic-bezier(0.23,1,0.32,1)");
    // Popover (Base UI): escala a partir do gatilho, só opacity e transform, 200ms na entrada e 150ms na saída.
    expect(css).toMatch(/\.ds-pop\{[^}]*transform-origin:var\(--transform-origin\)/);
    expect(css).toMatch(
      /\.ds-pop\{[^}]*transition:opacity200msvar\(--ds-ease-out\),transform200msvar\(--ds-ease-out\)/,
    );
    expect(css).toMatch(
      /\.ds-pop\[data-starting-style\],\.ds-pop\[data-ending-style\]\{opacity:0;transform:scale\(0\.96\)/,
    );
    expect(css).toMatch(/\.ds-pop\[data-ending-style\]\{transition-duration:150ms/);
    // Conteúdo que troca: sobe 2px e aparece em 250ms. A troca de aba não anima (sem classe própria).
    expect(css).toMatch(/\.ds-enter\{animation:ds-enter250msvar\(--ds-ease-out\)backwards/);
    expect(css).not.toContain(".ds-fade{");
    expect(css).not.toContain("transition:all");
    // Movimento reduzido: sem deslocamento nem escala, o fade fica.
    const reduced = without(raw.slice(raw.indexOf("@media (prefers-reduced-motion: reduce)")));
    expect(reduced).toMatch(/\.ds-pop\[data-starting-style\],\.ds-pop\[data-ending-style\]\{transform:none/);
    expect(reduced).toMatch(/\.ds-enter\{animation-name:ds-fade/);
  });

  it("o momento raro (a chamada na TV): cresce de 0,96 em 300ms; com movimento reduzido, só o fade", () => {
    const raw = generateCss();
    const css = without(raw);
    expect(css).toMatch(/\.ds-moment\{animation:ds-moment300msvar\(--ds-ease-out\)backwards/);
    expect(css).toMatch(/@keyframesds-moment\{from\{opacity:0;transform:scale\(0\.96\)/);
    const reduced = without(raw.slice(raw.indexOf("@media (prefers-reduced-motion: reduce)")));
    expect(reduced).toMatch(/\.ds-moment\{animation-name:ds-fade/);
  });

  it("o tema da web (AD-104): as variáveis do shadcn saem dos tokens WEB, num arquivo à parte", () => {
    const css = without(generateWebCss());
    expect(without(generateCss())).not.toContain("--ds-web-");
    // O azul do Fila Saúde (AD-105): a ação da web é a mesma do app e do painel.
    expect(css).toContain("--ds-web-brand-500:#2e86de");
    expect(css).toContain("--ds-web-brand-600:#1a73c8");
    expect(css).toContain("--ds-web-brand-700:#185b9a");
    expect(css).toContain("--ds-web-risk-yellow:#f5c518");
    expect(css).toMatch(/:root\{[^}]*--primary:var\(--ds-web-brand-600\)/);
    expect(css).toMatch(/:root\{[^}]*--ring:var\(--ds-web-brand-600\)/);
    expect(css).toMatch(/:root\{[^}]*--radius:8px/);
  });

  it("o Tailwind ganha as escalas do DS (cores, risco, fonte, texto, sombra) em @theme", () => {
    const css = without(generateWebCss());
    const theme = css.slice(css.indexOf("@themeinline{"));
    expect(theme).toContain("--color-neutral-600:var(--ds-web-neutral-600)");
    expect(theme).toContain("--color-risk-red:var(--ds-web-risk-red)");
    expect(theme).toContain("--color-danger-ink:var(--ds-web-danger-ink)");
    expect(theme).toContain("--text-base:14px");
    expect(theme).toContain("--text-base--line-height:20px");
    expect(theme).toContain("--shadow-xs:");
    expect(theme).toContain("--font-brand:var(--font-nunito),Nunito");
  });

  it("o web.css versionado está em dia (senão: npm run design:gen)", () => {
    const file = readFileSync(new URL("../web.css", import.meta.url), "utf8");
    expect(file, "rode npm run design:gen").toBe(generateWebCss());
  });

  it("o tokens.css versionado está em dia (senão: npm run design:gen)", () => {
    const file = readFileSync(new URL("../tokens.css", import.meta.url), "utf8");
    expect(file, "rode npm run design:gen").toBe(generateCss());
  });
});
