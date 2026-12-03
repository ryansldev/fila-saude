import path from "node:path";
import { fileURLToPath } from "node:url";
import autoload from "@fastify/autoload";
import Fastify, { type FastifyInstance } from "fastify";
import { attemptErrors } from "infra/auth/attempts";
import { trustProxyOption } from "infra/auth/fastify";
import { patientPlugin } from "infra/auth/patient-session";
import database from "infra/database";
import { tenantSource } from "infra/database/tenants";
import env from "infra/env";
import { handleError, notFound } from "infra/errors";
import { registerLive } from "infra/live/route";
import { sendAfterWrites } from "infra/notices/send-now";
import { expoSender, type Sender, startSweep } from "infra/notices/sweep";
import { serializerCompiler, validatorCompiler } from "infra/openapi/compilers";
import { registerOpenApi } from "infra/openapi/document";
import { registerRoutes } from "infra/panel/action";
import { panelCors } from "infra/panel/cors";
import { panelLogin } from "infra/panel/guard";
import { activeMunicipalities } from "infra/queue/app";
import tenantPlugin from "infra/tenant/plugin";

const root = path.dirname(fileURLToPath(import.meta.url));

// Monta o app sem `listen` (servidor e testes de infra usam o mesmo).
// `background: false` não liga a varredura dos avisos; `openapi` monta a referência da API (nos testes e
// no `npm run docs:openapi`; produção não a serve). `sender` troca o envio dos push (testes); sem ele, a
// Expo, menos nos testes e com `background: false`, onde nada sai.
export async function buildApp(
  options: { logger?: boolean; background?: boolean; openapi?: boolean; sender?: Sender } = {},
): Promise<FastifyInstance> {
  // AD-064: só os proxies de TRUSTED_PROXIES informam o IP do cliente (`req.ip`); sem eles, vale a conexão.
  const app = Fastify({
    logger: options.logger ?? true,
    trustProxy: trustProxyOption(env.TRUSTED_PROXIES),
  });

  // AD-063: erros da contagem de tentativas que não derrubam o pedido vão para o log do app.
  attemptErrors.log = (err, what) => app.log.error({ err }, what);

  // DOC2: as rotas declaram os schemas Zod no Fastify (validação, resposta e a referência da API).
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(handleError);
  app.setNotFoundHandler(notFound);
  registerRoutes(app);
  panelLogin(app);
  panelCors(app);

  // T1.7 / PD-03: um pool por município, em LRU; fechado junto com o app. No modo single (PD-12), um
  // pool só, para TENANT_DATABASE_URL, sem consultar o catálogo do central.
  const pools = tenantSource({
    mode: env.TENANT_MODE,
    max: 50,
    connectionsByTenant: 5,
    central: database,
    ttlCatalogMs: env.TENANT_CACHE_TTL_MS,
    ...(env.TENANT_SLUG ? { fixedSlug: env.TENANT_SLUG } : {}),
    ...(env.TENANT_DATABASE_URL ? { fixedUrl: env.TENANT_DATABASE_URL } : {}),
    timeZone: env.TENANT_TIME_ZONE,
  });
  app.addHook("onClose", () => pools.close());

  // PD-50: avisos do tempo e envio dos push; fora dos testes (lá a função é chamada direto).
  const background = process.env.NODE_ENV !== "test" && options.background !== false;
  // AD-074: o push sai logo depois do pedido que gravou o aviso; a varredura fica para o resto.
  const poolOf = async (slug: string) => (await pools.get(slug))?.db ?? null;
  sendAfterWrites(app, options.sender ?? (background ? expoSender : null), poolOf);
  if (background) {
    const stop = startSweep(
      async () => (env.TENANT_SLUG ? [env.TENANT_SLUG] : (await activeMunicipalities()).map((m) => m.slug)),
      poolOf,
      (error, slug) => app.log.error({ err: error, slug }, "varredura"),
    );
    // Antes dos `onClose` (que fecham os bancos), espera a rodada em andamento.
    app.addHook("preClose", async () => stop());
  }

  // PD-15: `app.requireTenant` resolve o tenant pelo Host e pelo caminho (`municipalities/:slug`).
  const resolution = {
    mode: env.TENANT_MODE,
    domainBase: env.TENANT_BASE_DOMAIN,
    ...(env.TENANT_SLUG ? { fixedSlug: env.TENANT_SLUG } : {}),
  };
  app.register(tenantPlugin, { pools, config: resolution });
  patientPlugin(app);
  // Tempo real (plano do WebSocket): o canal `/v1/live`, fora da referência da API.
  registerLive(app, { pools, config: resolution });

  // DOC2: a referência da API (`npm run docs:openapi`) sai das rotas registradas daqui em diante.
  if (options.openapi ?? process.env.NODE_ENV === "test") registerOpenApi(app);

  // `routeParams`: pastas `_slug` viram `:slug` (PD-15, `/v1/municipalities/:slug/…`).
  app.register(autoload, { dir: path.join(root, "routes"), routeParams: true });

  // PD-19: rotas só de teste nunca existem fora de NODE_ENV=test.
  if (process.env.NODE_ENV === "test") {
    app.register(autoload, {
      dir: path.join(root, "test-routes"),
      routeParams: true,
      options: { prefix: "/v1/test" },
    });
  }

  return app;
}
