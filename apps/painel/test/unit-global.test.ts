import { describe, expect, it } from "vitest";
import { addressRows, initialUnit, summaryText } from "@/lib/current-unit";
import { accessInUnit, panelMenu } from "@/lib/navigation";
import { access } from "./access";

describe("a unidade no menu, para o painel inteiro", () => {
  it("escolha inicial: a guardada se ainda valer; senão, a primeira; sem unidades, nenhuma", () => {
    expect(initialUnit("b", ["a", "b"])).toBe("b");
    expect(initialUnit("x", ["a", "b"])).toBe("a");
    expect(initialUnit(null, ["a"])).toBe("a");
    expect(initialUnit(null, [])).toBeNull();
  });

  it("o menu mostra só o que a pessoa pode fazer na unidade escolhida", () => {
    const mine = [...access("reception", "u1"), ...access("scheduler", "u2")];
    const labels = (u: string) => panelMenu(accessInUnit(mine, u)).map((i) => i.label);
    expect(labels("u1")).toEqual(["Atendimentos do dia", "QR de entrada"]);
    expect(labels("u2")).toEqual(["Agendamento"]);
  });

  it("perfil do município (unidade nula) vale em toda unidade", () => {
    const mine = access("sms_management", null);
    expect(accessInUnit(mine, "u9")).toEqual(mine);
    expect(accessInUnit(mine, null)).toEqual(mine);
  });

  it("o que acontece hoje na unidade, em palavras", () => {
    const timeZone = "America/Sao_Paulo";
    expect(summaryText({ open: 2, nextOpening: null }, timeZone)).toBe("2 sessões abertas");
    expect(summaryText({ open: 1, nextOpening: "2026-11-16T16:00:00.000Z" }, timeZone)).toBe("1 sessão aberta");
    expect(summaryText({ open: 0, nextOpening: "2026-11-16T16:00:00.000Z" }, timeZone)).toBe("abre às 13:00");
    expect(summaryText({ open: 0, nextOpening: null }, timeZone)).toBe("nada hoje");
    expect(summaryText(undefined, timeZone)).toBeNull();
  });

  it("endereço em linhas, cada informação no seu lugar", () => {
    expect(
      addressRows({
        street: "Praça da Sé",
        number: "100",
        neighborhood: "Sé",
        postalCode: "01001-000",
        complement: "Bloco B",
      }),
    ).toEqual(["Praça da Sé, 100 (Bloco B)", "Sé", "CEP 01001-000"]);
    expect(
      addressRows({
        street: "Rua A",
        number: "1",
        neighborhood: "Centro",
        postalCode: "01001-000",
        complement: null,
      })[0],
    ).toBe("Rua A, 1");
  });

  it("o CEP sai com hífen (o banco guarda só os dígitos)", () => {
    expect(addressRows({ street: "Rua A", number: "1", neighborhood: "Centro", postalCode: "01310100" })[2]).toBe(
      "CEP 01310-100",
    );
  });
});
