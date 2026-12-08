import { describe, expect, it } from "vitest";
import {
  type Destination,
  defaultDestination,
  destinationLabel,
  destinationOptions,
  forwardBody,
  matchesDestination,
  outcomeText,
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
