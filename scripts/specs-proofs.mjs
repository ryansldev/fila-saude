#!/usr/bin/env node
// Qual teste prova cada regra (RN). Sem dependências.
// Uso: node scripts/specs-proofs.mjs [alvo...]
//   alvo: RN-EST-01 (uma regra), RN-EST (um grupo), chamada (uma capacidade em .specs/specs)
//         ou um arquivo (.specs/features/mvp-filas/plano-salas.md): as regras que ele cita.
//   Prova é um teste (describe, it ou test) com o ID no título; comentário não conta.
//   Saída: 0 se toda regra escolhida tem teste, 1 se alguma não tem, 2 se um alvo não existe.
//   Sem alvo, lista todas e sai com 0 (as herdadas sem teste são aviso, não erro).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = new URL("..", import.meta.url).pathname;

/** IDs de regra citados num texto: RN-ID-04, RN-ETA-01/01b/04, RN-REM-03..05. */
export function citedRules(text) {
  const out = [];
  for (const m of text.matchAll(/\b(RN-[A-Z]+-)(\d+[a-z]?)((?:\/\d+[a-z]?)*)(?:\.\.(\d+))?/g)) {
    const [, prefix, first, slashes, rangeEnd] = m;
    out.push(prefix + first);
    for (const s of slashes.split("/").filter(Boolean)) out.push(prefix + s);
    if (rangeEnd) {
      for (let n = Number.parseInt(first, 10) + 1; n <= +rangeEnd; n++)
        out.push(prefix + String(n).padStart(first.replace(/[a-z]$/, "").length, "0"));
    }
  }
  return [...new Set(out)];
}

/** Mapa regra -> testes cujo título a cita. files: [{ path, text }]. */
export function proofsFor(files) {
  const proofs = new Map();
  // `it.skip`, `it.todo`, `test.fails` não provam nada; `/re/.test("RN-…")` (depois de um ponto) não é teste.
  const title = /(?<![.\w$])(?:describe|it|test)((?:\.\w+)*)\(\s*(["'`])((?:\\.|(?!\2).)*)\2/g;
  const notProof = /\.(?:skip|todo|fails|skipIf)\b/;
  for (const { path, text } of files) {
    // No texto inteiro: o formatador pode pôr o título na linha seguinte ao "it(".
    for (const m of text.matchAll(title)) {
      if (notProof.test(m[1])) continue;
      const line = text.slice(0, m.index).split("\n").length;
      for (const id of citedRules(m[3])) {
        if (!proofs.has(id)) proofs.set(id, []);
        proofs.get(id).push({ path, line, title: m[3] });
      }
    }
  }
  return proofs;
}

const readIfFile = (p) => (existsSync(p) && statSync(p).isFile() ? readFileSync(p, "utf8") : "");

/** Regras escolhidas pelos alvos, na ordem das specs. defined: Map regra -> arquivo da spec. */
export function selectRules(targets, defined, read = readIfFile) {
  const all = [...defined.keys()];
  if (!targets.length) return all;
  const chosen = new Set();
  const unknown = [];
  for (const t of targets) {
    let hit = [];
    if (/^RN-[A-Z]+-\d+[a-z]?$/.test(t)) hit = defined.has(t) ? [t] : [];
    else if (/^RN-[A-Z]+$/.test(t)) hit = all.filter((id) => id.replace(/-\d+[a-z]?$/, "") === t);
    else {
      const text = read(t);
      hit = text
        ? citedRules(text).filter((id) => defined.has(id))
        : all.filter((id) => defined.get(id).split("/").at(-2) === t);
    }
    if (!hit.length) unknown.push(t);
    for (const id of hit) chosen.add(id);
  }
  if (unknown.length) {
    const error = new Error(`alvo sem regra: ${unknown.join(", ")}`);
    error.unknown = unknown;
    throw error;
  }
  return all.filter((id) => chosen.has(id));
}

function walk(dir, keep) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    if (name === "node_modules" || name.startsWith(".")) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path, keep);
    return keep(name) ? [path] : [];
  });
}

function definedRules() {
  const defined = new Map();
  for (const path of walk(join(ROOT, ".specs/specs"), (n) => n.endsWith(".md"))) {
    const rel = relative(ROOT, path);
    for (const m of readFileSync(path, "utf8").matchAll(/^\*\*(RN-[A-Z]+-\d+[a-z]?) ·/gm)) defined.set(m[1], rel);
  }
  return defined;
}

function testFiles() {
  const roots = ["apps", "packages"].flatMap((d) =>
    readdirSync(join(ROOT, d)).flatMap((pkg) => ["test", "tests"].map((t) => join(ROOT, d, pkg, t))),
  );
  return roots
    .flatMap((r) => walk(r, (n) => /\.test\.tsx?$/.test(n)))
    .map((path) => ({
      path: relative(ROOT, path),
      text: readFileSync(path, "utf8"),
    }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const targets = process.argv.slice(2);
  const defined = definedRules();
  let rules;
  try {
    rules = selectRules(targets, defined, (t) => readIfFile(join(process.cwd(), t)));
  } catch (e) {
    console.log(`ERRO: ${e.message}`);
    process.exit(2);
  }
  const proofs = proofsFor(testFiles());
  const missing = [];
  for (const id of rules) {
    const found = proofs.get(id) ?? [];
    if (!found.length) {
      missing.push(id);
      console.log(`✘ ${id} · sem teste (${defined.get(id)})`);
      continue;
    }
    console.log(`✔ ${id} · ${found.length} ${found.length === 1 ? "teste" : "testes"}`);
    for (const p of found) console.log(`    ${p.path}:${p.line}  ${p.title}`);
  }
  console.log(`\n${rules.length} regras · ${rules.length - missing.length} com teste · ${missing.length} sem teste`);
  process.exit(targets.length && missing.length ? 1 : 0);
}
