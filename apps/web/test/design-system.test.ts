import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (n === "node_modules" || n.startsWith(".")) return [];
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

// O kit é o pacote `@fila-saude/ui` (AD-103): o site, as docs e a vitrine não têm componente de UI próprio.
describe("design system do site", () => {
  it("nenhum <button> no site: use Button, ItemButton… do @fila-saude/ui", () => {
    const found = [...files(path.join(ROOT, "app")), ...files(path.join(ROOT, "components"))].flatMap((p) =>
      readFileSync(p, "utf8")
        .split("\n")
        .flatMap((l, i) => (/<button\b/.test(l) ? [`${path.relative(ROOT, p)}:${i + 1}`] : [])),
    );
    expect(found).toEqual([]);
  });

  it("a pasta components/ui/ não existe mais", () => {
    expect(() => statSync(path.join(ROOT, "components/ui"))).toThrow();
  });
});
