import { MountLimiter } from "infra/live/limit";
import { describe, expect, it } from "vitest";

/** Uma montagem que só termina quando o teste manda. */
function pending() {
  let done = () => {};
  const promise = new Promise<void>((resolve) => {
    done = resolve;
  });
  return { promise, done };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("tempo real: o limite de montagens ao mesmo tempo", () => {
  it("no máximo `max` montagens juntas: as outras esperam a vez (o pool do banco sobra para as ações)", async () => {
    const limiter = new MountLimiter(2);
    const jobs = [pending(), pending(), pending()];
    const started: number[] = [];
    const runs = jobs.map((j, i) =>
      limiter.run(async () => {
        started.push(i);
        await j.promise;
        return i;
      }, false),
    );
    await tick();
    expect(started).toEqual([0, 1]);
    jobs[0]?.done();
    await tick();
    expect(started).toEqual([0, 1, 2]);
    jobs[1]?.done();
    jobs[2]?.done();
    expect(await Promise.all(runs)).toEqual([0, 1, 2]);
  });

  it("as telas da equipe (painel e TV) passam na frente das do paciente na fila de espera", async () => {
    const limiter = new MountLimiter(1);
    const first = pending();
    const order: string[] = [];
    const busy = limiter.run(() => first.promise, false);
    const patient = limiter.run(async () => void order.push("paciente"), false);
    const tv = limiter.run(async () => void order.push("tv"), true);
    first.done();
    await Promise.all([busy, patient, tv]);
    expect(order).toEqual(["tv", "paciente"]);
  });

  it("a montagem que falha libera a vez e devolve o erro a quem pediu", async () => {
    const limiter = new MountLimiter(1);
    await expect(limiter.run(async () => Promise.reject(new Error("caiu")), true)).rejects.toThrow("caiu");
    expect(await limiter.run(async () => "ok", false)).toBe("ok");
  });

  it("ocioso quando ninguém monta nem espera (quem guarda um por município pode descartá-lo)", async () => {
    const limiter = new MountLimiter(1);
    expect(limiter.idle).toBe(true);
    const job = pending();
    const run = limiter.run(() => job.promise, false);
    const queued = limiter.run(async () => {}, false);
    expect(limiter.idle).toBe(false);
    job.done();
    await Promise.all([run, queued]);
    expect(limiter.idle).toBe(true);
  });
});
