import { describe, expect, it } from "vitest";
import { preRegistrationInputSchema, validSusCard } from "../pre-registration";

const address = { postalCode: "01001-000", street: "Rua A", number: "1", neighborhood: "Centro" };
const base = { forWhom: { kind: "me" }, address, susCard: null, photo: "/9j/AAAA" };

describe("pré-cadastro (RN-PRE-01)", () => {
  it("o Cartão SUS é opcional (Lei 14.534/2023); informado, precisa ser válido", () => {
    expect(preRegistrationInputSchema.parse(base).susCard).toBeNull();
    expect(preRegistrationInputSchema.parse({ ...base, susCard: "700 0000 0000 0005" }).susCard).toBe(
      "700000000000005",
    );
    expect(preRegistrationInputSchema.safeParse({ ...base, susCard: "700000000000001" }).success).toBe(false);
  });

  it("confere o dígito do Cartão SUS", () => {
    expect(validSusCard("700000000000005")).toBe(true);
    expect(validSusCard("000000000000000")).toBe(false);
    expect(validSusCard("70000000000000")).toBe(false);
  });

  it("sem endereço ou sem foto não passa", () => {
    expect(preRegistrationInputSchema.safeParse({ ...base, photo: "" }).success).toBe(false);
    expect(preRegistrationInputSchema.safeParse({ ...base, address: undefined }).success).toBe(false);
  });
});
