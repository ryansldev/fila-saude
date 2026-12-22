import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IndicatorsView } from "@/app/(panel)/indicadores/indicators-view";
import type { Api } from "@/lib/api";
import { ApiProvider } from "@/lib/api-context";
import { access } from "./access";

const search = { value: "" };
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search.value),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/indicadores",
}));

afterEach(() => {
  cleanup();
  search.value = "";
  try {
    localStorage.clear();
  } catch {}
});

const UNIT = { id: "6f1c1f0e-8f0a-4b5e-9d0e-1c2b3a4d5e61", name: "UBS Centro", timeZone: "America/Sao_Paulo" };
const ME = {
  id: "g",
  name: "Gerente",
  login: "gerente",
  occupation: null,
  roles: [],
  permissions: access("unit_manager", UNIT.id),
};
const people = (p: Partial<Record<string, number>> = {}) => ({
  entered: 0,
  attended: 0,
  noShows: 0,
  cancelled: 0,
  reassigned: 0,
  otherExits: 0,
  inQueue: 0,
  viaApp: 0,
  ...p,
});
const tally = (p: Partial<Record<string, number>>, averageMin: number | null) => ({
  people: people(p),
  wait: { averageMin, calledFromHome: 0 },
});

function show(indicators: unknown, units: unknown = [UNIT]) {
  const paths: string[] = [];
  const get = (async (path: string) => {
    paths.push(path);
    if (path === "/v1/panel/me") return ME;
    if (path === "/v1/panel/units") {
      if (units instanceof Error) throw units;
      return units;
    }
    return indicators;
  }) as Api["get"];
  const nothing = async () => undefined as never;
  render(
    <ApiProvider api={{ get, post: nothing, patch: nothing, put: nothing, del: nothing }}>
      <IndicatorsView />
    </ApiProvider>,
  );
  return paths;
}

const base = {
  from: "2026-12-10",
  to: "2026-12-16",
  previousFrom: "2026-12-03",
  previousTo: "2026-12-09",
  now: null,
  operations: {
    team: { hours: [], arrivals: [], rooms: [], breakMin: 0 },
    system: { comeNow: 0, comeNowInTime: 0, turnLost: 0, recalls: 0, skips: 0, manualMin: 0 },
    slots: { offered: 0, taken: 0 },
    agenda: { queues: [], refusals: 0, askedStillNeed: 0 },
  },
  sections: {
    demand: { hours: [], cells: [], peak: null },
    services: [],
    who: {
      risk: { emergency: 0, very_urgent: 0, urgent: 0, attention: 0, routine: 0 },
      legalPriority: 0,
      urgencyConfirmed: 0,
      withPerson: 0,
      ages: { "0–11": 0, "12–17": 0, "18–39": 0, "40–59": 0, "60+": 0 },
      returning: 0,
    },
    referredOutside: { upa: 0, hospital: 0, maternity: 0, caps: 0, other: 0, samu: 0 },
    advance: { sameDay: 0, oneDay: 0, twoToThree: 0, fourOrMore: 0 },
  },
};

describe("Indicadores da unidade num período (IND-01)", () => {
  it("abre nos últimos 7 dias da unidade e mostra os 4 números com a variação no sentido certo", async () => {
    const paths = show({
      ...base,
      bucket: "day",
      current: tally({ entered: 20, attended: 15, cancelled: 2, noShows: 1 }, 18),
      previous: tally({ entered: 20, attended: 10, cancelled: 2, noShows: 3 }, 12),
      series: [],
    });
    expect(await screen.findByText("Mostrando: UBS Centro.")).toBeDefined();
    expect(await screen.findByText("+6 min")).toBeDefined();
    expect(paths.some((p) => /\/units\/.+\/indicators\?from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$/.test(p))).toBe(
      true,
    );
    expect(screen.getByText("+50%").className).toContain("success");
    expect(screen.getByText("+6 min").className).toContain("danger");
    expect(screen.getByText("igual")).toBeDefined(); // desistência: 10% e 10%
    expect(screen.getByText("−10 p.p.").className).toContain("success"); // faltas: 15% → 5%
  });

  it("período sem ninguém: atendidos 0 e o resto sem medida, sem variação", async () => {
    show({
      ...base,
      bucket: "day",
      current: tally({}, null),
      previous: tally({}, null),
      series: [],
      sections: base.sections,
    });
    const cards = within(await screen.findByRole("region", { name: "Números do período" }));
    expect(cards.getAllByText("sem medida")).toHaveLength(3);
    expect(cards.getByText("0")).toBeDefined();
    expect(cards.queryByText(/min$|%$|p\.p\.$/)).toBeNull();
  });

  it("o atalho do endereço vale: 'Hoje' pede um dia só", async () => {
    search.value = "periodo=hoje";
    const paths = show({
      ...base,
      bucket: "hour",
      current: tally({}, null),
      previous: tally({}, null),
      series: [],
      sections: base.sections,
    });
    await screen.findByText("Mostrando: UBS Centro.");
    await screen.findAllByText("sem medida");
    const asked = paths.find((p) => p.includes("/indicators?"));
    const [, from, to] = asked?.match(/from=([\d-]+)&to=([\d-]+)/) ?? [];
    expect(from).toBe(to);
  });

  it("as unidades não carregam: o aviso com 'Tentar de novo', não o carregando para sempre", async () => {
    show({}, new Error("rede"));
    expect(await screen.findByText("Não foi possível carregar as unidades.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeDefined();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("nenhuma unidade com os indicadores para a pessoa: diz isso, sem carregar", async () => {
    show({}, []);
    expect(await screen.findByText("Nenhuma unidade com indicadores para você.")).toBeDefined();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
