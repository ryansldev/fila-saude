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

const fonts = () =>
  [...files(path.join(ROOT, "app")), ...files(path.join(ROOT, "components"))].map((p) => ({
    rel: path.relative(ROOT, p),
    rows: readFileSync(p, "utf8").split("\n"),
  }));

describe("design system do painel", () => {
  // O kit é o pacote `@fila-saude/ui` (AD-103): no painel não há componente de UI próprio.
  it("nenhum <button> no painel: use Button, Segmented, OptionCard… do @fila-saude/ui", () => {
    const outside = fonts().flatMap((f) =>
      f.rows.flatMap((l, i) => (/<button\b/.test(l) ? [`${f.rel}:${i + 1}`] : [])),
    );
    expect(outside).toEqual([]);
  });

  it("botões só com as variantes e os tamanhos do design system (nunca os do shadcn)", () => {
    // variant/size só com os valores do kit: outro valor é um botão no formato antigo.
    const DS =
      /\s(variant|size)="(primary|secondary|success|danger|outlineDanger|text|dangerText|default|compact|large|icon|iconCompact|iconSmall|icon-xs|sm|xs|lg|tile|outline|neutral|info|warning|segmented)"/g;
    const old = fonts().flatMap((f) =>
      f.rows.flatMap((l, i) => (/\s(variant|size)="/.test(l.replace(DS, "")) ? [`${f.rel}:${i + 1}`] : [])),
    );
    expect(old).toEqual([]);
  });
});

it("nada de componentes de UI próprios: a pasta components/ui/ não existe mais", () => {
  expect(() => statSync(path.join(ROOT, "components/ui"))).toThrow();
});

// Cartão, pílula, faixa e caixa vêm do kit (Card, Badge, Alert, Item…): nas telas, classe só de layout e de texto.
// Um canto com borda, fundo ou sombra na mesma classe é uma peça desenhada à mão.
it("nenhuma peça desenhada à mão: canto com borda, fundo ou sombra fica no kit", () => {
  const surface = (c: string) => /\brounded(-|\b)/.test(c) && /\b(border|bg-|shadow)/.test(c);
  const found = fonts().flatMap((f) => {
    const text = f.rows.join("\n");
    const at = (index: number) => `${f.rel}:${text.slice(0, index).split("\n").length}`;
    const classes = [...text.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{cn\(([^)]*)\))/g)]
      .filter((m) => surface(m[1] ?? m[2] ?? m[3] ?? ""))
      .map((m) => at(m.index));
    const shadows = [...text.matchAll(/\bshadow-/g)].map((m) => at(m.index));
    return [...classes, ...shadows];
  });
  expect(found).toEqual([]);
});
