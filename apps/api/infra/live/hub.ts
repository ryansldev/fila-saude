/**
 * Escuta os avisos de um município; devolve a função que para de escutar. `onLost`: a escuta caiu sozinha (o
 * banco reiniciou, a rede oscilou); não é chamada quando quem para é a função devolvida.
 */
export type Listen = (
  slug: string,
  onNotify: (topic: string) => void,
  onLost: () => void,
) => Promise<() => Promise<void>>;

/** Remonta a tela de um assinante (o erro é dele: não impede os outros). */
export type Refresh = () => unknown;
/** WS2: se o aviso deste assunto (unidade ou conta) interessa ao assinante; sem ela, todo aviso interessa. */
export type Wants = (topic: string) => boolean;
/** Derruba o assinante (a escuta caiu: sem avisos, ele volta a consultar até reconectar). */
export type Drop = () => void;

type Municipality = {
  subscribers: Map<Refresh, { wants: Wants | undefined; drop: Drop | undefined }>;
  /** Os assuntos avisados desde a última remontagem; `all` quando a escuta voltou (um aviso pode ter se perdido). */
  pending: Set<string> | "all";
  stop: Promise<() => Promise<void>>;
  timer: ReturnType<typeof setTimeout> | null;
  retry: ReturnType<typeof setTimeout> | null;
  /** Tentativas seguidas de voltar a escutar que falharam (a espera dobra a cada uma, até 30 s). */
  failures: number;
};

const MAX_RETRY_MS = 30_000;

/**
 * Tempo real: quem assiste cada município. Escuta o município (LISTEN) no primeiro assinante e para no último.
 * Avisos que chegam juntos (uma chamada mexe em várias sessões, o giro passa por todas) viram uma remontagem só,
 * `debounceMs` depois do primeiro, e só de quem assiste um dos assuntos avisados (WS2). A escuta que cai derruba os
 * assinantes (eles consultam até reconectar) e volta `retryMs` depois (dobrando a cada falha, até 30 s).
 */
export class LiveHub {
  private readonly municipalities = new Map<string, Municipality>();
  private closed = false;

  constructor(
    private readonly listen: Listen,
    private readonly debounceMs = 100,
    private readonly retryMs = 1_000,
  ) {}

  async add(slug: string, refresh: Refresh, wants?: Wants, drop?: Drop): Promise<() => Promise<void>> {
    let m = this.municipalities.get(slug);
    if (!m) {
      m = {
        subscribers: new Map(),
        pending: new Set(),
        stop: Promise.resolve(async () => {}),
        timer: null,
        retry: null,
        failures: 0,
      };
      this.municipalities.set(slug, m);
      m.stop = this.start(slug, m);
    }
    const mine = m;
    mine.subscribers.set(refresh, { wants, drop });
    try {
      await mine.stop;
    } catch (error) {
      // Sem escuta, ninguém deste município recebe aviso: a próxima conexão tenta de novo.
      mine.subscribers.delete(refresh);
      if (this.municipalities.get(slug) === mine && mine.subscribers.size === 0) this.municipalities.delete(slug);
      throw error;
    }
    return async () => {
      mine.subscribers.delete(refresh);
      if (mine.subscribers.size > 0 || this.municipalities.get(slug) !== mine) return;
      this.municipalities.delete(slug);
      if (mine.timer) clearTimeout(mine.timer);
      if (mine.retry) clearTimeout(mine.retry);
      await (await mine.stop.catch(() => async () => {}))();
    };
  }

  private start(slug: string, m: Municipality): Promise<() => Promise<void>> {
    return this.listen(
      slug,
      (topic) => this.changed(m, topic),
      () => this.lost(slug, m),
    );
  }

  /** A escuta caiu: volta depois de `retryMs` (se ainda há quem assista) e remonta todo mundo. */
  private lost(slug: string, m: Municipality) {
    if (this.closed || m.retry || this.municipalities.get(slug) !== m) return;
    // Sem a escuta, as telas só mudariam no ping: derruba quem sabe cair (volta a consultar e reconecta); quem
    // reconecta escuta de novo. A nova tentativa abaixo fica para quem não sabe cair.
    for (const { drop } of [...m.subscribers.values()]) drop?.();
    // Todos caíram e saíram: o município já não está no mapa, e uma tentativa agendada seguraria o desligamento.
    if (this.municipalities.get(slug) !== m) return;
    const wait = Math.min(MAX_RETRY_MS, this.retryMs * 2 ** m.failures);
    m.retry = setTimeout(() => {
      m.retry = null;
      if (this.closed || this.municipalities.get(slug) !== m) return;
      m.stop = this.start(slug, m);
      m.stop.then(
        () => {
          m.failures = 0;
          this.changed(m, "all");
        },
        () => {
          m.failures++;
          this.lost(slug, m);
        },
      );
    }, wait);
  }

  /** A API fechando: para todas as escutas e as novas tentativas. */
  async close(): Promise<void> {
    this.closed = true;
    const all = [...this.municipalities.values()];
    this.municipalities.clear();
    await Promise.all(
      all.map(async (m) => {
        if (m.timer) clearTimeout(m.timer);
        if (m.retry) clearTimeout(m.retry);
        await (await m.stop.catch(() => async () => {}))();
      }),
    );
  }

  private changed(m: Municipality, topic: string | "all") {
    if (topic === "all") m.pending = "all";
    else if (m.pending !== "all") m.pending.add(topic);
    if (m.timer) return;
    m.timer = setTimeout(() => {
      m.timer = null;
      const pending = m.pending;
      m.pending = new Set();
      for (const [refresh, { wants }] of m.subscribers) {
        if (pending !== "all" && wants && ![...pending].some(wants)) continue;
        try {
          Promise.resolve(refresh()).catch(() => {});
        } catch {
          // Segue para o próximo assinante.
        }
      }
    }, this.debounceMs);
  }
}
