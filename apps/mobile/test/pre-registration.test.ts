import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import {
  addressErrors,
  EMPTY_ADDRESS,
  preRegistrationBody,
  preRegistrationNeed,
  sentCode,
} from "@/lib/pre-registration";

const form = {
  postalCode: "01001-000",
  street: " Rua A ",
  number: "10",
  complement: "",
  neighborhood: "Centro",
  susCard: "",
};

describe("pré-cadastro no app (RN-PRE-01)", () => {
  it("reconhece a recusa que o pré-cadastro resolve, com a unidade", () => {
    const data = { unitId: "u1" };
    expect(preRegistrationNeed(new ApiError(409, "pre_registration_required", "", data))).toEqual({
      kind: "pre_registration_required",
      unitId: "u1",
    });
    expect(preRegistrationNeed(new ApiError(409, "linked_only", "", data))?.kind).toBe("linked_only");
    expect(preRegistrationNeed(new ApiError(409, "duplicate", "", data))).toBeNull();
    expect(preRegistrationNeed(new Error("x"))).toBeNull();
  });

  it("pede o endereço; o Cartão SUS é opcional, mas se vier precisa ser válido", () => {
    expect(Object.keys(addressErrors(EMPTY_ADDRESS))).toEqual(["postalCode", "street", "number", "neighborhood"]);
    expect(addressErrors(form)).toEqual({});
    expect(addressErrors({ ...form, susCard: "123" }).susCard).toContain("não é obrigatório");
    expect(addressErrors({ ...form, susCard: "700 0000 0000 0005" })).toEqual({});
  });

  it("quem já enviou e espera a conferência recebe o ID de volta, sem fotografar de novo", () => {
    const p = { unitId: "u1", unit: "UBS", person: "Ana Lima", birthDate: "1990-01-01", state: "sent" as const };
    const list = [
      { ...p, forMe: true, code: "AAAAAA" },
      { ...p, forMe: false, person: "Bia Reis", birthDate: "2018-03-03", code: "BBBBBB" },
      { ...p, unitId: "u2", state: "refused" as const, forMe: true, code: "CCCCCC" },
    ];
    expect(sentCode(list, "u1", null)).toBe("AAAAAA");
    expect(sentCode(list, "u1", { name: "bia reis", birthDate: "2018-03-03" })).toBe("BBBBBB");
    expect(sentCode(list, "u1", { name: "Bia Reis", birthDate: "2019-03-03" })).toBeNull();
    expect(sentCode(list, "u2", null)).toBeNull();
  });

  it("monta o envio, sem o prefixo que a câmera da web põe na foto", () => {
    expect(preRegistrationBody({ kind: "me" }, form, "data:image/jpeg;base64,/9j/AA")).toEqual({
      forWhom: { kind: "me" },
      address: {
        postalCode: "01001000",
        street: "Rua A",
        number: "10",
        complement: null,
        neighborhood: "Centro",
      },
      susCard: null,
      photo: "/9j/AA",
    });
  });
});
