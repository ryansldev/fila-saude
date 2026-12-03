/**
 * Tempo real: no máximo `max` montagens de tela ao mesmo tempo. Um aviso pode remontar centenas de telas de uma
 * vez, cada uma com consultas no banco; sem limite, elas tomariam o pool do município e o "chamar próximo" da
 * recepção esperaria atrás delas. Na fila de espera, as telas da equipe (painel e TV, `urgent`) vão na frente das
 * do paciente.
 */
export class MountLimiter {
  private running = 0;
  private readonly urgent: (() => void)[] = [];
  private readonly normal: (() => void)[] = [];

  constructor(private readonly max: number) {}

  /** Ninguém montando nem esperando: quem guarda um por município pode descartá-lo. */
  get idle(): boolean {
    return this.running === 0;
  }

  async run<T>(fn: () => Promise<T>, urgent: boolean): Promise<T> {
    if (this.running >= this.max) {
      await new Promise<void>((resolve) => (urgent ? this.urgent : this.normal).push(resolve));
    } else {
      this.running++;
    }
    try {
      return await fn();
    } finally {
      const next = this.urgent.shift() ?? this.normal.shift();
      // A vez passa direto para o próximo (sem soltar e pegar de novo, que deixaria outro furar a fila).
      if (next) next();
      else this.running--;
    }
  }
}
