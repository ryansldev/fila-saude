import type { EventEmitter } from "node:events";

type Closable = {
  close(): Promise<unknown>;
  log: { info(message: string): void; error(details: unknown, message: string): void };
};

/**
 * Deploy: ao receber o sinal de parar (SIGTERM do Docker ou do systemd, SIGINT do Ctrl+C), fecha o app com calma: a
 * varredura termina a rodada em andamento, as telas ao vivo são avisadas (e reconectam na API nova) e os bancos
 * fecham. Se o fechamento travar, sai com 1 depois de `timeoutMs` (8 s: o Docker mata com 10 s); um segundo sinal
 * sai na hora.
 */
export function closeOnSignals(
  app: Closable,
  proc: EventEmitter & { exit(code: number): void } = process,
  timeoutMs = 8_000,
): void {
  let closing = false;
  const onSignal = (signal: string) => {
    if (closing) return proc.exit(1);
    closing = true;
    app.log.info(`${signal}: fechando a API`);
    const timer = setTimeout(() => {
      app.log.error({ timeoutMs }, "a API não fechou no prazo; saindo assim mesmo");
      proc.exit(1);
    }, timeoutMs);
    timer.unref?.();
    app.close().then(
      () => {
        clearTimeout(timer);
        proc.exit(0);
      },
      (err: unknown) => {
        clearTimeout(timer);
        app.log.error({ err }, "erro ao fechar a API");
        proc.exit(1);
      },
    );
  };
  proc.on("SIGTERM", () => onSignal("SIGTERM"));
  proc.on("SIGINT", () => onSignal("SIGINT"));
}
