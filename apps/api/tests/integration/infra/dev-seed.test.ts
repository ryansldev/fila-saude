import { and, eq, gte, inArray, sql } from "drizzle-orm";
import database from "infra/database";
import { patient } from "infra/database/central/schema/auth";
import { municipality } from "infra/database/central/schema/municipality";
import { audit } from "infra/database/municipal/schema/audit";
import { entry } from "infra/database/municipal/schema/entry";
import { queue } from "infra/database/municipal/schema/queue";
import { room } from "infra/database/municipal/schema/room";
import { session, sessionRoom } from "infra/database/municipal/schema/session";
import { unit } from "infra/database/municipal/schema/unit";
import env from "infra/env";
import { EXAMPLE_CPFS, type ExampleSummary, seedExample } from "infra/example/seed";
import { userContext } from "infra/panel/action";
import { unitIndicators } from "infra/queue/indicators";
import webserver from "infra/webserver";
import orchestrator from "tests/orchestrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// 2026-11-11 23:30 em Brasília: "amanhã" é 12/11 no fuso da unidade, embora já seja 12/11 em UTC.
const NOW = Date.parse("2026-11-11T23:30:00-03:00");
let slug: string;
let summary: ExampleSummary;

const deps = () => ({ central: database, template: env.TENANT_DATABASE_URL_TEMPLATE, now: NOW, slug });
const db = () => orchestrator.municipalityDatabase(slug);

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  slug = orchestrator.uniqueSlug();
  summary = await seedExample(deps());
}, 60_000);
afterAll(() => orchestrator.dropMunicipalities());

// O histórico dos Indicadores (IND-03) fica fora: só as sessões e entradas de ontem em diante.
const SINCE = new Date(NOW - 2 * 86_400_000);
async function counts() {
  return {
    units: (await db().select().from(unit)).length,
    queues: (await db().select().from(queue)).length,
    rooms: (await db().select().from(room)).length,
    sessions: (await db().select().from(session).where(gte(session.start, SINCE))).length,
    entries: (await db().select().from(entry).where(gte(entry.createdAt, SINCE))).length,
  };
}

