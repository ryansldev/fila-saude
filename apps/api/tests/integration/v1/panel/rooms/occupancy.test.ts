import { and, eq } from "drizzle-orm";
import { audit } from "infra/database/municipal/schema/audit";
import { queue } from "infra/database/municipal/schema/queue";
import { roomOccupant } from "infra/database/municipal/schema/room";
import { session } from "infra/database/municipal/schema/session";
import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation } from "tests/panel";
import { queueScenario, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;
let bia: string;
let reception: string;
const MIN = 60_000;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  bia = (await loggedInUser(c.slug, c.manager, "bia", occupation(c.unitId, "nurse"))).cookie;
  reception = (await loggedInUser(c.slug, c.manager, "recepcao_sala", occupation(c.unitId, "reception"))).cookie;
  const ids = [];
  for (const name of ["Ana", "Bruno"]) ids.push((await signUpPerson(c.slug, c.sessionId, name)).id);
  await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
  for (const entryId of ids)
    await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, { entryId, result: "matches" });
});
// Muitos municípios (cada caso abre o seu cenário): apagar todos passa dos 10 s padrão com a suíte inteira rodando.
afterAll(() => orchestrator.dropMunicipalities(), 60_000);

const db = () => orchestrator.municipalityDatabase(c.slug);
const enter = (room: string, cookie: string, takeOver = false) =>
  c.request("POST", `/v1/panel/rooms/${room}/enter`, cookie, { takeOver });
const command = (room: string, cookie: string, name: string) =>
  c.request("POST", `/v1/panel/rooms/${room}/${name}`, cookie, {});
// A última ação da sala, como se tivesse sido há `min` minutos.
const idle = (room: string, min: number) =>
  db()
    .update(roomOccupant)
    .set({ lastActionAt: new Date(Date.now() - min * MIN) })
    .where(eq(roomOccupant.roomId, room));

