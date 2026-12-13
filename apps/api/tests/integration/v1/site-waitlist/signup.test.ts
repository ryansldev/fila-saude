import { createHmac } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { ipKey } from "infra/auth/ip";
import database from "infra/database";
import { attempt } from "infra/database/central/schema/attempt";
import { siteWaitlistSignup } from "infra/database/central/schema/site-waitlist";
import env from "infra/env";
import webserver from "infra/webserver";
import orchestrator from "tests/orchestrator";
import { beforeAll, describe, expect, it } from "vitest";

const run = Date.now().toString(36);
const email = (n: string) => `ana.${n}.${run}@prefeitura.gov.br`;
const valid = { name: "Ana Souza", role: "health_secretary", city: "Areial, PB", email: email("a") };

async function post(body: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(`${webserver.origin}/v1/site-waitlist`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : undefined };
}

const rows = (address: string) =>
  database.select().from(siteWaitlistSignup).where(eq(siteWaitlistSignup.email, address));

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  // AD-094: a contagem por IP desta rota começa limpa (os testes vêm todos do mesmo IP).
  // As chaves são o HMAC (AD-063); o pedido local chega por IPv4 ou IPv6.
  const keys = ["127.0.0.1", "::1"].map((ip) =>
    createHmac("sha256", env.BETTER_AUTH_SECRET)
      .update(`sliding:site-waitlist:${ipKey(ip)}`)
      .digest("hex"),
  );
  await database.delete(attempt).where(inArray(attempt.key, keys));
});

describe("AD-094: lista de espera do site (POST /v1/site-waitlist)", () => {
  it("grava a inscrição de quem decide pela saúde do município", async () => {
    const r = await post({ ...valid, phone: "(83) 99999-0000" });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ status: "ok" });
    const [row] = await rows(valid.email);
    expect(row).toMatchObject({
      name: "Ana Souza",
      role: "health_secretary",
      city: "Areial, PB",
      phone: "(83) 99999-0000",
    });
  });

  it("a mesma pessoa de novo atualiza a linha, sem duplicar (o e-mail sem diferença de maiúsculas)", async () => {
    const address = email("b");
    await post({ ...valid, email: address });
    const r = await post({ ...valid, email: address.toUpperCase(), city: "Remígio, PB" });
    expect(r.status).toBe(201);
    const found = await rows(address);
    expect(found).toHaveLength(1);
    expect(found[0]?.city).toBe("Remígio, PB");
    expect(found[0]?.phone).toBeNull();
  });

  it("recusa a inscrição inválida com o erro de cada campo", async () => {
    const r = await post({ name: "", role: "patient", city: "Areial, PB", email: "ana@" });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_input");
    expect(Object.keys(r.body.fields).sort()).toEqual(["email", "name", "role"]);
  });

  it("libera o CORS só para a origem do site", async () => {
    const site = env.SITE_ORIGIN as string;
    const pre = await fetch(`${webserver.origin}/v1/site-waitlist`, {
      method: "OPTIONS",
      headers: {
        origin: site,
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-origin")).toBe(site);
    expect(pre.headers.get("access-control-allow-credentials")).toBeNull();
    const other = await post({ ...valid, email: email("c") }, { origin: "https://outro.exemplo" });
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("limita as inscrições por IP em uma hora", async () => {
    let status = 0;
    for (let i = 0; i < 12 && status !== 429; i++) status = (await post({ ...valid, email: email(`l${i}`) })).status;
    expect(status).toBe(429);
    const r = await post({ ...valid, email: email("depois") });
    expect(r.body.error).toBe("site_waitlist_limit");
  });
});
