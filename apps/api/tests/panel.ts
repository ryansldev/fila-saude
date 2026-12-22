import { type Assignments, type Occupation, READY_ROLES, type ReadyRole } from "@fila-saude/domain";
import orchestrator from "tests/orchestrator";

// Acessos prontos para os testes (RN-PERF-04), com os papéis que todo município tem.
export const grant = (role: ReadyRole, unitId: string | null) => ({ roleId: READY_ROLES[role].id, unitId });
export const sms = (): Assignments => ({ occupation: null, roles: [grant("sms_management", null)] });
export const unitManagerRoles = (unitId: string): Assignments => ({
  occupation: null,
  roles: [grant("unit_manager", unitId)],
});
/** Quem trabalha na unidade: a recepção, ou uma profissão com Atendimento; `roles` são os papéis a mais. */
export const occupation = (unitId: string, o: Occupation | "reception", ...roles: ReadyRole[]): Assignments => ({
  occupation: o === "reception" ? null : o,
  roles: [o === "reception" ? "reception" : "care", ...roles].map((r) => grant(r as ReadyRole, unitId)),
});

export const UNIT = {
  name: "UBS Centro",
  kind: "ubs",
  address: { postalCode: "01001-000", street: "Praça da Sé", number: "100", complement: null, neighborhood: "Sé" },
  cnes: null,
  lat: -23.5,
  lng: -46.6,
  timeZone: "America/Sao_Paulo",
  time: { "1": [{ opens: "07:00", closes: "17:00" }] },
};

// Município com gestor logado e uma unidade criada pela rota. Sem exigir pré-cadastro (o padrão exige, AD-053), que tem
// os próprios testes: os outros entram na fila direto.
export async function municipalityWithUnit() {
  const { slug } = await orchestrator.createMunicipality();
  const manager = await orchestrator.loginManager(slug);
  const r = await orchestrator.panelRequest(slug, "POST", "/v1/panel/units", {
    cookie: manager,
    body: { ...UNIT, config: { requiresPreRegistration: false } },
  });
  if (r.status !== 201) throw new Error(`unidade: ${r.status} ${JSON.stringify(r.body)}`);
  return { slug, manager, unitId: r.body.id as string };
}

// Usuário criado pelo gestor pela rota e já logado.
export async function loggedInUser(slug: string, manager: string, login: string, assignments: Assignments) {
  const password = "senha-forte-1";
  const r = await orchestrator.panelRequest(slug, "POST", "/v1/panel/users", {
    cookie: manager,
    body: { login, name: login, password, ...assignments },
  });
  if (r.status !== 201) throw new Error(`usuário ${login}: ${r.status} ${JSON.stringify(r.body)}`);
  return { id: r.body.id as string, cookie: await orchestrator.loginStaff(slug, login, password) };
}
