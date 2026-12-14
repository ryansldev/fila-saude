import { can, PROFILES } from "@fila-saude/domain";
import { describe, expect, it } from "vitest";
import { MENU_ITEMS, panelMenu, unitForPath } from "@/lib/navigation";

const labels = (profiles: Parameters<typeof panelMenu>[0]) => panelMenu(profiles).map((i) => i.label);

describe("panelMenu", () => {
  it("menu da SMS tem o resumo, os indicadores, unidades e equipe; do gerente da UBS, o resumo, os indicadores, equipe, filas, salas e sessões", () => {
    expect(labels([{ profile: "sms_management", unitId: null }])).toEqual([
      "Resumo do dia",
      "Indicadores",
      "Unidades",
      "Equipe",
    ]);
    expect(labels([{ profile: "unit_manager", unitId: "u1" }])).toEqual([
      "Resumo do dia",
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

  it("perfil acumulado soma os itens sem repetir", () => {
    const menu = panelMenu([
      { profile: "sms_management", unitId: null },
      { profile: "unit_manager", unitId: "u1" },
      { profile: "unit_manager", unitId: "u2" },
      { profile: "reception", unitId: "u1" },
      { profile: "nurse", unitId: "u1" },
    ]);
    expect(menu.map((i) => i.label)).toEqual([
      "Resumo do dia",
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

  it("fatia 1: recepção vê a fila; quem atende vê a fila e a estação; sem item, 'Em breve'; sem perfis, vazio", () => {
    expect(labels([{ profile: "reception", unitId: "u1" }])).toEqual(["Atendimentos do dia", "QR de entrada"]);
    expect(labels([{ profile: "care", unitId: "u1" }])).toEqual(["Atendimentos do dia", "Estação"]);
    expect(labels([{ profile: "scheduler", unitId: "u1" }])).toEqual(["Agendamento"]);
    expect(labels([{ profile: "sms_regulation", unitId: null }])).toEqual(["Em breve"]);
    expect(labels([])).toEqual([]);
  });

  it("AD-095: o resumo do dia abre o menu da gestão, no grupo Gestão (o login cai nele)", () => {
    const [first] = panelMenu([{ profile: "unit_manager", unitId: "u1" }]);
    expect(first).toEqual({ label: "Resumo do dia", href: "/resumo", group: "manager" });
  });

  it("paciente não tem menu do painel", () => {
    expect(labels([{ profile: "patient", unitId: null }])).toEqual([]);
  });

  it("cada item aparece para um perfil exatamente quando a matriz permite a ação", () => {
    for (const profile of PROFILES) {
      const present = new Set(panelMenu([{ profile, unitId: null }]).map((i) => i.href));
      for (const item of MENU_ITEMS) {
        expect(present.has(item.href), `${profile} ${item.label}`).toBe(item.actions.some((a) => can([profile], a)));
      }
    }
  });
});

describe("página que só vale em outra unidade da pessoa", () => {
  const profiles = [
    { profile: "unit_manager" as const, unitId: "u1" },
    { profile: "reception" as const, unitId: "u2" },
  ];
  it("troca para a unidade em que a página vale, em vez de mostrar 'Sem acesso'", () => {
    expect(unitForPath("/equipe", profiles, ["u2", "u1"], "u2")).toBe("u1");
  });
  it("não troca quando a página já vale aqui ou não vale em nenhuma", () => {
    expect(unitForPath("/atendimentos", profiles, ["u1", "u2"], "u2")).toBeNull();
    expect(unitForPath("/agendamento", profiles, ["u1", "u2"], "u2")).toBeNull();
  });
});
