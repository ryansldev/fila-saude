import websocket from "@fastify/websocket";
import type { FastifyInstance } from "fastify";
import type { TenantSource } from "infra/database/tenants";
import { panelOriginAllowed } from "infra/panel/cors";
import { type ResolutionConfig, resolveTenant } from "infra/tenant/resolve";
import { LiveConnection } from "./connection";
import { LiveHub } from "./hub";
import { MountLimiter } from "./limit";
import { pgListen } from "./listen";
import { LIVE_TOPICS_HEADER, topicsOf } from "./scope";
import { nextRefreshMs, watchedSlug } from "./views";

/** Como o Socket.IO: ping a cada 25 s (abaixo dos 30 s em que muita rede derruba conexão parada) e 20 s de espera. */
const PING_MS = 25_000;
const PONG_TIMEOUT_MS = 20_000;
/**
 * Montagens ao mesmo tempo por município: o pool do município tem 5 conexões (`connectionsByTenant`); com 2 para as
 * telas, sobram 3 para as ações.
 */
const MOUNTS_PER_MUNICIPALITY = 2;
const WATCH_TIMEOUT_MS = 10_000;

/**
 * Tempo real (plano do WebSocket): `GET /v1/live`. Cada conexão assiste uma tela, montada com a mesma rota HTTP
 * (`inject`, com o Host, o cookie do painel e o token da TV ou do app): a mesma autenticação, o mesmo formato e o
 * mesmo sinal de vida da consulta. O cookie só vai junto com a origem do painel do município (um site de fora não
 * abre o canal com a sessão de quem está logado). Fica fora da referência da API (é um protocolo, não uma rota).
 */
export function registerLive(app: FastifyInstance, options: { pools: TenantSource; config: ResolutionConfig }) {
  const hub = new LiveHub(pgListen(options.pools));
  // Deploy: a API que fecha para as escutas dos municípios (sem conexão nem nova tentativa sobrando).
  app.addHook("onClose", () => hub.close());
  const limiters = new Map<string, MountLimiter>();
  const limiterOf = (slug: string) => {
    let l = limiters.get(slug);
    if (!l) {
      l = new MountLimiter(MOUNTS_PER_MUNICIPALITY);
      limiters.set(slug, l);
    }
    return l;
  };
  const hostSlug = (host: string | undefined) => {
    const r = resolveTenant({ host, pathSlug: undefined }, options.config);
    return "slug" in r ? r.slug : null;
  };
  app.register(websocket, { options: { maxPayload: 4096 } });
  app.register(async (scope) => {
    scope.get("/v1/live", { websocket: true, schema: { hide: true } }, (socket, req) => {
      const host = req.headers.host;
      const origin = req.headers.origin;
      const cookie = req.headers.cookie && (!origin || panelOriginAllowed(origin, host)) ? req.headers.cookie : null;
      const connection = new LiveConnection({
        send: (m) => {
          if (socket.readyState === socket.OPEN) socket.send(m);
        },
        close: (code, reason) => socket.close(code, reason),
        view: async (path, token) => {
          // As telas do paciente (o "meus" do app) esperam atrás das da equipe (painel e TV).
          const urgent = watchedSlug(path) === null;
          const slug = watchedSlug(path) ?? hostSlug(host) ?? "";
          const r = await limiterOf(slug)
            .run(
              () =>
                app.inject({
                  method: "GET",
                  url: path,
                  remoteAddress: req.ip,
                  headers: {
                    ...(host ? { host } : {}),
                    ...(origin ? { origin } : {}),
                    ...(cookie ? { cookie } : {}),
                    ...(token ? { authorization: `Bearer ${token}` } : {}),
                  },
                }),
              urgent,
            )
            .finally(() => {
              // Descarta o limitador ocioso: o município vem do cliente (caminho ou Host) e pode ser inventado.
              if (limiters.get(slug)?.idle) limiters.delete(slug);
            });
          return {
            status: r.statusCode,
            body: r.body ? JSON.parse(r.body) : null,
            topics: topicsOf(r.headers[LIVE_TOPICS_HEADER]),
          };
        },
        subscribe: async (path, refresh, wants, drop) => {
          const slug = watchedSlug(path) ?? hostSlug(host);
          return slug ? hub.add(slug, refresh, wants, drop) : async () => {};
        },
        pingMs: PING_MS,
        pongTimeoutMs: PONG_TIMEOUT_MS,
        watchTimeoutMs: WATCH_TIMEOUT_MS,
        refreshIn: (path, body) => nextRefreshMs(path, body, Date.now()),
        onError: (err) => app.log.error({ err }, "tempo real: montagem da tela"),
      });
      socket.on("message", (data: { toString(): string }) => void connection.message(data.toString()));
      socket.on("close", () => void connection.stop());
      connection.start();
    });
  });
}
