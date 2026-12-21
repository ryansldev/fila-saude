import { describe, expect, it } from "vitest";
import { MOTION } from "../index.ts";
import { generateWebCss } from "../web-css.ts";

describe("movimento compartilhado entre painel e app", () => {
  it("a curva ease-out forte também em números, para o Easing.bezier do app", () => {
    expect(MOTION.easeOutPoints).toEqual([0.23, 1, 0.32, 1]);
    expect(MOTION.easeOut).toBe(`cubic-bezier(${MOTION.easeOutPoints.join(", ")})`);
  });

  it("a curva ease-in-out forte, para o que se move na tela, e a variável dela na web", () => {
    expect(MOTION.easeInOut).toBe("cubic-bezier(0.77, 0, 0.175, 1)");
    expect(generateWebCss()).toContain(`--ds-ease-in-out: ${MOTION.easeInOut};`);
  });

  it("os momentos raros do app (a chamada, a chegada) entram em 300ms, a senha 60ms depois", () => {
    expect(MOTION.moment).toBe(300);
    expect(MOTION.stagger).toBe(60);
    // Toda animação de UI fica abaixo de 300ms; o momento raro é o teto.
    expect(Math.max(MOTION.popIn, MOTION.popOut, MOTION.enter, MOTION.moment)).toBeLessThanOrEqual(300);
  });
});
