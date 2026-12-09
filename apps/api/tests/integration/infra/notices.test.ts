import { asc, eq, sql } from "drizzle-orm";
import { notice } from "infra/database/municipal/schema/notice";
import { room } from "infra/database/municipal/schema/room";
import { tv } from "infra/database/municipal/schema/tv";
import { type Sending, sweepMunicipality } from "infra/notices/sweep";
import { readDay } from "infra/queue/day";
import { sessionSignal } from "infra/queue/signal";
import webserver from "infra/webserver";
import orchestrator from "tests/orchestrator";
import { loggedInUser, occupation } from "tests/panel";
import { CAPTCHA_OK, queueScenario, ROUTINE, seat } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;
let reception: string;
const accounts: Record<string, Awaited<ReturnType<typeof orchestrator.loginPatient>>> = {};
const entries: Record<string, string> = {};

async function app(method: string, path: string, cookie?: string, body?: unknown) {
  const r = await fetch(`${webserver.origin}${path}`, {
    method: method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...CAPTCHA_OK,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : undefined };
}

// Enviador de mentira: guarda o que mandaria e responde ok (ou erro, para testar a nova tentativa).
function sender(fail = false) {
  const sent: Sending[] = [];
  return {
    sent,
    send: async (list: Sending[]) => {
      sent.push(...list);
      return list.map(() => (fail ? { ok: false as const, error: "fora do ar" } : { ok: true as const }));
    },
  };
}

const db = () => orchestrator.municipalityDatabase(c.slug);
const notices = () => db().select().from(notice).orderBy(asc(notice.createdAt));
const patientOf = async (name: string) =>
  (await notices()).filter((a) => a.patientId === accounts[name]?.patientId).map((a) => a.kind);

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
  reception = (await loggedInUser(c.slug, c.manager, "reception", occupation(c.unitId, "reception"))).cookie;
  for (const name of ["Ana", "Bruno", "Carla", "Davi"]) {
    accounts[name] = await orchestrator.loginPatient(orchestrator.registrationData({ name }));
    const r = await app(
      "POST",
      `/v1/municipalities/${c.slug}/sessions/${c.sessionId}/sign-ups`,
      accounts[name]?.cookie,
      {
        forWhom: { kind: "me" },
        answers: ROUTINE,
      },
    );
    entries[name] = r.body.entryId;
  }
});
afterAll(() => orchestrator.dropMunicipalities());

