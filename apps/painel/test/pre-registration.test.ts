import { describe, expect, it } from "vitest";
import { checkedText, preRegistrationFacts } from "@/lib/pre-registration";

const address = { postalCode: "01001000", street: "Rua A", number: "10", complement: null, neighborhood: "Centro" };

describe("pré-cadastro na recepção (RN-PRE-03)", () => {
  it("mostra os dados formatados; o Cartão SUS só quando informado", () => {
    const d = { birthDate: "1990-05-01", cpf: "52998224725", phone: "11987654321", address, susCard: null };
    expect(preRegistrationFacts(d)).toEqual([
      ["Nascimento", "01/05/1990"],
      ["CPF", "529.982.247-25"],
      ["Telefone", "(11) 98765-4321"],
      ["Endereço", "Rua A, 10. Centro, CEP 01001-000"],
    ]);
    expect(preRegistrationFacts({ ...d, susCard: "700000000000005" }).map(([l]) => l)).toContain("Cartão SUS");
  });

  it("criança sem CPF", () => {
    const d = { birthDate: "2018-03-03", cpf: null, phone: null, address, susCard: null };
    expect(preRegistrationFacts(d).slice(1, 3)).toEqual([
      ["CPF", "Não informado"],
      ["Telefone", "Não informado"],
    ]);
  });

  it("sem endereço fixo", () => {
    const d = { birthDate: "1950-05-05", cpf: null, phone: null, address: null, susCard: null };
    expect(preRegistrationFacts(d).at(-1)).toEqual(["Endereço", "Não informado"]);
  });

  it("depois de conferido, diz o que aconteceu", () => {
    expect(checkedText("sent")).toBeNull();
    expect(checkedText("validated")).toContain("apagada");
    expect(checkedText("validated", true)).not.toContain("foto");
    expect(checkedText("refused", true)).toContain("recepção");
    expect(checkedText("refused")).toContain("enviar de novo");
  });
});
