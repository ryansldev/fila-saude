import { describe, expect, it } from "vitest";
import {
  appMode,
  isInternal,
  modeOf,
  type QueueSetup,
  queueProblems,
  sessionMode,
  sessionPath,
} from "../src/queue-setup.ts";

/** Uma fila da unidade, aberta pelo app e pelo balcão, atendida por médico, sem destino. */
function setup(id: string, partial: Partial<QueueSetup> = {}): QueueSetup {
  return {
    id,
    name: id,
    prefix: id.slice(0, 1).toUpperCase(),
    channels: [
      { channel: "app", releaseBefore: "opening" },
      { channel: "desk", releaseBefore: "opening" },
    ],
    classifiesRisk: false,
    occupations: ["physician"],
    destinations: [],
    mostCommon: null,
    averageTimeMin: 15,
    ...partial,
  };
}
const FORWARD_ONLY: QueueSetup["channels"] = [{ channel: "forward", releaseBefore: "opening" }];

describe("AD-085: a fila configurada pela unidade", () => {
  it("o modo de hoje vem dos canais: só regulação é regulada; app com requisição é por requisição", () => {
    expect(modeOf([{ channel: "regulation", releaseBefore: "opening" }])).toBe("regulated");
    expect(modeOf([{ channel: "app_referral", releaseBefore: "opening" }])).toBe("referral");
    expect(modeOf(setup("c").channels)).toBe("direct");
    expect(modeOf(FORWARD_ONLY)).toBe("direct");
    // Como o app vê a fila: sem o app entre os caminhos, só a regulada aparece (com o motivo); balcão ou interna, nada.
    const ch = (...cs: string[]) => cs.map((channel) => ({ channel, releaseBefore: "opening" }) as const);
    expect(appMode(ch("app", "desk") as never)).toBe("direct");
    expect(appMode(ch("app_referral") as never)).toBe("referral");
    expect(appMode(ch("regulation", "desk") as never)).toBe("regulated");
    expect(appMode(ch("app", "regulation") as never)).toBe("direct");
    expect(appMode(ch("desk") as never)).toBeNull();
    expect(appMode(FORWARD_ONLY)).toBeNull();
    // A sessão pública é a do app: sem o app entre os caminhos, a sessão é só privada (como a regulada).
    expect(sessionMode(ch("regulation", "desk") as never)).toBe("regulated");
    expect(sessionMode(ch("desk") as never)).toBe("regulated");
    expect(sessionMode(ch("app", "desk") as never)).toBe("direct");
    expect(sessionMode(ch("app_referral") as never)).toBe("referral");
  });

  it("só encaminhamento é uma fila interna: não aparece no app e não tem letra de senha", () => {
    expect(isInternal(setup("c", { channels: FORWARD_ONLY }))).toBe(true);
    expect(isInternal(setup("c"))).toBe(false);
  });

  it("a fila completa não tem problema", () => {
    expect(queueProblems(setup("c"), [])).toEqual({});
  });

  it("nome, um caminho de entrada, quem atende e o tempo médio são obrigatórios", () => {
    expect(queueProblems(setup("c", { name: " ", channels: [], occupations: [], averageTimeMin: 0 }), [])).toEqual({
      name: "dê um nome à fila",
      channels: "escolha ao menos um jeito de chegar",
      occupations: "escolha quem atende",
      averageTimeMin: "o tempo médio é de ao menos 1 minuto",
    });
  });

  it("app livre e app com requisição não andam juntos; o canal não se repete", () => {
    const both = setup("c", {
      channels: [
        { channel: "app", releaseBefore: "opening" },
        { channel: "app_referral", releaseBefore: "opening" },
      ],
    });
    expect(queueProblems(both, [])).toEqual({ channels: "pelo app, com ou sem requisição: escolha um" });
    const twice = setup("c", {
      channels: [
        { channel: "desk", releaseBefore: "opening" },
        { channel: "desk", releaseBefore: "24h" },
      ],
    });
    expect(queueProblems(twice, [])).toEqual({ channels: "cada jeito de chegar aparece uma vez" });
  });

  it("a letra da senha: de 1 a 3 letras e única na unidade; a fila interna não tem", () => {
    expect(queueProblems(setup("c", { prefix: null }), [])).toEqual({ prefix: "escolha a letra da senha" });
    expect(queueProblems(setup("c", { prefix: "c1" }), [])).toEqual({ prefix: "de 1 a 3 letras" });
    expect(queueProblems(setup("c", { prefix: "T" }), [setup("t")])).toEqual({ prefix: "a letra T já é de t" });
    expect(queueProblems(setup("c", { channels: FORWARD_ONLY, prefix: null }), [])).toEqual({});
    expect(queueProblems(setup("c", { channels: FORWARD_ONLY, prefix: "C" }), [])).toEqual({
      prefix: "a fila interna usa a senha de quem encaminha",
    });
  });

  it("RN-PERF-05 (Cofen 661/2021): a fila com classificação de risco é só do enfermeiro", () => {
    expect(queueProblems(setup("t", { classifiesRisk: true, occupations: ["nurse"] }), [])).toEqual({});
    expect(
      queueProblems(setup("t", { classifiesRisk: true, occupations: ["nurse", "nursing_technician"] }), []),
    ).toEqual({ occupations: "com classificação de risco, só o enfermeiro atende" });
  });

  it("os destinos são outras filas da unidade, e a mais comum é um deles", () => {
    const others = [setup("cli"), setup("cur")];
    const ok = setup("t", { destinations: ["cli", "cur"], mostCommon: "cli" });
    expect(queueProblems(ok, others)).toEqual({});
    expect(queueProblems(setup("t", { destinations: ["t"], mostCommon: "t" }), others)).toEqual({
      destinations: "a fila não manda para ela mesma",
    });
    expect(queueProblems(setup("t", { destinations: ["x"], mostCommon: "x" }), others)).toEqual({
      destinations: "escolha filas desta unidade",
    });
    expect(queueProblems(setup("t", { destinations: ["cli", "cur"], mostCommon: null }), others)).toEqual({
      mostCommon: "escolha a que já vem marcada",
    });
    expect(queueProblems(setup("t", { destinations: ["cli"], mostCommon: "cur" }), others)).toEqual({
      mostCommon: "escolha a que já vem marcada",
    });
    expect(queueProblems(setup("t", { mostCommon: "cli" }), others)).toEqual({
      mostCommon: "sem destino, nenhuma vem marcada",
    });
  });
});

