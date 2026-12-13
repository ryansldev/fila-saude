import { describe, expect, it } from "vitest";
import { SITE_WAITLIST_ROLES, siteWaitlistErrors, siteWaitlistSignupSchema } from "../site-waitlist";

const valid = {
  name: "Ana Souza",
  role: "health_secretary",
  city: "Areial, PB",
  email: "ana@prefeitura.gov.br",
};

describe("lista de espera do site (siteWaitlist): inscrição de quem decide pela saúde do município", () => {
  it("aceita a inscrição sem WhatsApp e tira os espaços das pontas", () => {
    const parsed = siteWaitlistSignupSchema.parse({
      ...valid,
      name: "  Ana Souza ",
      email: " Ana@Prefeitura.gov.br ",
    });
    expect(parsed).toEqual({ ...valid, email: "ana@prefeitura.gov.br" });
  });

  it("guarda o WhatsApp quando vem, e trata o vazio como sem WhatsApp", () => {
    expect(siteWaitlistSignupSchema.parse({ ...valid, phone: "(83) 99999-0000" }).phone).toBe("(83) 99999-0000");
    expect(siteWaitlistSignupSchema.parse({ ...valid, phone: "  " }).phone).toBeUndefined();
  });

  it("os cargos são os da gestão de saúde, na ordem do formulário", () => {
    expect(SITE_WAITLIST_ROLES.map((r) => r.value)).toEqual([
      "health_secretary",
      "primary_care_coordination",
      "unit_management",
      "other_management",
    ]);
    expect(SITE_WAITLIST_ROLES[2]?.label).toBe("direção ou coordenação de unidade");
  });

  it("recusa cargo fora da lista", () => {
    expect(siteWaitlistSignupSchema.safeParse({ ...valid, role: "patient" }).success).toBe(false);
  });

  it("aponta cada campo obrigatório que falta, com a mensagem do campo", () => {
    expect(siteWaitlistErrors({})).toEqual({
      name: "Escreva o seu nome.",
      role: "Escolha o seu cargo.",
      city: "Escreva o município e a UF, por exemplo Areial, PB.",
      email: "Escreva um e-mail válido, por exemplo ana@prefeitura.gov.br.",
    });
  });

  it("recusa e-mail inválido e devolve sem erros quando tudo está certo", () => {
    expect(siteWaitlistErrors({ ...valid, email: "ana@" })).toEqual({
      email: "Escreva um e-mail válido, por exemplo ana@prefeitura.gov.br.",
    });
    expect(siteWaitlistErrors(valid)).toEqual({});
  });

  it("limita o tamanho de cada campo", () => {
    expect(siteWaitlistErrors({ ...valid, name: "a".repeat(121) })).toHaveProperty("name");
    expect(siteWaitlistErrors({ ...valid, city: "a".repeat(121) })).toHaveProperty("city");
    expect(siteWaitlistErrors({ ...valid, phone: "9".repeat(31) })).toHaveProperty("phone");
  });
});