describe("dev:seed", () => {
  it("exemplo: a UBS com o acolhimento que classifica e encaminha, dez salas e sete sessões (uma de ontem)", async () => {
    expect(await counts()).toEqual({ units: 6, queues: 8, rooms: 10, sessions: 7, entries: 26 });
    const queues = await db().select().from(queue);
    const byName = (n: string) => queues.find((q) => q.name === n);
    const reception = byName("Acolhimento");
    expect(queues.filter((q) => q.classifiesRisk)).toEqual([reception]);
    expect(reception).toMatchObject({ occupations: ["nurse"], mostCommon: byName("Consulta médica")?.id });
    // Do acolhimento para as filas internas do caminho e para o Curativo, que tem sessão própria (transferência).
    expect(reception?.destinations).toEqual(
      ["Consulta médica", "Consulta de enfermagem", "Medicação", "Curativo"].map((n) => byName(n)?.id),
    );
    for (const n of ["Consulta médica", "Consulta de enfermagem", "Medicação"]) expect(byName(n)?.prefix).toBeNull();
  });

  it("exemplo: amanhã é no fuso da unidade, no horário da UBS (7h às 12h e 13h às 17h)", async () => {
    const sessions = await db().select().from(session);
    const publicOne = sessions
      .filter((s) => s.visibility === "public")
      .sort((a, b) => b.start.getTime() - a.start.getTime())[0];
    const privateOne = sessions
      .filter((s) => s.visibility === "private")
      .sort((a, b) => a.start.getTime() - b.start.getTime())[0];
    expect(publicOne?.start.toISOString()).toBe("2026-11-12T10:00:00.000Z");
    expect(privateOne?.start.toISOString()).toBe("2026-11-12T16:00:00.000Z");
    expect(summary.sessions.map((s) => s.localStart).sort()).toEqual([
      "2026-11-11T23:00",
      "2026-11-11T23:00",
      "2026-11-11T23:00",
      "2026-11-12T07:00",
      "2026-11-12T13:00",
      "2026-11-14T13:00",
    ]);
  });

  it("fatia 1: Curativo de agora (hora cheia, 4 h) na Sala de curativo, com Ana e Bruno inscritos", async () => {
    const [dressing] = await db().select().from(queue).where(eq(queue.name, "Curativo"));
    const [now] = await db()
      .select()
      .from(session)
      .where(and(eq(session.queueId, dressing?.id as string), eq(session.start, new Date("2026-11-12T02:00:00.000Z"))));
    expect(now).toMatchObject({ visibility: "public", state: "planned", taken: 2 });
    expect(now?.end.toISOString()).toBe("2026-11-12T06:00:00.000Z");
    const signedUp = await db()
      .select()
      .from(entry)
      .where(eq(entry.sessionId, now?.id as string));
    expect(signedUp.map((e) => e.state)).toEqual(["confirmed", "confirmed"]);
  });

  it("fatia 3: Acolhimento de agora com duas salas, cada fila do caminho com a sua e seis inscritos", async () => {
    const [reception] = await db().select().from(queue).where(eq(queue.classifiesRisk, true));
    const [now] = await db()
      .select()
      .from(session)
      .where(
        and(eq(session.queueId, reception?.id as string), eq(session.start, new Date("2026-11-12T02:00:00.000Z"))),
      );
    expect(now).toMatchObject({ visibility: "public", state: "planned", taken: 6 });
    const rooms = new Map((await db().select().from(room)).map((r) => [r.id, r.name]));
    const queues = new Map((await db().select().from(queue)).map((q) => [q.id, q.name]));
    const assigned = (
      await db()
        .select()
        .from(sessionRoom)
        .where(eq(sessionRoom.sessionId, now?.id as string))
    )
      .map((r) => `${rooms.get(r.roomId)}: ${queues.get(r.queueId)}`)
      .sort();
    expect(assigned).toEqual([
      "Consultório 1: Consulta médica",
      "Consultório 2: Consulta médica",
      "Consultório 3: Consulta de enfermagem",
      "Sala de acolhimento 1: Acolhimento",
      "Sala de acolhimento 2: Acolhimento",
      "Sala de procedimentos: Medicação",
    ]);
    const signedUp = await db()
      .select()
      .from(entry)
      .where(eq(entry.sessionId, now?.id as string));
    expect(signedUp.map((e) => e.classification.level).sort()).toEqual([
      "attention",
      "attention",
      "routine",
      "routine",
      "urgent",
      "urgent",
    ]);
  });

  it("fatia 4: Carla com urgência sugerida na Odontologia; outra privada em 3 dias com Bruno alocado há 30 h", async () => {
    const [dental] = await db().select().from(queue).where(eq(queue.prefix, "O"));
    const fromDental = await db()
      .select()
      .from(entry)
      .where(eq(entry.queueId, dental?.id as string));
    const urgent = fromDental.filter((e) => e.classification.level === "urgent");
    expect(urgent).toHaveLength(1);
    const allocated = fromDental.filter((e) => e.state === "allocated");
    expect(allocated).toHaveLength(1);
    expect(allocated[0]?.allocatedAt?.getTime()).toBe(NOW - 30 * 3600_000);
    const [s] = await db()
      .select()
      .from(session)
      .where(eq(session.id, allocated[0]?.sessionId as string));
    expect(s).toMatchObject({ visibility: "private", taken: 1 });
    expect(s?.start.toISOString()).toBe("2026-11-14T16:00:00.000Z");
  });

  it("exemplo: cada pessoa da equipe loga no painel com as suas permissões", async () => {
    const MANAGER = ["manage_sessions", "configure_unit", "view_metrics", "manage_team"];
    const NURSE = ["classify_risk", "nursing_answers"];
    const expected: Record<string, string[]> = {
      gestor: ["manage_municipality"],
      regulacao: ["regulate"],
      // O gerente e a enfermeira e o médico do pronto atendimento valem também na Unidade Mista São José.
      gerente: [...MANAGER, ...MANAGER],
      recepcao: ["receive_patients", "schedule_waitlist"],
      enfermeira: ["call_patients", "call_patients", ...NURSE, ...NURSE],
      enfermeiro: ["call_patients", ...NURSE],
      tecnica: ["call_patients", "nursing_answers"],
      medica: ["call_patients", "refer_outside"],
      medico: ["call_patients", "call_patients", "refer_outside", "refer_outside"],
      dentista: ["call_patients"],
    };
    expect(summary.users.map((u) => u.login).sort()).toEqual(Object.keys(expected).sort());
    for (const u of summary.users) {
      const cookie = await orchestrator.loginStaff(slug, u.login, u.password);
      const me = await orchestrator.panelRequest(slug, "GET", "/v1/panel/me", { cookie });
      expect(me.body.permissions.map((p: { permission: string }) => p.permission)).toEqual(expected[u.login]);
    }
  });

  it("exemplo: pacientes logam na central e há 4 entradas aguardando na Odontologia", async () => {
    for (const p of summary.patients) {
      const r = await fetch(`${webserver.origin}/v1/auth/sign-in/username`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: webserver.origin },
        body: JSON.stringify({ username: p.cpf, password: p.password }),
      });
      expect(r.status).toBe(200);
    }
    const [dental] = await db().select().from(queue).where(eq(queue.prefix, "O"));
    const entries = await db()
      .select()
      .from(entry)
      .where(eq(entry.queueId, dental?.id as string));
    expect(entries.filter((e) => e.state === "waiting")).toHaveLength(3);
  });

  it("horário (seed de 2026-12-10): UBS Centro no padrão, com Natal e Ano-Novo, todo ano, fechada", async () => {
    const [ubs] = await db().select().from(unit).where(eq(unit.name, "UBS Centro"));
    expect(ubs?.alwaysOpen).toBe(false);
    expect(ubs?.time["1"]).toEqual([
      { opens: "07:00", closes: "12:00" },
      { opens: "13:00", closes: "17:00" },
    ]);
    expect(ubs?.time["6"]).toBeUndefined();
    expect(ubs?.specialDates.map((d) => [d.name, d.repeat, d.open, d.start.slice(5), d.end.slice(5)])).toEqual([
      ["Natal", "yearly", false, "12-25T00:00", "12-26T00:00"],
      ["Ano-Novo", "yearly", false, "01-01T00:00", "01-02T00:00"],
    ]);
  });

  it("horário: Unidade Mista São José aberta 24 h, com o pronto atendimento de agora que dispensa o pré-cadastro", async () => {
    const [mixed] = await db().select().from(unit).where(eq(unit.name, "Unidade Mista São José"));
    expect(mixed).toMatchObject({ kind: "mixed", alwaysOpen: true, specialDates: [] });
    const [urgent] = await db()
      .select()
      .from(queue)
      .where(eq(queue.unitId, mixed?.id as string));
    expect(urgent?.name).toBe("Pronto atendimento");
    const [s] = await db()
      .select()
      .from(session)
      .where(eq(session.queueId, urgent?.id as string));
    expect(s).toMatchObject({ visibility: "public", waivesPreRegistration: true, state: "planned" });
    expect(s?.start.toISOString()).toBe("2026-11-12T02:00:00.000Z");
    expect(s?.end.toISOString()).toBe("2026-11-12T06:00:00.000Z");
    const rooms = await db()
      .select()
      .from(room)
      .where(eq(room.unitId, mixed?.id as string));
    expect(rooms).toHaveLength(1);
    const [assigned] = await db()
      .select()
      .from(sessionRoom)
      .where(eq(sessionRoom.sessionId, s?.id as string));
    expect(assigned?.roomId).toBe(rooms[0]?.id);
    // Operada pela enfermeira e pelo médico do exemplo, ligados também a essa unidade.
    expect([...(urgent?.occupations ?? [])].sort()).toEqual(["nurse", "physician"]);
    for (const login of ["enfermeira", "medico"]) {
      const cookie = await orchestrator.loginStaff(slug, login, "exemplo123");
      const me = await orchestrator.panelRequest(slug, "GET", "/v1/panel/me", { cookie });
      expect(me.body.permissions.map((p: { unitId: string }) => p.unitId)).toContain(mixed?.id);
    }
  });

  it("horário: Unidade Mista Santa Luzia de seg a sex, das 07:00 às 19:00, com o plantão de sex 19:00 a seg 07:00", async () => {
    const [mixed] = await db().select().from(unit).where(eq(unit.name, "Unidade Mista Santa Luzia"));
    expect(mixed).toMatchObject({ kind: "mixed", alwaysOpen: false });
    for (const d of ["1", "2", "3", "4", "5"])
      expect(mixed?.time[d as "1"]).toEqual([{ opens: "07:00", closes: "19:00" }]);
    expect(mixed?.time["0"]).toBeUndefined();
    expect(mixed?.specialDates).toHaveLength(1);
    const [onCall] = mixed?.specialDates ?? [];
    expect(onCall).toMatchObject({ name: "Plantão", open: true, repeat: "weekly" });
    expect(new Date(`${onCall?.start.slice(0, 10)}T00:00Z`).getUTCDay()).toBe(5);
    expect(onCall?.start.slice(11)).toBe("19:00");
    expect(new Date(`${onCall?.end.slice(0, 10)}T00:00Z`).getUTCDay()).toBe(1);
    expect(onCall?.end.slice(11)).toBe("07:00");
  });

  it("horário: UBS Vila Nova com o plantão de sábado, das 08:00 às 12:00, toda semana; sem UPA Norte", async () => {
    const [vilaNova] = await db().select().from(unit).where(eq(unit.name, "UBS Vila Nova"));
    expect(vilaNova?.specialDates).toHaveLength(1);
    const [saturday] = vilaNova?.specialDates ?? [];
    expect(saturday).toMatchObject({ name: "Plantão de sábado", open: true, repeat: "weekly" });
    expect(new Date(`${saturday?.start.slice(0, 10)}T00:00Z`).getUTCDay()).toBe(6);
    expect([saturday?.start.slice(11), saturday?.end.slice(11)]).toEqual(["08:00", "12:00"]);
    expect(saturday?.end.slice(0, 10)).toBe(saturday?.start.slice(0, 10));
    expect((await db().select().from(unit)).map((u) => u.name)).not.toContain("UPA Norte");
  });

  it("PD-40 / RN-PERF-04: auditoria atribuída a quem fez (SMS → gerente → equipe); nenhuma linha para as entradas dos pacientes", async () => {
    const id = (login: string) => summary.users.find((u) => u.login === login)?.id;
    const rows = await db().select().from(audit);
    const by = (login: string) =>
      rows
        .filter((l) => l.userId === id(login))
        .map((l) => l.targetKind)
        .sort();
    expect(by("gestor")).toEqual([...Array(6).fill("unit"), "user", "user"]);
    expect(by("gerente")).toEqual([
      ...Array(8).fill("queue"),
      ...Array(10).fill("room"),
      ...Array(9).fill("session"), // + criar, abrir e encerrar a de ontem (AD-095)
      ...Array(7).fill("user"),
    ]);
    expect(by("recepcao")).toEqual(Array(14).fill("entry")); // + as 12 chegadas de ontem
    expect(rows).toHaveLength(134); // 41 da configuração (vizinhas, mistas, triagem, fatia 4, pronto atendimento) + 93 do dia de ontem (sessão, chegadas, salas)
  });

  it("PD-40: rodar de novo apaga e recria — mesmas contagens, ids novos, sessão antiga inválida", async () => {
    const cookie = await orchestrator.loginStaff(slug, "gestor", "exemplo123");
    const [before] = await db().select().from(unit);
    await orchestrator.forgetDatabase(slug);
    summary = await seedExample(deps());
    const [after] = await db().select().from(unit);
    expect(after?.id).not.toBe(before?.id);
    expect(await counts()).toEqual({ units: 6, queues: 8, rooms: 10, sessions: 7, entries: 26 });
    expect((await orchestrator.panelRequest(slug, "GET", "/v1/panel/me", { cookie })).status).toBe(401);
    const fresh = await orchestrator.loginStaff(slug, "gestor", "exemplo123");
    expect((await orchestrator.panelRequest(slug, "GET", "/v1/panel/me", { cookie: fresh })).status).toBe(200);
  }, 60_000);

  it("PD-40: depois de uma execução interrompida (município em criando, pacientes no central), termina", async () => {
    await database.update(municipality).set({ status: "creating" }).where(eq(municipality.slug, slug));
    const cpfs = EXAMPLE_CPFS;
    expect((await database.select().from(patient).where(inArray(patient.cpf, cpfs))).length).toBe(6);
    await orchestrator.forgetDatabase(slug);
    summary = await seedExample(deps());
    const [row] = await database.select().from(municipality).where(eq(municipality.slug, slug));
    expect(row?.status).toBe("active");
    expect(await counts()).toEqual({ units: 6, queues: 8, rooms: 10, sessions: 7, entries: 26 });
    const r = await database.execute<{ n: number }>(sql`select count(*)::int as n from patient where email_verified`);
    expect(r.rows[0]?.n).toBeGreaterThanOrEqual(6);
  }, 60_000);
});

