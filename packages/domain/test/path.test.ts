import { describe, expect, it } from "vitest";
import { callNext, closingConsequence, finish } from "../src/call.ts";
import { closeQueue } from "../src/closing.ts";
import { estimate } from "../src/estimate.ts";
import { checkIn, eligible, type PathQueue, type SessionDay, type Station } from "../src/queue.ts";
import type { Result } from "../src/result.ts";
import { entryClosed } from "../src/session.ts";
import { dayWith, freeze, inRoom, sessionSlots, withItem } from "./fixtures.ts";

const MIN = 60_000;
const T = Date.UTC(2026, 11, 4, 10, 0);

/**
 * AD-085: o caminho da sessão é configuração, não código. O domínio não conhece "triagem" nem "atendimento": aqui
 * o Acolhimento (que classifica, 4 min) manda para o Curativo, que manda para a Vacina; a Vacina termina ali.
 */
const PATH: PathQueue[] = [
  { id: "acolhimento", classifiesRisk: true, next: "curativo", initialTimeMin: 4 },
  { id: "curativo", classifiesRisk: false, next: "vacina", initialTimeMin: 10 },
  { id: "vacina", classifiesRisk: false, next: null },
];
const room = (id: string, queueId: string): Station => ({ id, queueId, open: true, calledItemId: null });

function apply(r: Result<SessionDay>): SessionDay {
  if (!r.ok) throw new Error(`ação recusada: ${r.error}`);
  return freeze(r.state);
}
const item = (d: SessionDay, id: string) => d.items.find((i) => i.id === id);

/** Ana e Bia esperam o Acolhimento, presentes; uma sala por fila. */
function day(): SessionDay {
  let d = dayWith(["ana", "bia"], {
    path: PATH,
    stations: [room("s-aco", "acolhimento"), room("s-cur", "curativo"), room("s-vac", "vacina")],
  });
  for (const id of ["ana", "bia"]) d = withItem(d, id, { queueId: "acolhimento" });
  for (const id of ["ana", "bia"]) d = apply(checkIn(d, { itemId: id }, T));
  return d;
}

describe("AD-085: o caminho de filas da sessão", () => {
  it("cada sala chama só da sua fila", () => {
    const d = day();
    expect(eligible(d, "s-aco").map((i) => i.id)).toEqual(["ana", "bia"]);
    expect(eligible(d, "s-cur")).toEqual([]);
  });

  it("a fila que classifica pede a pessoa na sala e manda a cor para a próxima fila do caminho", () => {
    let d = apply(callNext(day(), { stationId: "s-aco" }, T + MIN));
    expect(finish(d, { stationId: "s-aco", confirmedRisk: "urgent" }, T + 2 * MIN)).toEqual({
      ok: false,
      error: "no_show_up",
    });
    d = apply(finish(inRoom(d, "s-aco"), { stationId: "s-aco", confirmedRisk: "urgent" }, T + 2 * MIN));
    expect(item(d, "ana")).toMatchObject({
      queueId: "curativo",
      state: "present",
      risk: "urgent",
      attendedIn: ["acolhimento"],
    });
    expect(eligible(d, "s-cur").map((i) => i.id)).toEqual(["ana"]);
  });

  it("a fila que não classifica recusa a cor e manda para a próxima; a última termina o atendimento", () => {
    let d = apply(callNext(day(), { stationId: "s-aco" }, T + MIN));
    d = apply(finish(inRoom(d, "s-aco"), { stationId: "s-aco", confirmedRisk: "routine" }, T + 2 * MIN));
    d = apply(callNext(d, { stationId: "s-cur" }, T + 3 * MIN));
    expect(finish(d, { stationId: "s-cur", confirmedRisk: "urgent" }, T + 4 * MIN)).toEqual({
      ok: false,
      error: "forbidden_transition",
    });
    d = apply(finish(d, { stationId: "s-cur" }, T + 4 * MIN));
    expect(item(d, "ana")).toMatchObject({ queueId: "vacina", state: "present" });
    d = apply(callNext(d, { stationId: "s-vac" }, T + 5 * MIN));
    d = apply(finish(d, { stationId: "s-vac" }, T + 6 * MIN));
    expect(item(d, "ana")).toMatchObject({
      queueId: "vacina",
      state: "done_in_queue",
      attendedIn: ["acolhimento", "curativo", "vacina"],
    });
  });

  it("fechar a última sala da fila de entrada fecha a entrada; a da última fila encerra a sessão", () => {
    const d = day();
    expect(closingConsequence(d, "s-aco")).toBe("closes_queue");
    expect(closingConsequence(d, "s-vac")).toBe("closes_session");
    const closed = freeze({ ...d, stations: d.stations.map((e) => (e.id === "s-aco" ? { ...e, open: false } : e)) });
    expect(entryClosed(closed)).toBe(true);
    expect(entryClosed(d)).toBe(false);
    expect(closeQueue(closed, [], sessionSlots(), "acolhimento", T, "private").ok).toBe(true);
    expect(closeQueue(closed, [], sessionSlots(), "curativo", T, "private")).toEqual({
      ok: false,
      error: "forbidden_transition",
    });
  });

  it("a previsão usa o tempo inicial de cada fila e, na fila que encaminha, a da próxima à parte", () => {
    const e = estimate(day(), "bia", T, { manualMode: false });
    expect(e).toMatchObject({ kind: "position", position: 2, minutes: 4 });
  });
});
