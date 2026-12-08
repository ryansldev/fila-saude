import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// A mensagem de commit segue o CLAUDE.md: Conventional Commits, título em minúsculas até
// 100 caracteres, sem ponto final, e sempre com corpo. O hook commit-msg roda o commitlint.
const ROOT = resolve(import.meta.dirname, "../../..");
const lint = (message: string) =>
  spawnSync(resolve(ROOT, "node_modules/.bin/commitlint"), [], { input: message, cwd: ROOT, encoding: "utf8" });

const body = "\n\n- what changed and why\n- what is left out";

describe("mensagem de commit", () => {
  it("aceita o formato do projeto", () => {
    expect(lint(`feat: finish by choosing where the person goes (ad-085)${body}`).status).toBe(0);
  });

  it("recusa sem corpo", () => {
    expect(lint("feat: finish by choosing where the person goes").status).not.toBe(0);
  });

  it("recusa título acima de 100 caracteres", () => {
    expect(lint(`feat: ${"a".repeat(95)}${body}`).status).not.toBe(0);
  });

  it("recusa letra maiúscula no título e ponto final", () => {
    expect(lint(`feat: Finish the room${body}`).status).not.toBe(0);
    expect(lint(`feat: finish the room.${body}`).status).not.toBe(0);
  });

  it("recusa tipo fora da lista", () => {
    expect(lint(`feature: finish the room${body}`).status).not.toBe(0);
  });
});
