import { EventEmitter } from "node:events";
import { closeOnSignals } from "infra/shutdown";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function scene(close: () => Promise<void>) {
  const proc = Object.assign(new EventEmitter(), { exit: vi.fn() });
  const log = { info: vi.fn(), error: vi.fn() };
  closeOnSignals({ close, log }, proc, 10_000);
  return { proc, log };
}

describe("deploy: a API desliga com calma ao receber o sinal de parar", () => {
  it("SIGTERM fecha o app (a varredura termina a rodada, as telas são avisadas, os bancos fecham) e sai com 0", async () => {
    const close = vi.fn(async () => {});
    const s = scene(close);
    s.proc.emit("SIGTERM");
    await vi.advanceTimersByTimeAsync(0);
    expect(close).toHaveBeenCalledTimes(1);
    expect(s.proc.exit).toHaveBeenCalledWith(0);
  });

  it("SIGINT (Ctrl+C) também", async () => {
    const close = vi.fn(async () => {});
    const s = scene(close);
    s.proc.emit("SIGINT");
    await vi.advanceTimersByTimeAsync(0);
    expect(s.proc.exit).toHaveBeenCalledWith(0);
  });

  it("fechar que trava: sai com 1 depois do prazo, sem ficar preso", async () => {
    const s = scene(() => new Promise(() => {}));
    s.proc.emit("SIGTERM");
    await vi.advanceTimersByTimeAsync(9_999);
    expect(s.proc.exit).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(s.proc.exit).toHaveBeenCalledWith(1);
  });

  it("fechar que falha: registra e sai com 1", async () => {
    const s = scene(async () => Promise.reject(new Error("caiu")));
    s.proc.emit("SIGTERM");
    await vi.advanceTimersByTimeAsync(0);
    expect(s.log.error).toHaveBeenCalled();
    expect(s.proc.exit).toHaveBeenCalledWith(1);
  });

  it("um segundo sinal durante o fechamento sai na hora (quem manda insiste)", async () => {
    const close = vi.fn(() => new Promise<void>(() => {}));
    const s = scene(close);
    s.proc.emit("SIGTERM");
    s.proc.emit("SIGINT");
    expect(close).toHaveBeenCalledTimes(1);
    expect(s.proc.exit).toHaveBeenCalledWith(1);
  });
});
