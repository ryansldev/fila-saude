import {
  type Answers,
  type Assignments,
  type Entry,
  instantToLocal,
  localToInstant,
  OCCUPATIONS,
  type Occupation,
  ROLES,
  type Role,
} from "@fila-saude/domain";
import type { QueueInput } from "@fila-saude/schemas/queues";
import type { SpecialDate, UnitInput } from "@fila-saude/schemas/unit";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { authCentral } from "infra/auth/central";
import { createQueue } from "infra/config/queues";
import { createRoom } from "infra/config/rooms";
import { createSession } from "infra/config/sessions";
import { createUnit } from "infra/config/units";
import { createUser } from "infra/config/users";
import type { Db } from "infra/database";
import { patient } from "infra/database/central/schema/auth";
import { schemaMunicipal, type TenantDb } from "infra/database/tenants";
import env from "infra/env";
import { type ActionContext, runAction, userContext } from "infra/panel/action";
import { panelOrigin } from "infra/panel/origin";
import { type InformedPerson, joinWaitlist } from "infra/queue/entries";
import { allocateSession } from "infra/queue/scheduling";
import { signUp } from "infra/queue/sign-up";
import { createTenant } from "infra/tenant/create";
import { dropTenant } from "infra/tenant/drop";
import { databaseForSlug } from "infra/tenant/slug";
import { Pool } from "pg";
import { simulateHistory } from "./history";
import { simulateYesterday } from "./yesterday";

export const EXAMPLE_PASSWORD = "exemplo123";
const TIME_ZONE = "America/Sao_Paulo";

export type ExampleSummary = {
  panel: string;
  users: { id: string; role: string; login: string; password: string }[];
  patients: { name: string; cpf: string; password: string }[];
  sessions: { queue: string; visibility: "public" | "private"; localStart: string }[];
};

const PATIENTS = [
  { name: "Ana Souza", cpf: "52998224725", birthDate: "1958-04-02", email: "ana.souza@exemplo.com.br", groups: [] },
  { name: "Bruno Lima", cpf: "11144477735", birthDate: "1992-08-15", email: "bruno.lima@exemplo.com.br", groups: [] },
  {
    name: "Carla Dias",
    cpf: "39053344705",
    birthDate: "1996-01-20",
    email: "carla.dias@exemplo.com.br",
    groups: ["pregnant"],
  },
  // Só no Acolhimento de agora: com seis inscritos, duas salas de acolhimento chamam e encaminham ao mesmo tempo.
  {
    name: "Daniel Rocha",
    cpf: "28374615982",
    birthDate: "1984-03-11",
    email: "daniel.rocha@exemplo.com.br",
    groups: [],
  },
  { name: "Elisa Moura", cpf: "61405827335", birthDate: "2001-09-27", email: "elisa.moura@exemplo.com.br", groups: [] },
  { name: "Fábio Nunes", cpf: "90735246874", birthDate: "1969-12-05", email: "fabio.nunes@exemplo.com.br", groups: [] },
] as const;

export const EXAMPLE_CPFS = PATIENTS.map((p) => p.cpf);

const answers = (groups: readonly string[]): Answers =>
  ({ alarms: [], reason: "follow_up", severity: null, conditions: [], groups }) as unknown as Answers;

// "Amanhã" = dia seguinte ao de `agora` no fuso da unidade; `dias` à frente, para outras datas.
function tomorrow(now: number, hour: string, days = 1): { instant: number; local: string } {
  const today = instantToLocal(now, TIME_ZONE).slice(0, 10);
  const [a, m, d] = today.split("-").map(Number) as [number, number, number];
  const day = new Date(Date.UTC(a, m - 1, d + days)).toISOString().slice(0, 10);
  const local = `${day}T${hour}`;
  return { instant: localToInstant(local, TIME_ZONE), local };
}

// Hora cheia de `agora` no fuso da unidade (sessão "de agora" da fatia 1).
function fullHour(now: number): { instant: number; local: string } {
  const local = `${instantToLocal(now, TIME_ZONE).slice(0, 13)}:00`;
  return { instant: localToInstant(local, TIME_ZONE), local };
}