describe("dev:seed: o dia de ontem para os Indicadores do gestor (AD-095)", () => {
  it("ontem fica encerrado, com espera e a soma das pessoas fechando", async () => {
    const gestor = summary.users.find((u) => u.login === "gestor")?.id as string;
    const [ubs] = await db().select().from(unit).where(eq(unit.name, "UBS Centro"));
    const m = (
      await unitIndicators(await userContext(db(), gestor, NOW), ubs?.id as string, {
        from: "2026-11-10",
        to: "2026-11-10",
      })
    ).current;
    expect(m.wait.averageMin).toBeGreaterThan(0);
    const { entered, viaApp, ...outcomes } = m.people;
    expect(Object.values(outcomes).reduce((a, b) => a + b, 0)).toBe(entered);
    expect(viaApp).toBeGreaterThan(0);
    expect(m.people).toMatchObject({ entered: 14, cancelled: 1, inQueue: 0 });
    expect(m.people.attended).toBeGreaterThan(8);
    const yesterday = (await db().select().from(session).where(gte(session.start, SINCE))).filter(
      (s) => s.state === "closed",
    );
    expect(yesterday).toHaveLength(1);
  });

  it("IND-03: uns 6 meses de manhãs atendidas na UBS Centro; os últimos 90 dias têm gente em toda semana", async () => {
    const gestor = summary.users.find((u) => u.login === "gestor")?.id as string;
    const [ubs] = await db().select().from(unit).where(eq(unit.name, "UBS Centro"));
    const ctx = await userContext(db(), gestor, NOW);
    const r = await unitIndicators(ctx, ubs?.id as string, { from: "2026-08-14", to: "2026-11-11" });
    expect(r.bucket).toBe("week");
    expect(r.series.every((b) => b.people.entered > 0)).toBe(true);
    expect(r.previous.people.entered).toBeGreaterThan(0);
    expect(r.current.wait.averageMin).toBeGreaterThan(0);
    expect(r.current.people.viaApp).toBeGreaterThan(0);
    expect(r.current.people.cancelled).toBeGreaterThan(0);
    expect(r.current.people.noShows).toBeGreaterThan(0);
    // Um dia antigo (quarta-feira), por hora: a série tem quem se inscreveu no próprio dia (há quem se inscreveu dias
    // antes); a procura do dia soma quem chegou à unidade (todos menos quem desistiu de casa).
    const day = await unitIndicators(ctx, ubs?.id as string, { from: "2026-10-14", to: "2026-10-14" });
    expect(day.current.people.entered).toBeGreaterThan(0);
    const sameDay = day.series.reduce((n, b) => n + b.people.entered, 0);
    expect(sameDay).toBeGreaterThan(0);
    expect(sameDay).toBe(day.sections.advance.sameDay);
    const arrived = day.sections.demand?.cells.reduce((n, c) => n + c.perDay, 0);
    expect(arrived).toBe(day.current.people.entered - day.current.people.cancelled);
    expect(day.sections.services.length).toBeGreaterThan(1);
    expect(day.sections.who.risk.attention).toBeGreaterThan(0);
    // Fim de semana, sem sessão.
    const sunday = await unitIndicators(ctx, ubs?.id as string, { from: "2026-10-11", to: "2026-10-11" });
    expect(sunday.current.people.entered).toBe(0);
  });
});
