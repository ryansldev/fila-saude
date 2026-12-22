import {
  type Assignments,
  accessOf,
  canRegister,
  GRANTABLE,
  type GrantablePermission,
  isFixedRole,
  isGrantableRole,
  manageableUnits,
  OCCUPATIONS,
  type Occupation,
  type Permission,
  type RoleGrant,
  type ScopedPermission,
  type StaffRole,
} from "@fila-saude/domain";

export type { Assignments, Occupation, StaffRole };
export { GRANTABLE, isFixedRole, OCCUPATIONS };

export type StaffPerson = Assignments & { id: string; login: string; name: string };

const NO_ACCESS: Assignments = { occupation: null, roles: [] };
export const ALL_OCCUPATIONS = Object.keys(OCCUPATIONS) as Occupation[];

/** Cada permissão que a gestão marca num papel: o nome, o nome curto (cabeçalho da tabela) e o que ela abre. */
export const PERMISSION_TEXT: Record<GrantablePermission, { label: string; short: string; description: string }> = {
  receive_patients: {
    label: "Receber pacientes",
    short: "Receber",
    description: "Conferir documento, marcar presença, incluir no balcão.",
  },
  schedule_waitlist: {
    label: "Agendar da lista de espera",
    short: "Agendar",
    description: "Escolher quem ocupa a vaga. Vê também a resposta sobre autolesão.",
  },
  call_patients: {
    label: "Chamar pacientes",
    short: "Chamar",
    description: "Só nas filas que aceitam a profissão da pessoa.",
  },
  manage_sessions: {
    label: "Abrir e encerrar sessões",
    short: "Sessões",
    description: "Começar e terminar a fila do dia.",
  },
  configure_unit: {
    label: "Configurar filas, salas e TVs",
    short: "Configurar",
    description: "Montar como a unidade funciona.",
  },
  view_metrics: {
    label: "Ver indicadores",
    short: "Indicadores",
    description: "Espera, atendidos e faltas da unidade.",
  },
  manage_team: {
    label: "Cuidar da equipe",
    short: "Equipe",
    description: "Cadastrar pessoas e dar funções na unidade.",
  },
};

const DAY: GrantablePermission[] = ["receive_patients", "schedule_waitlist", "call_patients"];
/** As caixas do painel da função, em dois grupos. */
export const PERMISSION_GROUPS: { title: string; items: GrantablePermission[] }[] = [
  { title: "No dia a dia", items: DAY },
  { title: "Na gestão da unidade", items: GRANTABLE.filter((p) => !DAY.includes(p)) },
];

/** O que não se marca: vem dos papéis fixos do município ou da profissão. */
const OTHER_TEXT: Record<Exclude<Permission, GrantablePermission>, string> = {
  manage_municipality: "Tudo na gestão do município: unidades, equipe, funções e indicadores",
  regulate: "Lançar pacientes da regulação em todas as unidades",
  classify_risk: "Classificar o risco (pela profissão)",
  nursing_answers: "Ver as respostas do questionário (pela profissão)",
  refer_outside: "Encaminhar para UPA ou hospital (pela profissão)",
};
const permissionLabel = (p: Permission) =>
  p in PERMISSION_TEXT ? PERMISSION_TEXT[p as GrantablePermission].label : OTHER_TEXT[p as keyof typeof OTHER_TEXT];
const ORDER: Permission[] = [...GRANTABLE, ...(Object.keys(OTHER_TEXT) as (keyof typeof OTHER_TEXT)[])];

/** O que uma pessoa pode fazer com estes papéis num lugar, em frases, na ordem da tela. */
export function abilities(roleIds: string[], occupation: Occupation | null, roles: StaffRole[]): string[] {
  const access = accessOf({ occupation, roles: roleIds.map((roleId) => ({ roleId, unitId: null })) }, roles);
  return ORDER.filter((p) => access.some((a) => a.permission === p)).map(permissionLabel);
}

/** "Chamar pacientes" sem uma profissão que alguma fila aceite não chama ninguém: o aviso no formulário. */
export function callWarning(roleIds: string[], occupation: Occupation | null, roles: StaffRole[]): string | null {
  const calls = roles.some((r) => roleIds.includes(r.id) && r.permissions.includes("call_patients"));
  if (!calls || (occupation && OCCUPATIONS[occupation].calls)) return null;
  return occupation
    ? "Nenhuma fila aceita esta profissão: a pessoa não chama ninguém."
    : "Sem profissão de saúde, nenhuma fila aceita esta pessoa.";
}

/** Os papéis da pessoa num lugar; `unitId: null` é o município todo. */
export type AccessPlace = { unitId: string | null; roleIds: string[] };
export type AccessDraft = { occupation: Occupation | null; places: AccessPlace[] };

export function accessPlaces(roles: RoleGrant[]): AccessPlace[] {
  const places = new Map<string | null, string[]>();
  for (const { roleId, unitId } of roles) places.set(unitId, [...(places.get(unitId) ?? []), roleId]);
  return [...places].map(([unitId, roleIds]) => ({ unitId, roleIds }));
}

