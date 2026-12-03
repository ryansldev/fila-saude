import { panelOrigin } from "infra/panel/origin";
import webserver from "infra/webserver";
import orchestrator from "tests/orchestrator";
import { CAPTCHA_OK, queueScenario, ROUTINE, signUpPerson } from "tests/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let c: Awaited<ReturnType<typeof queueScenario>>;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  c = await queueScenario();
});
afterAll(() => orchestrator.dropMunicipalities());

type Message = { type: string; status?: number; body?: unknown };

/** Abre o canal no Host do município e guarda as mensagens e o fechamento. */
function live(slug: string | null, headers: Record<string, string> = {}) {
  const url = new URL(webserver.origin);
  if (slug) url.hostname = `${slug}.localhost`;
  url.protocol = "ws:";
  url.pathname = "/v1/live";
  // O `WebSocket` do Node (undici) aceita cabeçalhos: o cookie e a origem do painel, como o navegador manda.
  const ws = new WebSocket(url, { headers } as unknown as string[]);
  const messages: Message[] = [];
  const waiting: { test: (m: Message) => boolean; resolve: (m: Message) => void }[] = [];
  let closed: { code: number; reason: string } | null = null;
  const closing = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.addEventListener("close", (e) => {
      closed = { code: e.code, reason: e.reason };
      resolve(closed);
    });
  });
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(String(e.data)) as Message;
    messages.push(m);
    for (const w of [...waiting]) {
      if (w.test(m)) {
        waiting.splice(waiting.indexOf(w), 1);
        w.resolve(m);
      }
    }
  });
  const opened = new Promise<void>((resolve) => ws.addEventListener("open", () => resolve()));
  return {
    ws,
    messages,
    closing,
    get closed() {
      return closed;
    },
    async watch(path: string, token?: string) {
      await opened;
      ws.send(JSON.stringify({ type: "watch", path, ...(token ? { token } : {}) }));
    },
    next(test: (m: Message) => boolean = () => true, ms = 5_000) {
      const found = messages.find(test);
      if (found) {
        messages.splice(messages.indexOf(found), 1);
        return Promise.resolve(found);
      }
      return new Promise<Message>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`sem mensagem em ${ms} ms`)), ms);
        waiting.push({
          test,
          resolve: (m) => {
            clearTimeout(t);
            messages.splice(messages.indexOf(m), 1);
            resolve(m);
          },
        });
      });
    },
  };
}

const panel = (cookie: string) => ({ cookie, origin: panelOrigin(c.slug) });

/** A tela sem a hora do servidor (cada montagem tem a sua). */
const withoutNow = (body: unknown) => {
  const { now: _, ...rest } = body as Record<string, unknown>;
  return rest;
};