describe("quem está na sala (AD-086)", () => {
  it("RN-EST-01: sem entrar, a estação não chama; ao entrar, só quem entrou opera", async () => {
    expect(await command(c.e1, c.nurse, "call")).toMatchObject({ status: 409, body: { error: "room_not_entered" } });
    expect(await enter(c.e1, c.nurse)).toMatchObject({ status: 200, body: { state: "entered" } });
    expect((await enter(c.e1, c.nurse)).body.state).toBe("stayed");
    expect((await command(c.e1, c.nurse, "call")).status).toBe(200);
    expect(await command(c.e1, bia, "finish")).toMatchObject({
      status: 409,
      body: { error: "room_not_yours", data: { name: "Enfermeira" } },
    });
    const view = await c.request("GET", `/v1/panel/rooms/${c.e1}/operation`, bia);
    expect(view.body.occupant).toMatchObject({ mine: false, name: "Enfermeira" });
    expect((await c.request("GET", `/v1/panel/rooms/${c.e1}/operation`, c.nurse)).body.occupant).toMatchObject({
      mine: true,
    });
  });

  it("com alguém chamado não dá para assumir, nem parada há horas", async () => {
    await idle(c.e1, 120);
    expect(await enter(c.e1, bia, true)).toMatchObject({
      status: 409,
      body: { error: "room_occupied", data: { reason: "serving", name: "Enfermeira" } },
    });
  });

  it("livre e parada há menos de 30 min: em uso; com 30 min, assume com a confirmação e fica na auditoria", async () => {
    await command(c.e1, c.nurse, "finish");
    await idle(c.e1, 18);
    expect(await enter(c.e1, bia, true)).toMatchObject({
      status: 409,
      body: { error: "room_occupied", data: { reason: "in_use", idleMin: 18 } },
    });
    await idle(c.e1, 40);
    expect(await enter(c.e1, bia)).toMatchObject({ status: 409, body: { data: { reason: "idle", idleMin: 40 } } });
    expect(await enter(c.e1, bia, true)).toMatchObject({
      status: 200,
      body: { state: "took_over", takeOversLastHour: 1 },
    });
    // Quem perdeu a sala vê quem assumiu; o comando dela é recusado.
    expect((await c.request("GET", `/v1/panel/rooms/${c.e1}/operation`, c.nurse)).body.occupant).toMatchObject({
      mine: false,
      name: "Bia",
    });
    expect((await command(c.e1, c.nurse, "call")).body.error).toBe("room_not_yours");
    const logged = await db()
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, c.e1)));
    expect(logged.map((l) => l.data?.command)).toContain("take_over");
  });

  it("'não fui eu que saí' fica na auditoria", async () => {
    expect((await c.request("POST", `/v1/panel/rooms/${c.e1}/not-me`, c.nurse, {})).status).toBe(204);
    const logged = await db()
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, c.e1)));
    expect(logged.map((l) => l.data?.command)).toContain("not_me");
  });

  it("uma pessoa, uma sala: entrar noutra sai da anterior; sair libera", async () => {
    expect((await enter(c.e2, bia)).body.state).toBe("entered");
    expect((await command(c.e1, bia, "call")).body.error).toBe("room_not_entered");
    expect((await c.request("POST", `/v1/panel/rooms/${c.e2}/leave`, bia, {})).status).toBe(204);
    expect((await command(c.e2, bia, "call")).body.error).toBe("room_not_entered");
  });

  it("no máximo 3 salas assumidas por hora", async () => {
    // Bia já assumiu uma; a enfermeira deixa a Sala 1 e a Sala 2 paradas em sequência para ela assumir.
    for (const room of [c.e1, c.e2]) {
      await enter(room, c.nurse);
      await idle(room, 40);
      expect((await enter(room, bia, true)).status).toBe(200);
    }
    await enter(c.e1, c.nurse);
    await idle(c.e1, 40);
    expect(await enter(c.e1, bia, true)).toMatchObject({ status: 409, body: { error: "take_over_limit" } });
  });

  it("com alguém chamado, não sai da sala nem entra noutra (ficaria sem quem finalize)", async () => {
    // Bia ficou na Sala 2 (assumiu); sai, e a enfermeira passa da Sala 1 para a 2.
    expect((await c.request("POST", `/v1/panel/rooms/${c.e2}/leave`, bia, {})).status).toBe(204);
    expect((await enter(c.e2, c.nurse)).body.state).toBe("entered");
    expect((await command(c.e2, c.nurse, "call")).body.called).toMatchObject({ ticket: expect.any(String) });
    expect(await c.request("POST", `/v1/panel/rooms/${c.e2}/leave`, c.nurse, {})).toMatchObject({
      status: 409,
      body: { error: "room_has_call" },
    });
    expect((await enter(c.e1, c.nurse, true)).body.error).toBe("room_has_call");
    await command(c.e2, c.nurse, "finish");
    expect((await c.request("POST", `/v1/panel/rooms/${c.e2}/leave`, c.nurse, {})).status).toBe(204);
  });

  it("a lista da estação: o que cada sala chama agora, se a pessoa atende e quem está nela", async () => {
    await enter(c.e1, c.nurse);
    await idle(c.e1, 40);
    const r = await c.request("GET", `/v1/panel/units/${c.unitId}/station-rooms`, bia);
    expect(r.status).toBe(200);
    const byName = Object.fromEntries(r.body.rooms.map((x: { name: string }) => [x.name, x]));
    expect(byName["Sala 1"]).toMatchObject({
      now: { queueId: c.queueId, serves: true },
      later: [],
      // Parada há 40 min, mas Bia já assumiu 3 na última hora.
      occupancy: { kind: "idle", name: "Enfermeira", idleMin: 40, canTakeOver: false },
    });
    expect(byName["Sala 2"].occupancy).toEqual({ kind: "free" });
    expect(r.body.takeOversLastHour).toBe(3);
    expect((await c.request("GET", `/v1/panel/units/${c.unitId}/station-rooms`, reception)).status).toBe(403);
  });

  it("quem ficou na sala de ontem não tranca a sala hoje: ela entra como livre", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    const ana = (await loggedInUser(t.slug, t.manager, "ana", occupation(t.unitId, "nurse"))).cookie;
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    const yesterday = new Date(Date.now() - 30 * 3600_000);
    await orchestrator
      .municipalityDatabase(t.slug)
      .update(roomOccupant)
      .set({ since: yesterday, lastActionAt: yesterday })
      .where(eq(roomOccupant.roomId, t.e1));
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/station-rooms`, ana);
    expect(list.body.rooms.find((r: { id: string }) => r.id === t.e1).occupancy).toEqual({ kind: "free" });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, ana, { takeOver: false })).body).toMatchObject({
      state: "entered",
      takeOversLastHour: 0,
    });
  });

  it("a sessão de ontem esquecida aberta não segura na sala quem saiu dela ontem", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    // A sessão foi das 7h às 11h de ontem e ninguém a encerrou; a última ação da Bia foi no meio dela.
    const db = orchestrator.municipalityDatabase(t.slug);
    await db
      .update(session)
      .set({ start: new Date(Date.now() - 30 * 3600_000), end: new Date(Date.now() - 26 * 3600_000) })
      .where(eq(session.id, t.sessionId));
    const yesterday = new Date(Date.now() - 28 * 3600_000);
    await db
      .update(roomOccupant)
      .set({ since: yesterday, lastActionAt: yesterday })
      .where(eq(roomOccupant.roomId, t.e1));
    const ana = (await loggedInUser(t.slug, t.manager, "ana9", occupation(t.unitId, "nurse"))).cookie;
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/station-rooms`, ana);
    expect(list.body.rooms.find((r: { id: string }) => r.id === t.e1).occupancy).toEqual({ kind: "free" });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, ana, { takeOver: false })).body).toMatchObject({
      state: "entered",
      takeOversLastHour: 0,
    });
  });

  it("a sessão da noite esquecida aberta solta a sala quando termina, não à meia-noite seguinte", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    // Começou ontem e terminou há 1 min (de manhã, hoje); ninguém a encerrou. A Bia agiu nela ontem.
    const db = orchestrator.municipalityDatabase(t.slug);
    await db
      .update(session)
      .set({ start: new Date(Date.now() - 30 * 3600_000), end: new Date(Date.now() - 60_000) })
      .where(eq(session.id, t.sessionId));
    const yesterday = new Date(Date.now() - 29 * 3600_000);
    await db
      .update(roomOccupant)
      .set({ since: yesterday, lastActionAt: yesterday })
      .where(eq(roomOccupant.roomId, t.e1));
    const ana = (await loggedInUser(t.slug, t.manager, "ana10", occupation(t.unitId, "nurse"))).cookie;
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/station-rooms`, ana);
    expect(list.body.rooms.find((r: { id: string }) => r.id === t.e1).occupancy).toEqual({ kind: "free" });
  });

  it("passada a hora da sessão, quem atende alguém chamado segue na sala depois da meia-noite", async () => {
    const t = await queueScenario();
    const recep = (await loggedInUser(t.slug, t.manager, "recep11", occupation(t.unitId, "reception"))).cookie;
    const e = await signUpPerson(t.slug, t.sessionId, "Paulo");
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/attendance`, recep, {
      entryId: e.id,
      result: "matches",
    });
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    await t.request("POST", `/v1/panel/rooms/${t.e1}/call`, t.nurse, {});
    // A sessão ia até a meia-noite (já passou); a Bia chamou o Paulo antes dela.
    const db = orchestrator.municipalityDatabase(t.slug);
    await db
      .update(session)
      .set({ start: new Date(Date.now() - 30 * 3600_000), end: new Date(Date.now() - 60_000) })
      .where(eq(session.id, t.sessionId));
    await db
      .update(roomOccupant)
      .set({ lastActionAt: new Date(Date.now() - 25 * 3600_000) })
      .where(eq(roomOccupant.roomId, t.e1));
    const other = (await loggedInUser(t.slug, t.manager, "colega11", occupation(t.unitId, "nurse"))).cookie;
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, other, { takeOver: false })).status).toBe(409);
  });

  it("quem entrou antes do início da sessão da noite segue na sala depois da meia-noite", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    // Sessão de ontem à noite até daqui a 1 h; a Bia entrou 1 h antes do início planejado.
    const db = orchestrator.municipalityDatabase(t.slug);
    await db
      .update(session)
      .set({ start: new Date(Date.now() - 26 * 3600_000), end: new Date(Date.now() + 3600_000) })
      .where(eq(session.id, t.sessionId));
    const before = new Date(Date.now() - 27 * 3600_000);
    await db.update(roomOccupant).set({ since: before, lastActionAt: before }).where(eq(roomOccupant.roomId, t.e1));
    const other = (await loggedInUser(t.slug, t.manager, "colega12", occupation(t.unitId, "nurse"))).cookie;
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/station-rooms`, other);
    expect(list.body.rooms.find((r: { id: string }) => r.id === t.e1).occupancy.kind).not.toBe("free");
  });

  it("na sessão da noite, quem saiu há dias não segura a sala", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    const db = orchestrator.municipalityDatabase(t.slug);
    await db
      .update(session)
      .set({ start: new Date(Date.now() - 26 * 3600_000), end: new Date(Date.now() + 3600_000) })
      .where(eq(session.id, t.sessionId));
    // A última ação da Bia foi há 3 dias (fechou o navegador sem sair).
    const old = new Date(Date.now() - 72 * 3600_000);
    await db.update(roomOccupant).set({ since: old, lastActionAt: old }).where(eq(roomOccupant.roomId, t.e1));
    const other = (await loggedInUser(t.slug, t.manager, "colega13", occupation(t.unitId, "nurse"))).cookie;
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/station-rooms`, other);
    expect(list.body.rooms.find((r: { id: string }) => r.id === t.e1).occupancy).toEqual({ kind: "free" });
  });

  it("na sessão da noite, quem só trabalhou de manhã (antes dela começar) não segura a sala", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    const db = orchestrator.municipalityDatabase(t.slug);
    // A sessão da noite começou 7 h depois da última ação da Bia, que foi embora sem sair.
    await db
      .update(session)
      .set({ start: new Date(Date.now() - 20 * 3600_000), end: new Date(Date.now() + 3600_000) })
      .where(eq(session.id, t.sessionId));
    const morning = new Date(Date.now() - 27 * 3600_000);
    await db.update(roomOccupant).set({ since: morning, lastActionAt: morning }).where(eq(roomOccupant.roomId, t.e1));
    const other = (await loggedInUser(t.slug, t.manager, "colega14", occupation(t.unitId, "nurse"))).cookie;
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/station-rooms`, other);
    expect(list.body.rooms.find((r: { id: string }) => r.id === t.e1).occupancy).toEqual({ kind: "free" });
  });

  it("sai da sala mesmo depois que ela passou a chamar uma fila que a pessoa não atende", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    // Agora a fila da sala é só de médico.
    await orchestrator
      .municipalityDatabase(t.slug)
      .update(queue)
      .set({ occupations: ["physician"] })
      .where(eq(queue.id, t.queueId));
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/leave`, t.nurse, {})).status).toBe(204);
  });

  it("a mesma pessoa entrando em duas salas ao mesmo tempo fica numa só, sem erro 500", async () => {
    const t = await queueScenario();
    const [a, b] = await Promise.all([
      t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false }),
      t.request("POST", `/v1/panel/rooms/${t.e2}/enter`, t.nurse, { takeOver: false }),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const rows = await orchestrator.municipalityDatabase(t.slug).select().from(roomOccupant);
    expect(rows).toHaveLength(1);
  });

  it("'não fui eu que saí' só de quem perdeu a sala", async () => {
    const t = await queueScenario();
    const ana = (await loggedInUser(t.slug, t.manager, "ana2", occupation(t.unitId, "nurse"))).cookie;
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/not-me`, ana, {})).status).toBe(409);
  });

  it("depois de assumir, recarregar a estação não apaga o 'não fui eu que saí' de quem perdeu", async () => {
    const t = await queueScenario();
    const ana = (await loggedInUser(t.slug, t.manager, "ana3", occupation(t.unitId, "nurse"))).cookie;
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    await orchestrator
      .municipalityDatabase(t.slug)
      .update(roomOccupant)
      .set({ lastActionAt: new Date(Date.now() - 40 * MIN) })
      .where(eq(roomOccupant.roomId, t.e1));
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, ana, { takeOver: true })).status).toBe(200);
    // Quem perdeu vê o aviso com o botão; quem só entrou depois de outra pessoa sair, não.
    expect((await t.request("GET", `/v1/panel/rooms/${t.e1}/operation`, t.nurse)).body.occupant).toMatchObject({
      mine: false,
      tookOver: true,
    });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, ana, { takeOver: false })).body.state).toBe(
      "stayed",
    );
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/not-me`, t.nurse, {})).status).toBe(204);
  });

  it("entra na sala de mais tarde mesmo com a fila de agora sendo de outra ocupação (só não chama)", async () => {
    const t = await queueScenario();
    await orchestrator
      .municipalityDatabase(t.slug)
      .update(queue)
      .set({ occupations: ["physician"] })
      .where(eq(queue.id, t.queueId));
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false })).status).toBe(200);
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/call`, t.nurse, {})).status).toBe(403);
    // A estação abre e diz que a fila de agora não é dela, sem mostrar ninguém da fila.
    const view = await t.request("GET", `/v1/panel/rooms/${t.e1}/operation`, t.nurse);
    expect(view).toMatchObject({ status: 200, body: { servesQueue: false, called: null, upcoming: [], waiting: 0 } });
  });

  it("na virada da noite, quem ficou parada segue dona da sala para os próprios comandos", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    const before = new Date(Date.now() - 30 * 3600_000);
    await orchestrator
      .municipalityDatabase(t.slug)
      .update(roomOccupant)
      .set({ lastActionAt: before })
      .where(eq(roomOccupant.roomId, t.e1));
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/call`, t.nurse, {})).status).toBe(200);
  });

  it("sair de uma sala que não é sua não muda nada nem fica na auditoria", async () => {
    const t = await queueScenario();
    const ana = (await loggedInUser(t.slug, t.manager, "ana4", occupation(t.unitId, "nurse"))).cookie;
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/leave`, ana, {})).status).toBe(204);
    const logged = await orchestrator
      .municipalityDatabase(t.slug)
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, t.e1)));
    expect(logged.flatMap((l) => (l.data?.command ? [l.data.command] : []))).toEqual(["enter"]);
  });

  it("a gestão vê quem está em cada sala e libera a sala largada com alguém chamado; quem entra finaliza", async () => {
    const t = await queueScenario();
    const ana = (await loggedInUser(t.slug, t.manager, "ana5", occupation(t.unitId, "nurse"))).cookie;
    const reception5 = (await loggedInUser(t.slug, t.manager, "recep5", occupation(t.unitId, "reception"))).cookie;
    const e = await signUpPerson(t.slug, t.sessionId, "Paulo");
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/attendance`, reception5, {
      entryId: e.id,
      result: "matches",
    });
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/call`, t.nurse, {})).body.called).not.toBeNull();
    // A enfermeira foi embora: a sala atendendo não é assumida.
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, ana, { takeOver: true })).status).toBe(409);
    // Na lista da estação, quem atende a fila vê o nome; quem não atende (dentista), só a senha.
    const dentist = (await loggedInUser(t.slug, t.manager, "dentista5", occupation(t.unitId, "dentist"))).cookie;
    const seen = async (cookie: string) =>
      (await t.request("GET", `/v1/panel/units/${t.unitId}/station-rooms`, cookie)).body.rooms.find(
        (r: { id: string }) => r.id === t.e1,
      ).occupancy;
    expect(await seen(ana)).toMatchObject({ kind: "serving", patient: "Paulo" });
    expect(await seen(dentist)).toMatchObject({ kind: "serving", patient: "" });
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/rooms`, t.admin);
    expect(list.body.find((r: { id: string }) => r.id === t.e1).occupant).toMatchObject({ name: "Enfermeira" });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/release`, ana, {})).status).toBe(403);
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/release`, t.admin, {})).status).toBe(204);
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, ana, { takeOver: false })).body.state).toBe(
      "entered",
    );
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/finish`, ana, {})).body.called).toBeNull();
    const logged = await orchestrator
      .municipalityDatabase(t.slug)
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, t.e1)));
    expect(logged.map((l) => l.data?.command)).toContain("release");
  });

  it("RN-EST-01: com alguém chamado o logout é recusado; depois de finalizar, sai do painel e da sala, na auditoria", async () => {
    const t = await queueScenario();
    const recep = (await loggedInUser(t.slug, t.manager, "recep_logout", occupation(t.unitId, "reception"))).cookie;
    const e = await signUpPerson(t.slug, t.sessionId, "Paulo");
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/attendance`, recep, {
      entryId: e.id,
      result: "matches",
    });
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/call`, t.nurse, {})).body.called).not.toBeNull();
    expect(await t.request("POST", "/v1/panel/auth/sign-out", t.nurse, {})).toMatchObject({
      status: 409,
      body: { error: "room_has_call" },
    });
    const db = orchestrator.municipalityDatabase(t.slug);
    expect(await db.select().from(roomOccupant)).toHaveLength(1);
    expect((await t.request("GET", "/v1/panel/me", t.nurse)).status).toBe(200);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/finish`, t.nurse, {});
    expect((await t.request("POST", "/v1/panel/auth/sign-out", t.nurse, {})).status).toBe(200);
    expect(await db.select().from(roomOccupant)).toEqual([]);
    const logged = await db
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, t.e1)));
    expect(logged.map((l) => l.data?.command)).toContain("sign_out");
  });

  it("RN-EST-01: sem ninguém chamado, o logout sai do painel e da sala, na auditoria", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    const db = orchestrator.municipalityDatabase(t.slug);
    expect(await db.select().from(roomOccupant)).toHaveLength(1);
    expect((await t.request("POST", "/v1/panel/auth/sign-out", t.nurse, {})).status).toBe(200);
    expect(await db.select().from(roomOccupant)).toEqual([]);
    expect((await t.request("GET", "/v1/panel/me", t.nurse)).status).toBe(401);
    const logged = await db
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, t.e1)));
    expect(logged.map((l) => l.data?.command)).toContain("sign_out");
  });

  it("RN-EST-01: fora de qualquer sala, o logout sai do painel sem nada de sala na auditoria", async () => {
    const t = await queueScenario();
    expect((await t.request("POST", "/v1/panel/auth/sign-out", t.nurse, {})).status).toBe(200);
    expect((await t.request("GET", "/v1/panel/me", t.nurse)).status).toBe(401);
    const db = orchestrator.municipalityDatabase(t.slug);
    const logged = await db.select({ data: audit.data }).from(audit).where(eq(audit.targetKind, "room"));
    expect(logged.map((l) => l.data?.command)).not.toContain("sign_out");
  });

  it("quem sai da equipe sai da sala", async () => {
    const t = await queueScenario();
    const carla = await loggedInUser(t.slug, t.manager, "carla", occupation(t.unitId, "nurse"));
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, carla.cookie, { takeOver: false });
    expect((await t.request("DELETE", `/v1/panel/users/${carla.id}`, t.manager)).status).toBe(204);
    const rows = await orchestrator.municipalityDatabase(t.slug).select().from(roomOccupant);
    expect(rows).toEqual([]);
  });

  it("na virada da meia-noite, quem atende alguém chamado segue na sala", async () => {
    const t = await queueScenario();
    const reception6 = (await loggedInUser(t.slug, t.manager, "recep6", occupation(t.unitId, "reception"))).cookie;
    const e = await signUpPerson(t.slug, t.sessionId, "Paulo");
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/open`, t.admin);
    await t.request("POST", `/v1/panel/sessions/${t.sessionId}/attendance`, reception6, {
      entryId: e.id,
      result: "matches",
    });
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    await t.request("POST", `/v1/panel/rooms/${t.e1}/call`, t.nurse, {});
    // Sessão da noite: começou ontem, e a última ação foi ontem também (antes da meia-noite); a sala segue dela.
    const db = orchestrator.municipalityDatabase(t.slug);
    await db
      .update(session)
      .set({ start: new Date(Date.now() - 31 * 3600_000) })
      .where(eq(session.id, t.sessionId));
    await db
      .update(roomOccupant)
      .set({ lastActionAt: new Date(Date.now() - 30 * 3600_000) })
      .where(eq(roomOccupant.roomId, t.e1));
    const other = (await loggedInUser(t.slug, t.manager, "colega8", occupation(t.unitId, "nurse"))).cookie;
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, other, { takeOver: false })).status).toBe(409);
    expect((await t.request("GET", `/v1/panel/rooms/${t.e1}/operation`, t.nurse)).body.occupant).toMatchObject({
      mine: true,
    });
    expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/finish`, t.nurse, {})).status).toBe(200);
  });

  it("'não fui eu que saí' vale uma vez por sala assumida", async () => {
    const t = await queueScenario();
    const ana = (await loggedInUser(t.slug, t.manager, "ana7", occupation(t.unitId, "nurse"))).cookie;
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    await orchestrator
      .municipalityDatabase(t.slug)
      .update(roomOccupant)
      .set({ lastActionAt: new Date(Date.now() - 40 * MIN) })
      .where(eq(roomOccupant.roomId, t.e1));
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, ana, { takeOver: true });
    for (let i = 0; i < 3; i++)
      expect((await t.request("POST", `/v1/panel/rooms/${t.e1}/not-me`, t.nurse, {})).status).toBe(204);
    const logged = await orchestrator
      .municipalityDatabase(t.slug)
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, t.e1)));
    expect(logged.filter((l) => l.data?.command === "not_me")).toHaveLength(1);
  });

  it("arquivar a sala ou tirar a pessoa da unidade libera a sala", async () => {
    const t = await queueScenario();
    const dani = await loggedInUser(t.slug, t.manager, "dani", occupation(t.unitId, "nurse"));
    const room3 = (await t.request("POST", `/v1/panel/units/${t.unitId}/rooms`, t.admin, { name: "Sala 3" })).body.id;
    await t.request("POST", `/v1/panel/rooms/${room3}/enter`, dani.cookie, { takeOver: false });
    expect((await t.request("DELETE", `/v1/panel/rooms/${room3}`, t.admin)).status).toBe(204);
    expect(await orchestrator.municipalityDatabase(t.slug).select().from(roomOccupant)).toEqual([]);
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, dani.cookie, { takeOver: false });
    const other = await orchestrator.createDirectUnit(t.slug, "UBS Norte");
    expect(
      (await t.request("PUT", `/v1/panel/users/${dani.id}/assignments`, t.manager, occupation(other, "nurse"))).status,
    ).toBe(200);
    expect(await orchestrator.municipalityDatabase(t.slug).select().from(roomOccupant)).toEqual([]);
  });

  it("quem deixa de chamar na unidade (virou recepção) sai da sala", async () => {
    const t = await queueScenario();
    const eva = await loggedInUser(t.slug, t.manager, "eva", occupation(t.unitId, "nurse"));
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, eva.cookie, { takeOver: false });
    expect(
      (await t.request("PUT", `/v1/panel/users/${eva.id}/assignments`, t.manager, occupation(t.unitId, "reception")))
        .status,
    ).toBe(200);
    expect(await orchestrator.municipalityDatabase(t.slug).select().from(roomOccupant)).toEqual([]);
  });

  it("em Salas, quem ficou de ontem (parado) não aparece", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    const yesterday = new Date(Date.now() - 30 * 3600_000);
    await orchestrator
      .municipalityDatabase(t.slug)
      .update(roomOccupant)
      .set({ since: yesterday, lastActionAt: yesterday })
      .where(eq(roomOccupant.roomId, t.e1));
    const list = await t.request("GET", `/v1/panel/units/${t.unitId}/rooms`, t.admin);
    expect(list.body.find((r: { id: string }) => r.id === t.e1).occupant).toBeNull();
  });

  it("a estação reabrindo sozinha na sala não conta como ação (nem vai para a auditoria)", async () => {
    const t = await queueScenario();
    await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false });
    const old = new Date(Date.now() - 40 * MIN);
    const db = orchestrator.municipalityDatabase(t.slug);
    await db.update(roomOccupant).set({ lastActionAt: old }).where(eq(roomOccupant.roomId, t.e1));
    expect(
      (await t.request("POST", `/v1/panel/rooms/${t.e1}/enter`, t.nurse, { takeOver: false, auto: true })).body.state,
    ).toBe("stayed");
    const [row] = await db.select().from(roomOccupant).where(eq(roomOccupant.roomId, t.e1));
    expect(row?.lastActionAt.getTime()).toBe(old.getTime());
    const logged = await db
      .select({ data: audit.data })
      .from(audit)
      .where(and(eq(audit.targetKind, "room"), eq(audit.targetId, t.e1)));
    expect(logged.flatMap((l) => (l.data?.command ? [l.data.command] : []))).toEqual(["enter"]);
  });

  it("a recepção não entra numa sala", async () => {
    expect((await enter(c.e2, reception)).status).toBe(403);
  });
});