export const toAssignments = (d: AccessDraft): Assignments => ({
  occupation: d.occupation,
  roles: d.places.flatMap((p) => p.roleIds.map((roleId) => ({ roleId, unitId: p.unitId }))),
});

export function draftProblem(d: AccessDraft): string | null {
  if (d.places.length === 0) return "Dê ao menos uma função à pessoa.";
  if (d.places.some((p) => p.roleIds.length === 0))
    return "Marque ao menos uma função em cada lugar, ou tire a pessoa dele.";
  return null;
}

/** RN-PERF-04 na tela: o que quem está logado muda nesta pessoa (`null` = cadastro novo). A API confere de novo. */
export function reach(actor: ScopedPermission[], person: Assignments | null, roles: StaffRole[]) {
  const target = person ?? NO_ACCESS;
  const units = manageableUnits(actor, target, roles);
  const everywhere = units === "all";
  const place = (unitId: string | null) => everywhere || (unitId !== null && units.includes(unitId));
  return {
    place,
    any: everywhere || target.roles.some((g) => place(g.unitId)),
    occupation: target.roles.every((g) => place(g.unitId)),
    remove: canRegister(actor, target, roles),
    /** Os papéis que se pode dar num lugar. */
    options: (unitId: string | null) =>
      roles.filter((r) => isFixedRole(r.id) === (unitId === null) && (everywhere || isGrantableRole(r))),
    /** Onde ainda dá para dar acesso: as unidades que faltam e, para a gestão municipal, o município (`null`). */
    free: (all: string[], used: AccessPlace[]) =>
      [...all, ...(everywhere ? [null] : [])].filter((u) => place(u) && !used.some((p) => p.unitId === u)),
  };
}

/** Até três nomes; com mais, dois e quantos faltam. */
function names(people: { name: string }[]): string {
  const list = people.map((p) => p.name);
  const short = list.length > 3 ? [...list.slice(0, 2), `mais ${list.length - 2} pessoas`] : list;
  return new Intl.ListFormat("pt-BR").format(short);
}

export const holders = <T extends Assignments>(users: T[], roleId: string): T[] =>
  users.filter((u) => u.roles.some((g) => g.roleId === roleId));

/** RN-PERF-06: o aviso antes de excluir: primeiro quem fica sem acesso, depois quem só perde uma parte. */
export function removalText(role: StaffRole, users: StaffPerson[]): string {
  const has = holders(users, role.id);
  if (has.length === 0) return "Ninguém tem esta função hoje.";
  const out = has.filter((u) => u.roles.every((g) => g.roleId === role.id));
  const keep = has.filter((u) => !out.includes(u));
  const text: string[] = [];
  if (out.length === 1) text.push(`${names(out)} fica sem usar o painel, porque não tem outra função.`);
  if (out.length > 1) text.push(`${names(out)} ficam sem usar o painel, porque não têm outra função.`);
  if (keep.length === 1) text.push(`${names(keep)} perde as permissões desta função e continua com as outras.`);
  if (keep.length > 1) text.push(`${names(keep)} perdem as permissões desta função e continuam com as outras.`);
  if (role.permissions.includes("call_patients")) text.push("Quem estiver numa sala e não puder mais chamar sai dela.");
  return text.join(" ");
}

export type StaffFilter = { term: string; unit: string; role: string };

/** A lista da equipe em ordem alfabética; unidade e função valem juntas: a função naquela unidade (vazio = todas). */
export function filterStaff<T extends Assignments & { name: string; login: string }>(users: T[], f: StaffFilter): T[] {
  const matches = (g: RoleGrant) => (!f.unit || g.unitId === f.unit) && (!f.role || g.roleId === f.role);
  return searchStaff(users, f.term)
    .filter((u) => (!f.unit && !f.role) || u.roles.some(matches))
    .toSorted((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export const STAFF_PAGE = 20;

/** Um pedaço da lista; a página volta para a última que existe quando a lista encolhe. */
export function staffPage<T>(list: T[], page: number) {
  const last = Math.max(0, Math.ceil(list.length / STAFF_PAGE) - 1);
  const current = Math.min(page, last);
  const from = current * STAFF_PAGE;
  const rows = list.slice(from, from + STAFF_PAGE);
  return { rows, current, last, text: `Mostrando ${from + 1} a ${from + rows.length} de ${list.length}` };
}

const plain = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** A busca da equipe, na hora: pelo nome (sem acento nem maiúscula) ou pelo login. */
export function searchStaff<T extends { name: string; login: string }>(users: T[], term: string): T[] {
  const t = plain(term);
  if (!t) return users;
  return users.filter((u) => plain(u.name).includes(t) || u.login.includes(t));
}

/** As iniciais do avatar: a primeira letra das duas primeiras palavras do nome. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