describe("tempo real: o canal /v1/live", () => {
  it("a estação recebe a tela igual à da consulta e, quando a fila muda, a nova sem pedir", async () => {
    const path = `/v1/panel/stations/${c.e1}/operation`;
    const s = live(c.slug, panel(c.nurse));
    await s.watch(path);
    const first = await s.next();
    expect(first.type).toBe("view");
    expect(withoutNow(first.body)).toEqual(withoutNow((await c.request("GET", path, c.nurse)).body));

    await c.request("POST", `/v1/panel/sessions/${c.sessionId}/open`, c.admin);
    const opened = await s.next((m) => m.type === "view");
    expect(withoutNow(opened.body)).not.toEqual(withoutNow(first.body));

    // Uma inscrição na sessão aberta entra na fila: a estação passa a ver 1 a caminho.
    await signUpPerson(c.slug, c.sessionId, "Ana Souza");
    const now = await s.next((m) => m.type === "view");
    expect(now.body).toMatchObject({ remote: 1, onTheWay: [{ name: "Ana" }] });
    s.ws.close();
  });

  it("WS2: cada tela diz de que é (x-live-topics), para o aviso de outra unidade não remontá-la", async () => {
    const units = async (r: Promise<{ headers?: Headers }>) => (await r).headers?.get("x-live-topics");
    const unit = `u:${c.unitId}`;
    expect(await units(c.request("GET", `/v1/panel/stations/${c.e1}/operation`, c.nurse))).toBe(unit);
    expect(await units(c.request("GET", `/v1/panel/units/${c.unitId}/today-queue`, c.admin))).toBe(unit);
    expect(await units(c.request("GET", `/v1/panel/units/${c.unitId}/signal-alerts`, c.admin))).toBe(unit);
    // O "meus" do app: a conta e as unidades das inscrições dela (nenhuma, antes de se inscrever).
    const ana = await orchestrator.loginPatient();
    const mine = () =>
      fetch(`${webserver.origin}/v1/municipalities/${c.slug}/mine`, { headers: { cookie: ana.cookie } });
    expect(await units(mine())).toBe(`p:${ana.patientId}`);
    const signUp = await fetch(`${webserver.origin}/v1/municipalities/${c.slug}/sessions/${c.sessionId}/sign-ups`, {
      method: "POST",
      headers: { cookie: ana.cookie, "content-type": "application/json", ...CAPTCHA_OK },
      body: JSON.stringify({ forWhom: { kind: "me" }, answers: ROUTINE }),
    });
    expect(signUp.status).toBe(201);
    expect(await units(mine())).toBe(`p:${ana.patientId},${unit}`);
  });

  it("uma mudança fora da fila (renomear a estação) também chega na hora, sem esperar o ping", async () => {
    const path = `/v1/panel/stations/${c.e2}/operation`;
    const s = live(c.slug, panel(c.nurse));
    await s.watch(path);
    await s.next((m) => m.type === "view");
    expect((await c.request("PATCH", `/v1/panel/stations/${c.e2}`, c.admin, { name: "Sala 2B" })).status).toBe(200);
    const renamed = await s.next((m) => m.type === "view", 3_000);
    expect(renamed.body).toMatchObject({ station: { name: "Sala 2B" } });
    s.ws.close();
  });

  it("o cookie do painel vindo de um site de fora não vale: 401 e fecha com 4401", async () => {
    const s = live(c.slug, { cookie: c.nurse, origin: "https://site-de-fora.com" });
    await s.watch(`/v1/panel/stations/${c.e1}/operation`);
    expect(await s.next()).toMatchObject({ type: "error", status: 401 });
    expect(await s.closing).toMatchObject({ code: 4401 });
  });

  it("tela fora da lista: fecha com 4404", async () => {
    const s = live(c.slug, panel(c.nurse));
    await s.watch("/v1/panel/users");
    expect(await s.closing).toEqual({ code: 4404, reason: "not_watchable" });
  });

  it("o app assiste o 'meus' com o token, sem cookie nem Origin", async () => {
    const data = orchestrator.registrationData();
    const json = { "content-type": "application/json" };
    await fetch(`${webserver.origin}/v1/auth/sign-up/email`, {
      method: "POST",
      headers: json,
      body: JSON.stringify(data),
    });
    const login = await fetch(`${webserver.origin}/v1/auth/sign-in/username`, {
      method: "POST",
      headers: json,
      body: JSON.stringify({ username: data.cpf, password: data.password }),
    });
    const token = login.headers.get("set-auth-token") as string;
    const s = live(null);
    await s.watch(`/v1/municipalities/${c.slug}/mine`, token);
    expect(await s.next()).toEqual({ type: "view", body: [] });
    s.ws.close();
  });

  it("a mesma conta em outro aparelho: a inscrição nova, numa unidade que a tela não tinha, chega na hora", async () => {
    const data = orchestrator.registrationData();
    const json = { "content-type": "application/json" };
    await fetch(`${webserver.origin}/v1/auth/sign-up/email`, {
      method: "POST",
      headers: json,
      body: JSON.stringify(data),
    });
    const login = await fetch(`${webserver.origin}/v1/auth/sign-in/username`, {
      method: "POST",
      headers: json,
      body: JSON.stringify({ username: data.cpf, password: data.password }),
    });
    const token = login.headers.get("set-auth-token") as string;
    const s = live(null);
    await s.watch(`/v1/municipalities/${c.slug}/mine`, token);
    expect(await s.next()).toEqual({ type: "view", body: [] });
    const r = await fetch(`${webserver.origin}/v1/municipalities/${c.slug}/sessions/${c.sessionId}/sign-ups`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, ...json, ...CAPTCHA_OK },
      body: JSON.stringify({ forWhom: { kind: "me" }, answers: ROUTINE }),
    });
    expect(r.status).toBe(201);
    const after = await s.next((m) => m.type === "view", 3_000);
    expect(after.body).toHaveLength(1);
    s.ws.close();
  });
});
