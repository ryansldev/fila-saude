import { describe, expect, it } from "vitest";
import {
  type Destination,
  defaultDestination,
  forwardBody,
  hasSearch,
  outcomeText,
  visibleDestinations,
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
const ids = (r: ReturnType<typeof visibleDestinations>) => r.cards.map((c) => c.queueId);

describe("finalizar encaminhando: os destinos (AD-085)", () => {
  it("já vem marcada a mais comum; sem nenhuma mais comum, não encaminhar; sem destinos, nada", () => {
    expect(defaultDestination(ubs)).toBe("cli");
    expect(defaultDestination([d("cur", "Curativo")])).toBe("end");
    expect(defaultDestination([])).toBeNull();
  });

  it("a mais comum primeiro e depois a ordem da fila; não encaminhar sempre aparece sem busca", () => {
    expect(visibleDestinations(ubs, { query: "", limit: 3, pinned: null })).toEqual({
      cards: [ubs[1], ubs[0], ubs[2]],
      showEnd: true,
      rest: 0,
      empty: false,
    });
  });

  it("só 4 cartões; o resto em mais opções, 12 por vez", () => {
    const r = visibleDestinations(many, { query: "", limit: 3, pinned: null });
    expect(ids(r)).toEqual(["cli", "curativo", "vacina"]);
    expect(r.rest).toBe(16);
    const more = visibleDestinations(many, { query: "", limit: 15, pinned: null });
    expect(more.cards).toHaveLength(15);
    expect(more.rest).toBe(4);
    expect(hasSearch(ubs)).toBe(false);
    expect(hasSearch([...ubs, d("x", "X")])).toBe(true);
  });

  it("a busca ignora acento e maiúscula, mostra até 12 e esconde não encaminhar", () => {
    const r = visibleDestinations(many, { query: "  CARDIO ", limit: 3, pinned: null });
    expect(ids(r)).toEqual(["cardiologia", "eletrocardiograma"]);
    expect(r.showEnd).toBe(false);
    expect(ids(visibleDestinations(many, { query: "nutricao", limit: 3, pinned: null }))).toEqual(["nutrição"]);
    expect(visibleDestinations(many, { query: "o", limit: 3, pinned: null }).cards).toHaveLength(12);
    expect(visibleDestinations(many, { query: "xyz", limit: 3, pinned: null })).toMatchObject({
      cards: [],
      empty: true,
    });
  });

  it("o marcado pela busca fica no 3º lugar quando a lista volta a 4 cartões", () => {
    expect(ids(visibleDestinations(many, { query: "", limit: 3, pinned: "cardiologia" }))).toEqual([
      "cli",
      "curativo",
      "cardiologia",
    ]);
    // Já entre os 3 primeiros, não muda a ordem.
    expect(ids(visibleDestinations(many, { query: "", limit: 3, pinned: "curativo" }))).toEqual([
      "cli",
      "curativo",
      "vacina",
    ]);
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
