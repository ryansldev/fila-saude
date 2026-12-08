import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error: script em .mjs, sem tipos
import { citedRules, proofsFor, selectRules } from "../../../scripts/specs-proofs.mjs";

const ROOT = resolve(import.meta.dirname, "../../..");
const SCRIPT = resolve(ROOT, "scripts/specs-proofs.mjs");
const run = (...args: string[]) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd: ROOT });

describe("specs:proofs: qual teste prova cada regra", () => {
  it("lê o ID simples, a lista com barras (com letra) e o intervalo", () => {
    expect(citedRules("RN-ID-04: cinco senhas erradas bloqueiam")).toEqual(["RN-ID-04"]);
    expect(citedRules("RN-ETA-01/01b/04: estimativa")).toEqual(["RN-ETA-01", "RN-ETA-01b", "RN-ETA-04"]);
    expect(citedRules("RN-REM-03..05 e RN-AL-01")).toEqual(["RN-REM-03", "RN-REM-04", "RN-REM-05", "RN-AL-01"]);
  });

  it("só conta o título de describe, it e test; comentário não é prova", () => {
    const file = {
      path: "apps/x/test/a.test.ts",
      text: [
        "// RN-ID-02: comentário",
        'describe("RN-CHAM-01/02: chamada", () => {',
        "  it(`RN-ID-04: bloqueia`, () => {});",
        "  test('sem regra', () => {});",
        "});",
      ].join("\n"),
    };
    const proofs = proofsFor([file]);
    expect(proofs.get("RN-CHAM-01")).toEqual([
      { path: "apps/x/test/a.test.ts", line: 2, title: "RN-CHAM-01/02: chamada" },
    ]);
    expect(proofs.get("RN-CHAM-02")).toHaveLength(1);
    expect(proofs.get("RN-ID-04")?.[0]?.line).toBe(3);
    expect(proofs.has("RN-ID-02")).toBe(false);
  });

  it("teste pulado ou pendente não é prova, nem um .test() de regex", () => {
    const text = [
      'it.skip("RN-AA-01: pulado", () => {});',
      'it.todo("RN-AA-02: pendente");',
      'describe.skip("RN-AA-03: grupo pulado", () => {});',
      'test.fails("RN-AA-04: falha esperada", () => {});',
      'expect(/x/.test("RN-AA-05")).toBe(true);',
      'it.only("RN-AA-06: só este", () => {});',
      'describe.each([1])("RN-AA-07: cada", () => {});',
    ].join("\n");
    const proofs = proofsFor([{ path: "a.test.ts", text }]);
    expect([...proofs.keys()]).toEqual(["RN-AA-06"]);
  });

  it("acha o título que o formatador quebrou na linha seguinte", () => {
    const text = ['describe("x", () => {', "  it(", '    "RN-EST-07: título longo",', "    () => {},", "  );"].join(
      "\n",
    );
    expect(proofsFor([{ path: "a.test.ts", text }]).get("RN-EST-07")).toEqual([
      { path: "a.test.ts", line: 2, title: "RN-EST-07: título longo" },
    ]);
  });

  it("escolhe as regras por ID, grupo, capacidade ou arquivo que as cita", () => {
    const defined = new Map([
      ["RN-EST-01", ".specs/specs/chamada/spec.md"],
      ["RN-EST-02", ".specs/specs/chamada/spec.md"],
      ["RN-ID-04", ".specs/specs/identidade/spec.md"],
    ]);
    const read = (p: string) => (p === "plano.md" ? "fatia 1: RN-ID-04 e RN-EST-02" : "");
    expect(selectRules(["RN-EST-01"], defined, read)).toEqual(["RN-EST-01"]);
    expect(selectRules(["RN-EST"], defined, read)).toEqual(["RN-EST-01", "RN-EST-02"]);
    expect(selectRules(["identidade"], defined, read)).toEqual(["RN-ID-04"]);
    expect(selectRules(["plano.md"], defined, read)).toEqual(["RN-EST-02", "RN-ID-04"]);
    expect(selectRules([], defined, read)).toEqual(["RN-EST-01", "RN-EST-02", "RN-ID-04"]);
  });

  it("no repositório: com alvo, falha se alguma regra escolhida não tem teste", () => {
    const ok = run("RN-ID-04");
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain("RN-ID-04");
    expect(ok.stdout).toContain("login.test.ts");
    expect(run("RN-NAOEXISTE-01").status).toBe(2);
  });
});
