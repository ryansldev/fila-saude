import type { TenantSource } from "infra/database/tenants";
import { Client, type ClientConfig, type Pool } from "pg";
import type { Listen } from "./hub";
import { LIVE_CHANNEL } from "./notify";

type ListenOptions = {
  /** Cria o cliente (os testes passam um de mentira). */
  client?: (config: ClientConfig) => Client;
  /** De quanto em quanto tempo a conexão da escuta é conferida. */
  healthMs?: number;
};

/**
 * Tempo real: escuta (LISTEN) os avisos do banco de um município numa conexão só dela, fora do pool (o pool do
 * município é trocado pelo LRU; uma conexão presa nele seguraria o fechamento). A conexão parada pode morrer calada
 * (NAT, firewall, sem aviso de fim): keepalive do TCP, prazo de 10 s nas consultas e um `select 1` a cada
 * `healthMs`; o que falhar dá a escuta como caída, e o hub escuta de novo.
 */
export function pgListen(pools: TenantSource, options: ListenOptions = {}): Listen {
  const create = options.client ?? ((config) => new Client(config));
  const healthMs = options.healthMs ?? 30_000;
  return async (slug, onNotify, onLost) => {
    const tenant = await pools.get(slug);
    if (!tenant) throw new Error(`município sem banco: ${slug}`);
    const client = create({
      ...(tenant.db.$client as Pool).options,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
      query_timeout: 10_000,
    });
    let stopping = false;
    let health: ReturnType<typeof setInterval> | null = null;
    const stop = async () => {
      stopping = true;
      if (health) clearInterval(health);
      await client.end().catch(() => {});
    };
    const lost = () => {
      if (stopping) return;
      void stop();
      onLost();
    };
    client.on("notification", (n) => {
      if (n.channel === LIVE_CHANNEL) onNotify(n.payload ?? "");
    });
    client.on("error", lost);
    client.on("end", lost);
    // Até escutar, a falha é de quem pediu (o erro sobe): o `end` de uma conexão que não abriu não é queda.
    stopping = true;
    try {
      await client.connect();
      await client.query(`listen ${LIVE_CHANNEL}`);
      stopping = false;
    } catch (error) {
      await stop();
      throw error;
    }
    health = setInterval(() => {
      client.query("select 1").catch(lost);
    }, healthMs);
    health.unref?.();
    return stop;
  };
}
