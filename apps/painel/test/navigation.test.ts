import { can, PROFILES } from "@fila-saude/domain";
import { FEATURES } from "@fila-saude/schemas/auth";
import { describe, expect, it } from "vitest";
import { hiddenByFlag, MENU_ITEMS, panelMenu, unitForPath } from "@/lib/navigation";

const labels = (profiles: Parameters<typeof panelMenu>[0]) => panelMenu(profiles).map((i) => i.label);

describe("panelMenu", () => {
  it("menu da SMS tem o resumo, unidades e equipe; do gerente da UBS, o resumo, equipe, filas, salas e sessões", () => {
    expect(labels([{ profile: "sms_management", unitId: null }])).toEqual(["Resumo do dia", "Unidades", "Equipe"]);
    expect(labels([{ profile: "unit_manager", unitId: "u1" }])).toEqual([
      "Resumo do dia",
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
      const present = new Set(panelMenu([{ profile, unitId: null }], FEATURES).map((i) => i.href));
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

describe("item atrás de flag por município (AD-096)", () => {
  const sms = [{ profile: "sms_management" as const, unitId: null }];

  it("'Indicadores' só aparece com a flag `indicators` ligada, logo depois do Resumo do dia", () => {
    expect(panelMenu(sms).map((i) => i.label)).not.toContain("Indicadores");
    expect(panelMenu(sms, ["indicators"]).map((i) => i.label)).toEqual([
      "Resumo do dia",
      "Indicadores",
      "Unidades",
      "Equipe",
    ]);
  });

  it("com a flag desligada, a página é 'não encontrada', não 'sem acesso'", () => {
    expect(hiddenByFlag("/indicadores", [])).toBe(true);
    expect(hiddenByFlag("/indicadores", ["indicators"])).toBe(false);
    expect(hiddenByFlag("/resumo", [])).toBe(false);
  });
});