describe("AD-085: o caminho da sessão", () => {
  const triage = setup("tri", {
    classifiesRisk: true,
    occupations: ["nurse"],
    destinations: ["cli", "cur"],
    mostCommon: "cli",
    averageTimeMin: 5,
  });
  const clinic = setup("cli", { channels: FORWARD_ONLY, prefix: null, averageTimeMin: 12 });
  const dressing = setup("cur");

  it("abre a fila de entrada e as internas para onde ela manda; a de sessão própria fica de fora", () => {
    expect(sessionPath("tri", [dressing, clinic, triage])).toEqual([
      { id: "tri", classifiesRisk: true, next: "cli", destinations: ["cli"], initialTimeMin: 5 },
      { id: "cli", classifiesRisk: false, next: null, destinations: [], initialTimeMin: 12 },
    ]);
  });

  it("os destinos de cada fila nesta sessão são os do caminho, na ordem da fila", () => {
    const toCur = setup("cur2", { channels: FORWARD_ONLY, prefix: null });
    const t = { ...triage, destinations: ["cur", "cur2", "cli"] };
    expect(sessionPath("tri", [t, clinic, dressing, toCur])[0]?.destinations).toEqual(["cur2", "cli"]);
  });

  it("a mais comum fora do caminho (sessão própria) não é a próxima nesta sessão", () => {
    const toDressing = { ...triage, mostCommon: "cur" };
    expect(sessionPath("tri", [toDressing, clinic, dressing])[0]).toMatchObject({ id: "tri", next: null });
  });

  it("segue as internas encadeadas, sem repetir nem andar em círculo", () => {
    const a = setup("a", { destinations: ["b"], mostCommon: "b" });
    const b = setup("b", { channels: FORWARD_ONLY, prefix: null, destinations: ["c", "a"], mostCommon: "c" });
    const c = setup("c", { channels: FORWARD_ONLY, prefix: null, destinations: ["b"], mostCommon: "b" });
    expect(sessionPath("a", [a, b, c]).map((q) => [q.id, q.next])).toEqual([
      ["a", "b"],
      ["b", "c"],
      ["c", "b"],
    ]);
  });

  it("a fila de entrada precisa existir e não ser interna", () => {
    expect(() => sessionPath("x", [triage])).toThrow();
    expect(() => sessionPath("cli", [triage, clinic])).toThrow();
  });
});
