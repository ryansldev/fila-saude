import { centralTrustedOrigins } from "infra/auth/origins";
import { describe, expect, it } from "vitest";

describe("origens confiáveis do login do paciente", () => {
  it("prévia web do app (dev): a origem do app entra quando configurada; sem ela, nenhuma", () => {
    expect(centralTrustedOrigins("http://localhost:8081")).toEqual(["http://localhost:8081"]);
    expect(centralTrustedOrigins(undefined)).toEqual([]);
  });
});