describe("avisos por push (T3.8, T2.4)", () => {
  it("o app registra o token de push da conta; sem conta → 401", async () => {
    expect((await app("PUT", "/v1/patient/push", undefined, { token: "ExponentPushToken[x]" })).status).toBe(401);
    for (const name of ["Ana", "Carla"]) {
      const r = await app("PUT", "/v1/patient/push", accounts[name]?.cookie, { token: `ExponentPushToken[${name}]` });
      expect(r.status).toBe(200);
    }
  });

  it("abrir a sessão avisa cada inscrito com conta que ele está na fila remota (tv-e-avisos)", async () => {
    await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
    for (const n of ["Ana", "Bruno", "Carla", "Davi"]) expect(await patientOf(n)).toEqual(["queue_opened"]);
    const [opened] = (await notices()).filter((a) => a.patientId === accounts.Ana?.patientId);
    expect(opened?.title).toMatch(/^a fila de hoje abriu/);
    expect(opened?.body).toMatch(/senha C-00\d/);
  });

  it("chamar grava 'sua vez' na mesma transação, com senha e sala e sem dado clínico (RN-NOT-01)", async () => {
    for (const n of ["Ana", "Bruno"]) {
      await c.request("POST", `/v1/panel/sessions/${c.sessionId}/attendance`, reception, {
        entryId: entries[n],
        result: "matches",
      });
    }
    await seat(c.slug, c.e1, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e1}/call`, c.nurse, {});
    const [a] = (await notices()).filter((x) => x.kind === "your_turn");
    expect(a).toMatchObject({ kind: "your_turn", patientId: accounts.Ana?.patientId, state: "pending" });
    expect(a?.title).toMatch(/sua vez/);
    expect(`${a?.title} ${a?.body}`).toMatch(/C-001/);
    expect(a?.body).toMatch(/sala 1/);
  });

  it("rechamar avisa de novo, um aviso por rechamada", async () => {
    await seat(c.slug, c.e1, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e1}/recall`, c.nurse, {});
    await seat(c.slug, c.e1, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e1}/recall`, c.nurse, {});
    const recalls = (await notices()).filter((x) => x.kind === "recalled");
    expect(recalls).toHaveLength(2);
    expect(recalls[0]).toMatchObject({ patientId: accounts.Ana?.patientId, state: "pending" });
    expect(recalls[0]?.title).toMatch(/chamando você de novo/);
    expect(`${recalls[0]?.title} ${recalls[0]?.body}`).toMatch(/C-001/);
    expect(recalls[0]?.body).toMatch(/sala 1/);
  });

  it("a varredura gera o 'venha agora' uma vez só e envia; sem token fica no_device", async () => {
    await seat(c.slug, c.e2, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e2}/call`, c.nurse, {});
    const e = sender();
    await sweepMunicipality(db(), Date.now(), e.send);
    expect(await patientOf("Carla")).toEqual(["queue_opened", "come_now"]);
    expect(await patientOf("Davi")).toEqual(["queue_opened", "come_now"]);
    // A tela do app concorda com o push: "venha agora", com a hora para chegar (AD-080).
    const mine = await app("GET", `/v1/municipalities/${c.slug}/mine`, accounts.Davi?.cookie);
    expect(mine.body[0]?.arrivalDeadline).toEqual(expect.any(String));
    expect(mine.body[0]?.turnLost).toBe(false);
    expect(e.sent.map((x) => `${x.data.kind}:${x.for}`).sort()).toEqual([
      "come_now:ExponentPushToken[Carla]",
      "queue_opened:ExponentPushToken[Ana]",
      "queue_opened:ExponentPushToken[Carla]",
      "recalled:ExponentPushToken[Ana]",
    ]);
    // AD-074: aqui nada saiu na hora (os testes não ligam o envio na hora), então "sua vez" e as duas
    // rechamadas chegam atrasadas juntas: vai só a última, as outras ficam como `stale`.
    const calls = (await notices()).filter((a) => a.patientId === accounts.Ana?.patientId && a.kind !== "queue_opened");
    expect(calls.map((a) => `${a.kind}:${a.state}`)).toEqual(["your_turn:stale", "recalled:stale", "recalled:sent"]);
    const byKind = Object.fromEntries((await notices()).map((a) => [`${a.kind}:${a.patientId}`, a.state]));
    expect(byKind[`your_turn:${accounts.Bruno?.patientId}`]).toBe("no_device");
    expect(byKind[`your_turn:${accounts.Ana?.patientId}`]).toBe("stale");

    const other = sender();
    await sweepMunicipality(db(), Date.now(), other.send);
    expect(other.sent).toEqual([]);
    expect((await notices()).length).toBe(10); // 4 da abertura + sua vez (2), 2 rechamadas, 2 "venha agora"
  });

  it("AD-057: a varredura grava a hora do 'venha agora' no dia; o prazo de chegada conta dela", async () => {
    const day = await readDay(db(), c.sessionId);
    const id = (n: string) => day?.items.find((i) => i.entryId === entries[n])?.id;
    expect(day?.comeNow).toEqual([
      { itemId: id("Carla"), queueId: c.queueId, at: expect.any(Number) },
      { itemId: id("Davi"), queueId: c.queueId, at: expect.any(Number) },
    ]);
  });

  it("'você foi pulado' com nova tentativa quando o envio falha", async () => {
    await seat(c.slug, c.e1, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e1}/no-show`, c.nurse, {});
    expect(await patientOf("Ana")).toEqual(["queue_opened", "your_turn", "recalled", "recalled", "skipped"]);
    const now = Date.now();
    await sweepMunicipality(db(), now, sender(true).send);
    const [skip] = (await notices()).filter((a) => a.kind === "skipped");
    expect(skip).toMatchObject({ state: "pending", attempts: 1 });
    expect(skip?.nextAttemptAt.getTime()).toBeGreaterThan(now);

    const early = sender();
    await sweepMunicipality(db(), now + 1000, early.send);
    expect(early.sent).toEqual([]);
    const after = sender();
    await sweepMunicipality(db(), now + 10 * 60_000, after.send);
    expect(after.sent.map((x) => x.for)).toEqual(["ExponentPushToken[Ana]"]);
    const [sent] = await db()
      .select()
      .from(notice)
      .where(eq(notice.id, skip?.id as string));
    expect(sent?.state).toBe("sent");
  });
  it("AD-074: a nova tentativa de uma chamada só sai enquanto a fila espera a pessoa entrar na sala", async () => {
    // Bruno foi chamado na sala 2 (sem aparelho naquela hora); agora tem aparelho.
    const r = await app("PUT", "/v1/patient/push", accounts.Bruno?.cookie, { token: "ExponentPushToken[Bruno]" });
    expect(r.status).toBe(200);
    const day = await readDay(db(), c.sessionId);
    const bruno = day?.items.find((i) => i.entryId === entries.Bruno);
    const [mine] = await db()
      .insert(notice)
      .values({
        key: `sua_vez:${bruno?.id}:${Date.now()}`,
        patientId: accounts.Bruno?.patientId as string,
        entryId: entries.Bruno,
        kind: "your_turn",
        title: "é a sua vez!",
        body: "sala 2",
      })
      .returning({ id: notice.id });
    const id = mine?.id as string;
    const state = async () => (await db().select().from(notice).where(eq(notice.id, id)))[0];

    // O envio falha: volta como nova tentativa.
    const now = Date.now();
    await sweepMunicipality(db(), now, sender(true).send);
    expect(await state()).toMatchObject({ state: "pending", attempts: 1 });

    // Bruno entrou na sala ("Compareceu") antes da nova tentativa: o aviso perdeu a hora.
    await seat(c.slug, c.e2, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e2}/showed-up`, c.nurse, {});
    const after = sender();
    await sweepMunicipality(db(), now + 10 * 60_000, after.send);
    expect(after.sent).toEqual([]);
    expect((await state())?.state).toBe("stale");
  });

  it("o envio acontece fora da transação: durante o envio o aviso não fica travado, e sai uma vez só", async () => {
    const [mine] = await db()
      .insert(notice)
      .values({
        key: `teste:${Date.now()}`,
        patientId: accounts.Ana?.patientId as string,
        kind: "test",
        title: "t",
        body: "b",
      })
      .returning({ id: notice.id });
    let lockedDuringSend: boolean | null = null;
    const sent: Sending[] = [];
    await sweepMunicipality(db(), Date.now(), async (list) => {
      sent.push(...list);
      lockedDuringSend = await db()
        .transaction(async (tx) => {
          await tx.execute(sql`select id from notice where id = ${mine?.id} for update nowait`);
          return false;
        })
        .catch(() => true);
      return list.map(() => ({ ok: true as const }));
    });
    expect(lockedDuringSend).toBe(false);
    expect(sent.filter((x) => x.title === "t")).toHaveLength(1);
    const [row] = await db()
      .select()
      .from(notice)
      .where(eq(notice.id, mine?.id as string));
    expect(row).toMatchObject({ state: "sent", attempts: 1 });
  });

  /** As estações dão sinal de vida em `at` (o painel aberto lê a estação a cada 3 s). */
  const signal = (at: number) =>
    db()
      .update(room)
      .set({ lastSignalAt: new Date(at) });
  /** A varredura girando a cada minuto, com a unidade dando sinal, de `from` até `to`. */
  async function sweepUntil(from: number, to: number, send = sender().send) {
    for (let t = from; t <= to; t += 60_000) {
      await signal(t);
      await sweepMunicipality(db(), t, send);
    }
  }

  it("AD-076: passado o prazo do 'venha agora', a varredura avisa 'perdeu a vez' uma vez só", async () => {
    // Os testes acima saltam o relógio da varredura sem sinal das estações (o que pode virar queda e estender
    // o prazo): a varredura vai até bem depois dos 30 min.
    const start = Date.now();
    const later = start + 45 * 60_000;
    const e = sender();
    // AD-081 (UN3): com a Ana esperando na unidade à frente dela, a Carla ainda guarda o lugar depois do prazo.
    await sweepUntil(start, later, e.send);
    expect(await patientOf("Carla")).toEqual(["queue_opened", "come_now"]);
    // A Ana é chamada: a vez da Carla chegou e ela não está, então perde a vez.
    await seat(c.slug, c.e1, c.nurse);
    await c.request("POST", `/v1/panel/rooms/${c.e1}/call`, c.nurse, {});
    await sweepUntil(later + 60_000, later + 60_000, e.send);
    expect(await patientOf("Carla")).toEqual(["queue_opened", "come_now", "turn_lost"]);
    expect(e.sent.filter((x) => x.data.kind === "turn_lost").map((x) => x.for)).toEqual(["ExponentPushToken[Carla]"]);
    const day = await readDay(db(), c.sessionId);
    const carla = day?.items.find((i) => i.entryId === entries.Carla);
    expect(day?.comeNow?.find((a) => a.itemId === carla?.id)?.turnLostAt).toBeGreaterThan(start);
    await sweepUntil(later + 2 * 60_000, later + 2 * 60_000);
    expect(await patientOf("Carla")).toEqual(["queue_opened", "come_now", "turn_lost"]);
  });

  it("PV5: unidade sem TV e estações sem sinal por mais de 10 min entra em modo manual; o sinal volta e fecha", async () => {
    const t0 = ((await readDay(db(), c.sessionId))?.lastSweepAt ?? Date.now()) + 60_000;
    await sweepUntil(t0, t0);
    // Sem TV, a aba da estação pode estar só em segundo plano: 3 min de silêncio ainda não é queda.
    await sweepMunicipality(db(), t0 + 3 * 60_000, sender().send);
    expect((await readDay(db(), c.sessionId))?.outages?.some((o) => o.end === null)).not.toBe(true);
    // Sem sinal desde t0: 11 min depois a unidade caiu.
    await sweepMunicipality(db(), t0 + 11 * 60_000, sender().send);
    expect((await readDay(db(), c.sessionId))?.outages?.at(-1)).toEqual({ start: t0, end: null });
    const mine = await app("GET", `/v1/municipalities/${c.slug}/mine`, accounts.Davi?.cookie);
    expect(mine.body[0]?.estimate).toEqual({ kind: "manual_mode" });
    await sweepUntil(t0 + 12 * 60_000, t0 + 12 * 60_000);
    expect((await readDay(db(), c.sessionId))?.outages?.at(-1)).toEqual({ start: t0, end: t0 + 12 * 60_000 });
  });

  it("PV5: a estação lida no painel dá sinal de vida", async () => {
    await db().update(room).set({ lastSignalAt: null }).where(eq(room.id, c.e1));
    const before = Date.now();
    const op = await c.request("GET", `/v1/panel/rooms/${c.e1}/operation`, c.nurse);
    expect(op.status).toBe(200);
    const [row] = await db().select().from(room).where(eq(room.id, c.e1));
    expect(row?.lastSignalAt?.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it("PV5: o servidor reiniciado depois de mais de 3 min fora do ar conta como queda; um giro lento não", async () => {
    const before = (await readDay(db(), c.sessionId))?.lastSweepAt ?? 0;
    const slow = before + 10 * 60_000;
    await signal(slow);
    await sweepMunicipality(db(), slow, sender().send, () => {}, 0);
    const outages = (await readDay(db(), c.sessionId))?.outages?.length;
    const back = slow + 20 * 60_000;
    await signal(back + 60_000);
    await sweepMunicipality(db(), back + 60_000, sender().send, () => {}, back);
    const day = await readDay(db(), c.sessionId);
    expect(day?.outages?.length).toBe((outages ?? 0) + 1);
    // Até o primeiro giro depois da volta (ninguém olhava a unidade entre a volta e ele).
    expect(day?.outages?.at(-1)).toEqual({ start: slow, end: back + 60_000 });
  });

  it("PV5: o sinal da unidade separa a TV pareada (só ela conta quando existe) das estações", async () => {
    const before = await sessionSignal(db(), c.sessionId);
    expect(before.hasTv).toBe(false);
    const at = new Date();
    const [row] = await db()
      .insert(tv)
      .values({ code: "123456", tokenHash: `pv5-${Date.now()}`, unitId: c.unitId, pairedAt: at, lastSignalAt: at })
      .returning({ id: tv.id });
    try {
      const after = await sessionSignal(db(), c.sessionId);
      expect(after).toMatchObject({ hasTv: true, tvSignalAt: at.getTime() });
    } finally {
      // A unidade do cenário é compartilhada: sem a TV, os testes seguintes seguem a regra das estações.
      await db()
        .delete(tv)
        .where(eq(tv.id, row?.id as string));
    }
  });
});
