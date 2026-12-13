import { describe, expect, it, vi } from "vitest";
import { fitTv, SEND_FAILED, sendSiteWaitlist } from "@/lib/site-waitlist";

const URL_ = "http://api.test/v1/site-waitlist";
const valid = {
  name: "Ana Souza",
  role: "health_secretary",
  city: "Areial, PB",
  email: "ana@prefeitura.gov.br",
  phone: "",
};
const reply = (status: number, body?: unknown) =>
  vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }));

describe("AD-094: envio da lista de espera do site", () => {
  it("com campos errados, aponta cada um e nem chama a API", async () => {
    const fetch = reply(201);
    const r = await sendSiteWaitlist({ ...valid, name: " ", email: "ana@" }, URL_, fetch);
    expect(r).toEqual({
      kind: "invalid",
      fields: {
        name: "Escreva o seu nome.",
        email: "Escreva um e-mail válido, por exemplo ana@prefeitura.gov.br.",
      },
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("envia o que o contrato aceita e confirma com o município e o e-mail", async () => {
    const fetch = reply(201, { status: "ok" });
    const r = await sendSiteWaitlist({ ...valid, email: " Ana@Prefeitura.gov.br " }, URL_, fetch);
    expect(r).toEqual({ kind: "ok", city: "Areial, PB", email: "ana@prefeitura.gov.br" });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(URL_);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      name: "Ana Souza",
      role: "health_secretary",
      city: "Areial, PB",
      email: "ana@prefeitura.gov.br",
    });
  });

  it("a recusa da API com campos vira o erro de cada campo", async () => {
    const r = await sendSiteWaitlist(
      valid,
      URL_,
      reply(400, { error: "invalid_input", fields: { email: ["e-mail ruim"] } }),
    );
    expect(r).toEqual({ kind: "invalid", fields: { email: "e-mail ruim" } });
  });

  it("o limite por hora mostra a mensagem da API", async () => {
    const message = "Muitas inscrições deste endereço em pouco tempo. Tente de novo mais tarde.";
    const r = await sendSiteWaitlist(valid, URL_, reply(429, { error: "site_waitlist_limit", message }));
    expect(r).toEqual({ kind: "failed", message });
  });

  it("sem rede ou com erro do servidor, pede para tentar de novo", async () => {
    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await sendSiteWaitlist(valid, URL_, offline)).toEqual({ kind: "failed", message: SEND_FAILED });
    expect(await sendSiteWaitlist(valid, URL_, reply(500, { error: "internal_error" }))).toEqual({
      kind: "failed",
      message: SEND_FAILED,
    });
  });
});

describe("a TV da abertura encaixada na largura", () => {
  it("larga: a tela inteira de 1000×562, na escala da moldura", () => {
    expect(fitTv(1028)).toEqual({ small: false, scale: 1, height: 594 });
  });

  it("estreita (abaixo de 440 px): só a chamada e o QR, numa tela de 600 de largura", () => {
    const fit = fitTv(328, 300);
    expect(fit.small).toBe(true);
    expect(fit.scale).toBeCloseTo(0.5);
    expect(fit.height).toBeCloseTo(182);
  });
});
