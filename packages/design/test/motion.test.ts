import { describe, expect, it } from "vitest";
import { MOTION } from "../index.ts";

describe("movimento compartilhado entre painel e app", () => {
  it("a curva ease-out forte também em números, para o Easing.bezier do app", () => {
    expect(MOTION.easeOutPoints).toEqual([0.23, 1, 0.32, 1]);
    expect(MOTION.easeOut).toBe(`cubic-bezier(${MOTION.easeOutPoints.join(", ")})`);
  });

  it("os momentos raros do app (a chamada, a chegada) entram em 300ms, a senha 60ms depois", () => {
    expect(MOTION.moment).toBe(300);
    expect(MOTION.stagger).toBe(60);
    // Toda animação de UI fica abaixo de 300ms; o momento raro é o teto.
    expect(Math.max(MOTION.popIn, MOTION.popOut, MOTION.enter, MOTION.moment)).toBeLessThanOrEqual(300);
  });
});
