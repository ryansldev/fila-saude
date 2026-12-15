import { describe, expect, it } from "vitest";
import {
  type Destination,
  defaultDestination,
  destinationLabel,
  destinationOptions,
  forwardBody,
  groupBefore,
  matchesDestination,
  outcomeText,
  placeError,
  placeField,
  whereText,
} from "@/lib/forward";

const d = (queueId: string, name: string, mostCommon = false): Destination => ({ queueId, name, mostCommon });
const ubs = [d("cur", "Curativo"), d("cli", "Consulta clínica", true), d("vac", "Vacina")];
const many = [
  d("cli", "Consulta clínica", true),
  ...[
    "Curativo",
    "Vacina",
    "Cardiologia",
    "Ortopedia",
    "Pediatria",
    "Ginecologia",
    "Dermatologia",
    "Neurologia",
    "Oftalmologia",
    "Psicologia",
    "Nutrição",
    "Fisioterapia",
    "Fonoaudiologia",
    "Serviço social",
    "Coleta",
    "Eletrocardiograma",
    "Raio-X",
    "Odontologia",
  ].map((n) => d(n.toLowerCase(), n)),
];
describe("finalizar encaminhando: os destinos (AD-085)", () => {
  it("já vem marcada a mais comum; sem nenhuma mais comum, não encaminhar; sem destinos, nada", () => {
    expect(defaultDestination(ubs)).toBe("cli");
    expect(defaultDestination([d("cur", "Curativo")])).toBe("end");
    expect(defaultDestination([])).toBeNull();
  });

  it("a lista: a mais comum primeiro, depois a ordem da fila e não encaminhar no fim", () => {
    expect(destinationOptions(ubs)).toEqual(["cli", "cur", "vac", "end"]);
    expect(destinationOptions(many)).toHaveLength(20);
    expect(destinationLabel(ubs, "cur")).toBe("Curativo");
    expect(destinationLabel(ubs, "end")).toBe("Não encaminhar");
  });

  it("a busca ignora acento, maiúscula e espaços; vazia, mostra tudo", () => {
    expect(matchesDestination("Eletrocardiograma", "  CARDIO ")).toBe(true);
    expect(matchesDestination("Nutrição", "nutricao")).toBe(true);
    expect(matchesDestination("Não encaminhar", "nao enc")).toBe(true);
    expect(matchesDestination("Curativo", "xyz")).toBe(false);
    expect(matchesDestination("Curativo", "")).toBe(true);
  });

  it("embaixo do campo, o que acontece com a escolhida", () => {
    expect(whereText(ubs, "cur", "ana souza")).toBe("Ana vai para a fila Curativo na mesma sessão, com a mesma senha.");
    expect(whereText(ubs, "end", "ana souza")).toBe("Ana não vai para outra fila: o atendimento termina aqui.");
  });

  it("o corpo do comando leva o destino (null em não encaminhar); sem destinos, nada", () => {
    expect(forwardBody(ubs, "cur")).toEqual({ destination: "cur" });
    expect(forwardBody(ubs, "end")).toEqual({ destination: null });
    expect(forwardBody([], null)).toEqual({});
  });

  it("depois de finalizar, a faixa diz o que aconteceu", () => {
    const base = { ticket: "T-012", name: "Ana Souza", destinations: ubs };
    expect(outcomeText({ ...base, choice: "cli", color: "Amarelo" })).toBe(
      "T-012 Ana vai para a fila Consulta clínica, com a mesma senha e a cor amarelo.",
    );
    expect(outcomeText({ ...base, choice: "cur", color: null })).toBe(
      "T-012 Ana vai para a fila Curativo, com a mesma senha.",
    );
    expect(outcomeText({ ...base, choice: "end", color: "Verde" })).toBe("T-012 Ana: atendimento terminado aqui.");
    expect(outcomeText({ ...base, destinations: [], choice: null, color: null })).toBeNull();
  });
});

describe("RN-CHAM-04 (AD-088): para fora da unidade, só o médico", () => {
  const options = destinationOptions(ubs, true);

  it("o médico vê os tipos de fora entre as filas da unidade e não encaminhar, com o rótulo de cada grupo", () => {
    expect(options).toEqual([
      "cli",
      "cur",
      "vac",
      "out:upa",
      "out:hospital",
      "out:maternity",
      "out:caps",
      "out:other",
      "out:samu",
      "end",
    ]);
    expect(destinationOptions(ubs)).not.toContain("out:upa");
    expect(groupBefore(options, "cli")).toBe("nesta unidade");
    expect(groupBefore(options, "out:upa")).toBe("fora da unidade");
    expect(groupBefore(options, "cur")).toBeUndefined();
    expect(groupBefore(destinationOptions(ubs), "cli")).toBeUndefined();
    expect(destinationLabel(ubs, "out:hospital")).toBe("Hospital (pronto-socorro)");
  });

  it("na fila sem destino, o médico ainda escolhe (começa em não encaminhar); os outros, nada", () => {
    expect(defaultDestination([], true)).toBe("end");
    expect(defaultDestination([])).toBeNull();
    expect(destinationOptions([], true)[0]).toBe("out:upa");
  });

  it("o nome do local: opcional, obrigatório em outro serviço e nenhum no SAMU", () => {
    expect(placeField("out:hospital")).toEqual({ label: "Para onde, exatamente? (opcional)", required: false });
    expect(placeField("out:other")).toEqual({ label: "Para onde?", required: true });
    expect(placeField("out:samu")).toBeNull();
    expect(placeField("cli")).toBeNull();
    expect(placeError("out:other", "  ")).toBe("Escreva para onde a pessoa vai.");
    expect(placeError("out:hospital", "")).toBeNull();
  });

  it("o corpo leva o tipo e o nome; a faixa e o texto embaixo dizem que sai da fila", () => {
    expect(forwardBody([], "out:hospital", " Trauma ")).toEqual({ outside: { kind: "hospital", place: "Trauma" } });
    expect(forwardBody(ubs, "out:caps", "")).toEqual({ outside: { kind: "caps", place: null } });
    expect(forwardBody([], "end")).toEqual({});
    expect(whereText(ubs, "out:upa", "ana souza")).toBe("Ana sai da fila desta unidade.");
    expect(
      outcomeText({
        ticket: "A-003",
        name: "Ana Souza",
        destinations: [],
        choice: "out:hospital",
        color: null,
        place: "Trauma",
      }),
    ).toBe("A-003 Ana: encaminhamento para Hospital (pronto-socorro), Trauma.");
    expect(outcomeText({ ticket: "A-003", name: "Ana", destinations: [], choice: "out:samu", color: null })).toBe(
      "A-003 Ana: encaminhamento para Remoção pelo SAMU 192.",
    );
  });
});
