import { describe, expect, it } from "vitest";
import {
  changedFields,
  draftFromQueue,
  duplicateDraft,
  EMPTY_DRAFT,
  type QueueDraft,
  queueBody,
  queueGroups,
  queuePath,
  STEPS_LABEL,
  steps,
  TEMPLATES,
} from "@/lib/forms/queue";

const draft = (p: Partial<QueueDraft> = {}): QueueDraft => ({ ...EMPTY_DRAFT, ...p });

describe("criar a fila, uma pergunta por tela (AD-085)", () => {
  it("nova fila começa pelos modelos; editar e duplicar, pelo resumo", () => {
    expect(steps(draft({ channels: ["app", "desk"] }), "new")).toEqual([
      "start",
      "name",
      "channels",
      "release",
      "prefix",
      "risk",
      "occupations",
      "destinations",
      "time",
      "summary",
    ]);
    expect(steps(draft(), "edit")[0]).toBe("name");
  });

  it("um caminho só não pergunta o prazo; a fila interna não tem letra; com classificação, quem atende é fixo", () => {
    const internal = steps(draft({ channels: ["forward"] }), "new");
    expect(internal).not.toContain("release");
    expect(internal).not.toContain("prefix");
    expect(steps(draft({ channels: ["desk"], classifiesRisk: true }), "new")).not.toContain("occupations");
  });

  it("os modelos: Triagem classifica e só o enfermeiro atende; Consulta clínica é interna", () => {
    expect(TEMPLATES.map((t) => t.name)).toEqual(["Triagem", "Consulta clínica", "Curativo", "Vacina"]);
    expect(TEMPLATES[0]?.draft).toMatchObject({ classifiesRisk: true, occupations: ["nurse"], prefix: "T" });
    expect(TEMPLATES[1]?.draft).toMatchObject({ channels: ["forward"], prefix: "" });
    expect(STEPS_LABEL.summary).toBe("Tudo certo?");
  });

  it("o corpo enviado: app com requisição vira o canal próprio, a interna vai sem letra, termina aqui sem destino", () => {
    const body = queueBody(
      draft({
        name: " Raio-X ",
        description: " ",
        channels: ["app", "desk"],
        appReferral: true,
        release: { desk: "24h" },
        prefix: "rx",
        occupations: ["physician"],
        ends: false,
        destinations: ["d1", "d2"],
        mostCommon: "d2",
        averageTimeMin: 12,
      }),
    );
    expect(body).toEqual({
      name: "Raio-X",
      description: null,
      prefix: "RX",
      channels: [
        { channel: "app_referral", releaseBefore: "opening" },
        { channel: "desk", releaseBefore: "24h" },
      ],
      classifiesRisk: false,
      occupations: ["physician"],
      destinations: ["d1", "d2"],
      mostCommon: "d2",
      averageTimeMin: 12,
    });
    const internal = queueBody(
      draft({ name: "C", channels: ["forward"], prefix: "C", ends: true, destinations: ["x"] }),
    );
    expect(internal).toMatchObject({ prefix: null, destinations: [], mostCommon: null });
    // Com classificação de risco, só o enfermeiro; um destino só já vem marcado.
    expect(
      queueBody(draft({ classifiesRisk: true, occupations: ["physician"], ends: false, destinations: ["d"] })),
    ).toMatchObject({ occupations: ["nurse"], mostCommon: "d" });
  });

  it("editar parte da fila salva; o que mudou ganha a pílula e conta no botão", () => {
    const q = {
      id: "q1",
      name: "Triagem",
      description: null,
      prefix: "T",
      channels: [
        { channel: "app_referral" as const, releaseBefore: "3d" as const },
        { channel: "desk" as const, releaseBefore: "opening" as const },
      ],
      classifiesRisk: true,
      occupations: ["nurse" as const],
      destinations: ["c"],
      mostCommon: "c",
      averageTimeMin: 5,
    };
    const initial = draftFromQueue(q);
    expect(initial).toMatchObject({
      channels: ["app", "desk"],
      appReferral: true,
      release: { app: "3d" },
      ends: false,
    });
    expect(queueBody(initial)).toEqual({ ...q, id: undefined, description: null });
    expect(changedFields(initial, { ...initial, averageTimeMin: 7, name: "Acolhimento" })).toEqual(["name", "time"]);
    expect(duplicateDraft(q)).toMatchObject({ name: "Triagem (cópia)", prefix: "" });
  });
});

describe("a lista de filas", () => {
  const queue = (id: string, channels: ("app" | "desk" | "forward")[], destinations: string[] = []) => ({
    id,
    name: id.toUpperCase(),
    channels: channels.map((channel) => ({ channel, releaseBefore: "opening" as const })),
    destinations,
    mostCommon: null as string | null,
  });
  const triage = { ...queue("triage", ["app", "desk"], ["dressing", "consult"]), mostCommon: "consult" };
  const dressing = queue("dressing", ["app", "forward"]);
  const consult = queue("consult", ["forward"]);
  const lost = queue("lost", ["forward"]);
  const all = [consult, triage, lost, dressing];

  it("separa por onde a pessoa entra das que só recebem de outra fila, na ordem em que vieram", () => {
    const g = queueGroups(all);
    expect(g.entry.map((q) => q.id)).toEqual(["triage", "dressing"]);
    expect(g.internal.map((q) => q.id)).toEqual(["consult", "lost"]);
  });

  it("mostra quem encaminha e para onde vai, com a mais comum primeiro", () => {
    expect(queuePath(consult, all).from).toEqual(["TRIAGE"]);
    expect(queuePath(triage, all).to.map((d) => [d.name, d.mostCommon])).toEqual([
      ["CONSULT", true],
      ["DRESSING", false],
    ]);
  });

  it("avisa só quando a fila espera encaminhamento e ninguém encaminha", () => {
    expect(queuePath(lost, all).unreachable).toBe(true);
    expect(queuePath(consult, all).unreachable).toBe(false);
    expect(queuePath(triage, all).unreachable).toBe(false);
  });
});
