import { describe, expect, it } from "vitest";
import { changeVisibility, type SessionConfig, validateSession } from "../src/config-session.ts";
import type { Channel } from "../src/queue-setup.ts";
import { freeze } from "./fixtures.ts";

const BASE: SessionConfig = freeze({
  slots: 10,
  visibility: "public",
  waivesPreRegistration: false,
  professional: null,
  rooms: [{ roomId: "e1", queueId: "cli" }],
  channelSlots: {},
});
const PATH = [{ id: "cli", label: "Consulta clínica" }];
const FREE = freeze({
  mode: "direct" as const,
  unitRooms: ["e1", "e2"],
  path: PATH,
  channels: ["app", "desk"] as Channel[],
});
const REGULATED = freeze({ ...FREE, mode: "regulated" as const });

describe("validateSession", () => {
  it("INV-02: vagas 0 recusado, 1 aceito, nulo aceito", () => {
    expect(validateSession(FREE, { ...BASE, slots: 0 })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { slots: expect.any(String) },
    });
    expect(validateSession(FREE, { ...BASE, slots: 1.5 }).ok).toBe(false);
    expect(validateSession(FREE, { ...BASE, slots: 1 })).toEqual({ ok: true });
    expect(validateSession(FREE, { ...BASE, slots: null })).toEqual({ ok: true });
  });

  it("AD-016: dispensa só em pública", () => {
    expect(validateSession(FREE, { ...BASE, waivesPreRegistration: true })).toEqual({ ok: true });
    expect(validateSession(FREE, { ...BASE, visibility: "private", waivesPreRegistration: true })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { waivesPreRegistration: expect.any(String) },
    });
  });

  it("RN-ENC-05: serviço regulado não tem sessão pública", () => {
    expect(validateSession(REGULATED, BASE)).toEqual({ ok: false, error: "regulated_queue" });
    expect(validateSession(REGULATED, { ...BASE, visibility: "private" })).toEqual({ ok: true });
  });

  it("AD-085: só salas da unidade", () => {
    const rooms = (...ids: string[]) => ids.map((roomId) => ({ roomId, queueId: "cli" }));
    expect(validateSession(FREE, { ...BASE, rooms: rooms("e1", "e2") })).toEqual({ ok: true });
    expect(validateSession(FREE, { ...BASE, rooms: rooms("e1", "e9") })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { rooms: "escolha salas desta unidade" },
    });
  });
});

describe("changeVisibility", () => {
  it("RN-PUB-03: pública vira privada e perde a dispensa", () => {
    const c = freeze({ ...BASE, waivesPreRegistration: true });
    const r = changeVisibility(c, "private", "direct");
    expect(r.ok && r.state).toEqual({ ...BASE, visibility: "private", waivesPreRegistration: false });
    expect(c.waivesPreRegistration).toBe(true);
  });

  it("RN-PUB-03: privada não vira pública em serviço regulado", () => {
    const c = freeze({ ...BASE, visibility: "private" as const });
    expect(changeVisibility(c, "public", "regulated")).toEqual({ ok: false, error: "regulated_queue" });
    const r = changeVisibility(c, "public", "direct");
    expect(r.ok && r.state).toEqual({ ...BASE, visibility: "public" });
  });
});

describe("validateSession: as salas de cada fila do caminho (AD-085)", () => {
  const WITH_PATH = freeze({
    ...FREE,
    path: [
      { id: "tri", label: "Triagem" },
      { id: "cli", label: "Consulta clínica" },
    ],
    unitRooms: ["t1", "a1", "a2"],
  });
  const at = (roomId: string, queueId: string) => ({ roomId, queueId });

  it("cada fila do caminho precisa de uma sala, senão ninguém seria chamado nela", () => {
    const error = (label: string) => ({
      ok: false,
      error: "invalid_input",
      fields: { rooms: `inclua uma sala de ${label}` },
    });
    expect(validateSession(WITH_PATH, { ...BASE, rooms: [] })).toEqual(error("Triagem"));
    expect(validateSession(WITH_PATH, { ...BASE, rooms: [at("a1", "cli")] })).toEqual(error("Triagem"));
    expect(validateSession(WITH_PATH, { ...BASE, rooms: [at("t1", "tri")] })).toEqual(error("Consulta clínica"));
    expect(validateSession(WITH_PATH, { ...BASE, rooms: [at("t1", "tri"), at("a1", "cli")] })).toEqual({ ok: true });
  });

  it("uma sala chama de uma fila só por vez; a fila é do caminho", () => {
    expect(validateSession(WITH_PATH, { ...BASE, rooms: [at("t1", "tri"), at("t1", "cli")] })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { rooms: "uma sala chama de uma fila só por vez" },
    });
    expect(validateSession(WITH_PATH, { ...BASE, rooms: [at("t1", "tri"), at("a1", "cur")] })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { rooms: "a sala só chama de uma fila deste caminho" },
    });
  });

  it("a sala que já chama noutra sessão no mesmo horário é recusada", () => {
    const busy = { ...WITH_PATH, busyRooms: ["a1"] };
    expect(validateSession(busy, { ...BASE, rooms: [at("t1", "tri"), at("a1", "cli")] })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { rooms: "a sala já chama noutra sessão nesse horário" },
    });
  });
});

describe("validateSession: as vagas por canal (AD-085)", () => {
  it("só os canais da fila, e a soma é o total de vagas", () => {
    expect(validateSession(FREE, { ...BASE, slots: 10, channelSlots: { app: 6, desk: 4 } })).toEqual({ ok: true });
    expect(validateSession(FREE, { ...BASE, slots: 10, channelSlots: { app: 6, regulation: 4 } })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { channelSlots: "esta fila não entra por esse caminho" },
    });
    expect(validateSession(FREE, { ...BASE, slots: 10, channelSlots: { app: 6, desk: 3 } })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { channelSlots: "as vagas dos canais somam 9, e o total é 10" },
    });
    // Sem limite de vagas, não há o que dividir.
    expect(validateSession(FREE, { ...BASE, slots: null, channelSlots: { app: 3 } })).toEqual({
      ok: false,
      error: "invalid_input",
      fields: { channelSlots: "sem limite de vagas, não há o que dividir entre os caminhos" },
    });
  });
});