// PD-40: cadastro pelo handler real do better-auth central, com o e-mail já confirmado.
async function registerPatient(central: Db, p: (typeof PATIENTS)[number]): Promise<string> {
  const answer = await authCentral.handler(
    new Request(`${env.CENTRAL_URL}/v1/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: env.CENTRAL_URL },
      body: JSON.stringify({
        cpf: p.cpf,
        name: p.name,
        email: p.email,
        phone: "11987654321",
        birthDate: p.birthDate,
        password: EXAMPLE_PASSWORD,
      }),
    }),
  );
  if (answer.status !== 200) throw new Error(`cadastro de ${p.name}: ${answer.status} ${await answer.text()}`);
  const { user } = (await answer.json()) as { user: { id: string } };
  await central.update(patient).set({ emailVerified: true }).where(eq(patient.id, user.id));
  return user.id;
}

// PD-40 / PD-41: o município de exemplo, cada passo pela função de serviço e por quem faz aquilo no produto
// (a SMS cria a unidade, a regulação e o gerente; o gerente cadastra a equipe e configura a UBS).
export async function seedExample(deps: {
  central: Db;
  template: string;
  now: number;
  slug?: string;
}): Promise<ExampleSummary> {
  const slug = deps.slug ?? "exemplo";
  const { central, template, now } = deps;

  await central.delete(patient).where(inArray(patient.cpf, EXAMPLE_CPFS));
  await dropTenant(slug, { central });
  const { managerId } = await createTenant(
    {
      slug,
      name: "Município Exemplo",
      uf: "SP",
      manager: { login: "gestor", name: "Gestora Exemplo", password: EXAMPLE_PASSWORD },
    },
    { central, template },
  );
  if (!managerId) throw new Error("gestor não criado");

  const pool = new Pool({ connectionString: template.replace("{database}", databaseForSlug(slug)), max: 2 });
  pool.on("error", () => {});
  const db = drizzle(pool, { schema: schemaMunicipal }) as TenantDb;
  try {
    // Como gestor: a unidade e os usuários.
    const asManager = await userContext(db, managerId, now);
    const ubs = await createUnit(asManager, {
      name: "UBS Centro",
      kind: "ubs",
      cnes: null,
      address: {
        postalCode: "01001000",
        street: "Rua das Flores",
        number: "100",
        complement: null,
        neighborhood: "Centro",
      },
      lat: -23.5505,
      lng: -46.6333,
      timeZone: TIME_ZONE,
      // O padrão da UBS (7h às 12h e 13h às 17h) e os feriados, que repetem todo ano.
      specialDates: [
        { name: "Natal", start: "2026-12-25T00:00", end: "2026-12-26T00:00", open: false, repeat: "yearly" },
        { name: "Ano-Novo", start: "2027-01-01T00:00", end: "2027-01-02T00:00", open: false, repeat: "yearly" },
      ],
      config: {},
    });
    // Unidades vizinhas, para o mapa e a lista "perto de você" do app (tela 5); sem sessões.
    const neighbors: {
      name: string;
      kind: "ubs" | "polyclinic";
      street: string;
      number: string;
      neighborhood: string;
      lat: number;
      lng: number;
      specialDates?: SpecialDate[];
    }[] = [
      {
        name: "UBS Vila Nova",
        kind: "ubs",
        street: "Rua Augusta",
        number: "850",
        neighborhood: "Consolação",
        lat: -23.5531,
        lng: -46.6528,
        // O plantão de UBS é um horário a mais dentro do dia (07/11/2026 é um sábado).
        specialDates: [
          {
            name: "Plantão de sábado",
            start: "2026-11-07T08:00",
            end: "2026-11-07T12:00",
            open: true,
            repeat: "weekly",
          },
        ],
      },
      {
        name: "UBS Jardim das Flores",
        kind: "ubs",
        street: "Rua Vergueiro",
        number: "1200",
        neighborhood: "Liberdade",
        lat: -23.5647,
        lng: -46.6383,
      },
      {
        name: "Policlínica Sul",
        kind: "polyclinic",
        street: "Avenida Paulista",
        number: "2000",
        neighborhood: "Bela Vista",
        lat: -23.5613,
        lng: -46.6565,
      },
    ];
    for (const v of neighbors) {
      await createUnit(asManager, {
        name: v.name,
        kind: v.kind,
        cnes: null,
        address: {
          postalCode: "01310100",
          street: v.street,
          number: v.number,
          complement: null,
          neighborhood: v.neighborhood,
        },
        lat: v.lat,
        lng: v.lng,
        timeZone: TIME_ZONE,
        time: Object.fromEntries(["1", "2", "3", "4", "5"].map((d) => [d, [{ opens: "07:00", closes: "17:00" }]])),
        specialDates: v.specialDates ?? [],
        config: {},
      });
    }
    const mixedUnit = (name: string, street: string, lat: number, lng: number, hours: Partial<UnitInput>) =>
      createUnit(asManager, {
        name,
        kind: "mixed",
        cnes: null,
        address: { postalCode: "01310100", street, number: "300", complement: null, neighborhood: "Centro" },
        lat,
        lng,
        timeZone: TIME_ZONE,
        config: {},
        ...hours,
      });
    // A unidade mista nasce aberta 24 h; o pronto atendimento dela tem sessão de agora (abaixo).
    const saoJose = await mixedUnit("Unidade Mista São José", "Rua da Consolação", -23.5489, -46.6455, {});
    // No modelo do parceiro: atenção básica de dia e o plantão no fim de semana (06/11/2026 é uma sexta).
    await mixedUnit("Unidade Mista Santa Luzia", "Rua Teodoro Sampaio", -23.5582, -46.6789, {
      time: Object.fromEntries(["1", "2", "3", "4", "5"].map((d) => [d, [{ opens: "07:00", closes: "19:00" }]])),
      specialDates: [
        { name: "Plantão", start: "2026-11-06T19:00", end: "2026-11-09T07:00", open: true, repeat: "weekly" },
      ],
    });
    const users: ExampleSummary["users"] = [
      { id: managerId, role: ROLES.sms_management.label, login: "gestor", password: EXAMPLE_PASSWORD },
    ];
    const register = async (ctx: ActionContext, login: string, name: string, role: string, a: Assignments) => {
      const u = await createUser(ctx, { login, name, password: EXAMPLE_PASSWORD, ...a });
      users.push({ id: u.id, role, login, password: EXAMPLE_PASSWORD });
      return u.id;
    };
    const only = (role: Role, unitId: string | null): Assignments => ({
      unitLinks: [],
      roles: [{ role, unitId }],
    });
    const occupation = (o: Occupation, ...roles: Role[]): Assignments => ({
      unitLinks: [{ unitId: ubs.id, occupation: o }],
      roles: roles.map((role) => ({ role, unitId: ubs.id })),
    });

    // A SMS cadastra a regulação e o gerente da UBS (RN-PERF-04).
    await register(
      asManager,
      "regulacao",
      "Regulação Exemplo",
      ROLES.sms_regulation.label,
      only("sms_regulation", null),
    );
    const unitManagerId = await register(
      asManager,
      "gerente",
      "Gerente Exemplo",
      ROLES.unit_manager.label,
      // Gerencia também a Unidade Mista São José, para montar o pronto atendimento dela.
      {
        unitLinks: [],
        roles: [
          { role: "unit_manager", unitId: ubs.id },
          { role: "unit_manager", unitId: saoJose.id },
        ],
      },
    );

    // O gerente cadastra a equipe da própria unidade.
    const asUnitManager = await userContext(db, unitManagerId, now);
    const staff: [string, string, Occupation, Role[]][] = [
      ["recepcao", "Recepção Exemplo", "reception", ["scheduler"]],
      // Duas equipes de Saúde da Família: dois de cada (dá para ver a sala do outro em uso).
      ["enfermeira", "Enfermeira Exemplo", "nurse", []],
      ["enfermeiro", "Enfermeiro Exemplo", "nurse", []],
      ["tecnica", "Técnica de Enfermagem Exemplo", "nursing_technician", []],
      ["medica", "Médica Exemplo", "physician", []],
      ["medico", "Médico Exemplo", "physician", []],
      ["dentista", "Dentista Exemplo", "dentist", []],
    ];
    // A enfermeira e o médico também atendem no pronto atendimento da Unidade Mista São José.
    const urgentCare = new Set(["enfermeira", "medico"]);
    for (const [login, name, o, roles] of staff) {
      const label = [OCCUPATIONS[o].label, ...roles.map((f) => ROLES[f].label)].join(" + ");
      const a = occupation(o, ...roles);
      if (urgentCare.has(login)) a.unitLinks.push({ unitId: saoJose.id, occupation: o });
      await register(asUnitManager, login, name, label, a);
    }
    const idOf = (login: string) => users.find((u) => u.login === login)?.id as string;

    // Como gerente: filas, salas e sessões (AD-085).
    const asAdmin = asUnitManager;
    const appAndDesk = [
      { channel: "app" as const, releaseBefore: "opening" as const },
      { channel: "desk" as const, releaseBefore: "opening" as const },
    ];
    const queueOf = (q: Partial<QueueInput> & Pick<QueueInput, "name" | "occupations" | "averageTimeMin">) =>
      createQueue(asAdmin, ubs.id, {
        description: null,
        prefix: null,
        channels: appAndDesk,
        classifiesRisk: false,
        destinations: [],
        mostCommon: null,
        ...q,
      });
    // O acolhimento com classificação de risco da UBS (Caderno de Atenção Básica 28): a enfermagem escuta, classifica e
    // encaminha para a consulta médica (a mais comum), a de enfermagem ou a medicação, filas internas que abrem junto;
    // ou para o Curativo, que tem sessão própria (transferência, fatia 7); ou só orienta (não encaminhar).
    const forwardOnly = [{ channel: "forward" as const, releaseBefore: "opening" as const }];
    const medical = await queueOf({
      name: "Consulta médica",
      channels: forwardOnly,
      occupations: ["physician"],
      averageTimeMin: 15,
    });
    const nursing = await queueOf({
      name: "Consulta de enfermagem",
      channels: forwardOnly,
      occupations: ["nurse"],
      averageTimeMin: 15,
    });
    const medication = await queueOf({
      name: "Medicação",
      description: "Injeção, nebulização e outros procedimentos prescritos.",
      channels: forwardOnly,
      occupations: ["nurse", "nursing_technician"],
      averageTimeMin: 10,
    });
    const dressings = await queueOf({
      name: "Curativo",
      prefix: "CU",
      occupations: ["nurse", "nursing_technician"],
      averageTimeMin: 10,
    });
    const general = await queueOf({
      name: "Acolhimento",
      description: "Demanda espontânea: a enfermagem escuta, classifica o risco e encaminha.",
      prefix: "A",
      classifiesRisk: true,
      occupations: ["nurse"],
      destinations: [medical.id, nursing.id, medication.id, dressings.id],
      mostCommon: medical.id,
      averageTimeMin: 5,
    });
    const vaccine = await queueOf({
      name: "Vacina",
      prefix: "VA",
      occupations: ["nurse", "nursing_technician"],
      averageTimeMin: 5,
    });
    const dental = await queueOf({ name: "Odontologia", prefix: "O", occupations: ["dentist"], averageTimeMin: 20 });
    const room = (name: string) => createRoom(asAdmin, ubs.id, { name });
    const reception1 = await room("Sala de acolhimento 1");
    const reception2 = await room("Sala de acolhimento 2");
    const office1 = await room("Consultório 1");
    const office2 = await room("Consultório 2");
    const office3 = await room("Consultório 3");
    const procedures = await room("Sala de procedimentos");
    const dressingRoom = await room("Sala de curativo");
    await room("Sala de vacina");
    const dentalOffice = await room("Consultório odontológico");
    const at = (r: { id: string }, q: { id: string }) => ({ roomId: r.id, queueId: q.id });
    // Fatia 1: sessão pública "de agora" (4 h, fora do horário da UBS se for preciso: é para testar a qualquer hora).
    const fromNow = fullHour(now);
    const fourHours = [
      { start: new Date(fromNow.instant).toISOString(), end: new Date(fromNow.instant + 4 * 3600_000).toISOString() },
    ];
    const currentSession = await createSession(asAdmin, ubs.id, {
      queueId: dressings.id,
      bands: fourHours,
      slots: 10,
      visibility: "public",
      waivesPreRegistration: false,
      channelSlots: {},
      professional: null,
      rooms: [at(dressingRoom, dressings)],
    });
    // Fatia 3: Acolhimento "de agora", com o caminho inteiro. Duas salas de acolhimento (as duas enfermeiras) e dois
    // consultórios médicos: dá para fechar um e ver a fila seguir no outro (RN-EST-07).
    const currentGeneralCare = await createSession(asAdmin, ubs.id, {
      queueId: general.id,
      bands: fourHours,
      slots: 12,
      visibility: "public",
      waivesPreRegistration: false,
      channelSlots: {},
      professional: null,
      rooms: [
        at(reception1, general),
        at(reception2, general),
        at(office1, medical),
        at(office2, medical),
        at(office3, nursing),
        at(procedures, medication),
      ],
    });
    // O pronto atendimento da Unidade Mista São José: sessão pública de agora, sem pré-cadastro, numa sala só.
    const urgent = await createQueue(asAdmin, saoJose.id, {
      name: "Pronto atendimento",
      description: null,
      prefix: "PA",
      channels: appAndDesk,
      classifiesRisk: false,
      destinations: [],
      mostCommon: null,
      occupations: ["nurse", "physician"],
      averageTimeMin: 15,
    });
    const urgentRoom = await createRoom(asAdmin, saoJose.id, { name: "Sala de pronto atendimento" });
    await createSession(asAdmin, saoJose.id, {
      queueId: urgent.id,
      bands: fourHours,
      slots: 10,
      visibility: "public",
      waivesPreRegistration: true,
      channelSlots: {},
      professional: null,
      rooms: [at(urgentRoom, urgent)],
    });
    const afternoon = { ini: tomorrow(now, "13:00"), end: tomorrow(now, "17:00") };
    // RN-SES-06: Acolhimento de amanhã no horário da UBS, em duas faixas (7h às 12h e 13h às 17h), com o almoço no meio.
    const morning = { ini: tomorrow(now, "07:00"), end: tomorrow(now, "12:00") };
    await createSession(asAdmin, ubs.id, {
      queueId: general.id,
      bands: [
        { start: new Date(morning.ini.instant).toISOString(), end: new Date(morning.end.instant).toISOString() },
        { start: new Date(afternoon.ini.instant).toISOString(), end: new Date(afternoon.end.instant).toISOString() },
      ],
      slots: 30,
      visibility: "public",
      waivesPreRegistration: false,
      channelSlots: {},
      professional: null,
      rooms: [at(reception1, general), at(office1, medical), at(office3, nursing), at(procedures, medication)],
    });
    await createSession(asAdmin, ubs.id, {
      queueId: dental.id,
      bands: [
        { start: new Date(afternoon.ini.instant).toISOString(), end: new Date(afternoon.end.instant).toISOString() },
      ],
      slots: 4,
      visibility: "private",
      waivesPreRegistration: false,
      channelSlots: {},
      professional: "Dr. Paulo",
      rooms: [at(dentalOffice, dental)],
    });

    // Fatia 4: outra sessão privada da Odontologia, em 3 dias, para a alocação pendente.
    const after = { ini: tomorrow(now, "13:00", 3), end: tomorrow(now, "17:00", 3) };
    const laterDental = await createSession(asAdmin, ubs.id, {
      queueId: dental.id,
      bands: [{ start: new Date(after.ini.instant).toISOString(), end: new Date(after.end.instant).toISOString() }],
      slots: 4,
      visibility: "private",
      waivesPreRegistration: false,
      channelSlots: {},
      professional: "Dr. Paulo",
      rooms: [at(dentalOffice, dental)],
    });

    // Pacientes: cadastro na central e entrada na lista pelo caminho do app (sem auditoria).
    // Fatia 4: Carla com problema novo forte na Odontologia (urgente sugerido: o alerta do agendador).
    const accounts = new Map<string, string>();
    let brunoInDental = "";
    for (const p of PATIENTS) accounts.set(p.cpf, await registerPatient(central, p));

    // AD-095: ontem de manhã já atendido e encerrado, para os Indicadores abrirem com o dia de ontem.
    await simulateYesterday(db, {
      unitId: ubs.id,
      start: tomorrow(now, "07:00", -1).instant,
      admin: unitManagerId,
      reception: idOf("recepcao"),
      queues: { general: general.id, medical: medical.id, nursing: nursing.id, medication: medication.id },
      rooms: { triage: reception1.id, medical: office1.id, nursing: office3.id, medication: procedures.id },
      staff: { nurse: idOf("enfermeira"), physician: idOf("medica"), nurse2: idOf("enfermeiro") },
      accounts: PATIENTS.map((p) => accounts.get(p.cpf) as string),
    });
    // IND-03: uns 6 meses de manhãs atendidas, para os Indicadores abrirem com histórico: as filas de entrada da UBS Centro
    // e o pronto atendimento da Mista São José (a rede com mais de uma unidade).
    await simulateHistory(db, {
      queues: [
        { id: general.id, min: 12, spread: 9, waitFrom: 36, waitTo: 20 },
        { id: vaccine.id, min: 4, spread: 6, waitFrom: 12, waitTo: 8 },
        { id: urgent.id, min: 8, spread: 8, waitFrom: 30, waitTo: 34 },
      ],
      timeZone: TIME_ZONE,
      now,
      accounts: PATIENTS.map((p) => accounts.get(p.cpf) as string),
    });
    for (const p of PATIENTS.slice(0, 3)) {
      const patientId = accounts.get(p.cpf) as string;
      const person: InformedPerson = { name: p.name, birthDate: p.birthDate, cpf: p.cpf, patientId };
      const r = await joinWaitlist(db, {
        queueId: dental.id,
        person,
        guardianPatientId: patientId,
        answers: {
          ...answers(p.groups),
          ...(p.cpf === PATIENTS[2].cpf ? { reason: "new", severity: "severe" } : {}),
        } as Answers,
        now,
      });
      if (!r.ok) throw new Error(`entrada de ${p.name}: ${r.error}`);
      if (p.cpf === PATIENTS[1].cpf) brunoInDental = r.state.id;
    }

    // Ana e Bruno se inscrevem na sessão de agora pelo caminho do app (sem auditoria).
    for (const p of PATIENTS.slice(0, 2)) {
      const patientId = accounts.get(p.cpf) as string;
      await signUp(db, currentSession.id, {
        person: { name: p.name, birthDate: p.birthDate, cpf: p.cpf, patientId },
        guardianPatientId: patientId,
        answers: answers(p.groups),
        now,
      });
    }

    // Fatia 3: os seis no Acolhimento de agora, cada um com um risco sugerido pelo app (a enfermagem confirma).
    const complaints: Record<string, Partial<Answers>> = {
      [PATIENTS[0].cpf]: {}, // retorno: rotina
      [PATIENTS[1].cpf]: { reason: "new", severity: "severe" }, // urgente
      [PATIENTS[2].cpf]: { reason: "new", severity: "mild" }, // gestante: atenção
      [PATIENTS[3].cpf]: { reason: "new", severity: "moderate" }, // atenção
      [PATIENTS[4].cpf]: {}, // rotina
      [PATIENTS[5].cpf]: { reason: "new", severity: "severe" }, // urgente
    };
    for (const p of PATIENTS) {
      const patientId = accounts.get(p.cpf) as string;
      await signUp(db, currentGeneralCare.id, {
        person: { name: p.name, birthDate: p.birthDate, cpf: p.cpf, patientId },
        guardianPatientId: patientId,
        answers: { ...answers(p.groups), ...complaints[p.cpf] } as Answers,
        now,
      });
    }

    // Como recepção: a pessoa sem app.
    const asReception = await userContext(db, idOf("recepcao"), now);
    await runAction<Entry>(
      asReception,
      { action: "create_entry", target: { kind: "entry", id: (e) => e.id }, unitId: ubs.id },
      async (tx) => {
        const r = await joinWaitlist(tx, {
          queueId: dental.id,
          person: { name: "José Pereira", birthDate: "1975-06-30", cpf: null, patientId: null },
          guardianPatientId: null,
          answers: answers([]),
          now,
        });
        if (!r.ok) throw new Error(`entrada de José: ${r.error}`);
        return r.state;
      },
    );

    // Fatia 4: a recepção (que agenda) alocou Bruno há 30 h e ele não respondeu: destacado na lista de ligação.
    await allocateSession(await userContext(db, idOf("recepcao"), now - 30 * 3600_000), laterDental.id, brunoInDental);

    return {
      panel: `${panelOrigin(slug)}/login`,
      users,
      patients: PATIENTS.map((p) => ({ name: p.name, cpf: p.cpf, password: EXAMPLE_PASSWORD })),
      sessions: [
        { queue: dressings.name, visibility: "public", localStart: fromNow.local },
        { queue: `${general.name} (classifica e encaminha)`, visibility: "public", localStart: fromNow.local },
        { queue: general.name, visibility: "public", localStart: morning.ini.local },
        { queue: dental.name, visibility: "private", localStart: afternoon.ini.local },
        { queue: dental.name, visibility: "private", localStart: after.ini.local },
        { queue: `${urgent.name} (${saoJose.name})`, visibility: "public", localStart: fromNow.local },
      ],
    };
  } finally {
    await pool.end();
  }
}
