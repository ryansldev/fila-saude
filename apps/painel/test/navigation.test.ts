import { can, GRANTABLE } from "@fila-saude/domain";
import { describe, expect, it } from "vitest";
import { MENU_ITEMS, menuStartsCollapsed, panelMenu, unitForPath } from "@/lib/navigation";
import { access } from "./access";

const labels = (mine: Parameters<typeof panelMenu>[0]) => panelMenu(mine).map((i) => i.label);

describe("panelMenu", () => {
  it("menu da SMS tem os indicadores, unidades e equipe; do gerente da UBS, os indicadores, equipe, filas, salas e sessões", () => {
    expect(labels(access("sms_management", null))).toEqual(["Indicadores", "Unidades", "Equipe"]);
    expect(labels(access("unit_manager", "u1"))).toEqual([
      "Indicadores",
      "Equipe",
      "Filas",
      "Salas",
      "Sessões",
      "TVs",
      "Atendimentos do dia",
      "QR de entrada",
    ]);
  });

  it("papéis acumulados somam os itens sem repetir", () => {
    const menu = panelMenu([
      ...access("sms_management", null),
      ...access("unit_manager", "u1"),
      ...access("unit_manager", "u2"),
      ...access("reception", "u1"),
      ...access("care", "u1", "nurse"),
    ]);
    expect(menu.map((i) => i.label)).toEqual([
      "Indicadores",
      "Unidades",
      "Equipe",
      "Filas",
      "Salas",
      "Sessões",
      "TVs",
      "Atendimentos do dia",
      "QR de entrada",
      "Estação",
    ]);
    expect(new Set(menu.map((i) => i.href)).size).toBe(menu.length);
  });

  it("fatia 1: recepção vê a fila; quem atende vê a fila e a estação; sem item, 'Em breve'; sem permissão, vazio", () => {
    expect(labels(access("reception", "u1"))).toEqual(["Atendimentos do dia", "QR de entrada"]);
    expect(labels(access("care", "u1"))).toEqual(["Atendimentos do dia", "Estação"]);
    expect(labels(access("scheduler", "u1"))).toEqual(["Agendamento"]);
    expect(labels(access("sms_regulation", null))).toEqual(["Em breve"]);
    expect(labels([])).toEqual([]);
  });

  it("AD-095: o resumo do dia abre o menu da gestão, no grupo Gestão (o login cai nele)", () => {
    const [first] = panelMenu(access("unit_manager", "u1"));
    expect(first).toEqual({ label: "Indicadores", href: "/indicadores", group: "manager" });
  });

  it("cada item aparece para uma permissão exatamente quando a matriz permite a ação", () => {
    for (const permission of [...GRANTABLE, "manage_municipality"] as const) {
      const present = new Set(panelMenu([{ permission, unitId: null }]).map((i) => i.href));
      for (const item of MENU_ITEMS) {
        expect(present.has(item.href), `${permission} ${item.label}`).toBe(
          item.actions.some((a) => can([permission], a)),
        );
      }
    }
  });
});

describe("página que só vale em outra unidade da pessoa", () => {
  const mine = [...access("unit_manager", "u1"), ...access("reception", "u2")];
  it("troca para a unidade em que a página vale, em vez de mostrar 'Sem acesso'", () => {
    expect(unitForPath("/equipe", mine, ["u2", "u1"], "u2")).toBe("u1");
  });
  it("não troca quando a página já vale aqui ou não vale em nenhuma", () => {
    expect(unitForPath("/atendimentos", mine, ["u1", "u2"], "u2")).toBeNull();
    expect(unitForPath("/agendamento", mine, ["u1", "u2"], "u2")).toBeNull();
  });
});

// Regression: ISSUE-001 — no celular o menu aberto deixava a tela com um terço da largura (/qa, 2026-12-22).
it("o menu começa recolhido no celular; no computador, como a pessoa deixou", () => {
  expect(menuStartsCollapsed(390, null)).toBe(true);
  expect(menuStartsCollapsed(390, "0")).toBe(true);
  expect(menuStartsCollapsed(1280, null)).toBe(false);
  expect(menuStartsCollapsed(1280, "1")).toBe(true);
});
