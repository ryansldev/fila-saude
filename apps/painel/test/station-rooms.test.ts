import type { StationRoom } from "@fila-saude/schemas/queue";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/forms/errors";
import {
  cardText,
  expelledFromRoom,
  groupRooms,
  lockText,
  needsConfirm,
  parseSaved,
  ROOMS_PER_GROUP,
  savedFor,
} from "@/lib/station-rooms";

const TZ = "America/Sao_Paulo";
const at = (hhmm: string) => new Date(`2026-12-07T${hhmm}:00-03:00`).toISOString();
const slot = (queue: string, from: string, until: string, serves = true) => ({
  queueId: `00000000-0000-4000-8000-${queue.length.toString().padStart(12, "0")}`,
  queue,
  occupations: serves ? (["nurse"] as ["nurse"]) : (["physician"] as ["physician"]),
  serves,
  from: at(from),
  until: at(until),
});
const room = (name: string, over: Partial<StationRoom> = {}): StationRoom => ({
  id: name,
  name,
  now: null,
  later: [],
  occupancy: { kind: "free" },
  ...over,
});

const triagem = room("Triagem 1", { now: { ...slot("Acolhimento", "07:00", "11:00") } });
const curativo = room("Sala de curativo", {
  now: { ...slot("Curativo", "07:00", "12:00", false), occupations: ["nursing_technician"] },
  later: [slot("Coleta", "13:00", "17:00")],
});
const consultorio = room("Consultório 1", { now: slot("Consulta clínica", "07:00", "12:00", false) });
const vazia = room("Sala 9");

describe("em qual sala você está? (estacao-sala.md)", () => {
  it("agora: as salas que chamam agora uma fila que você atende; mais tarde: as que chamarão hoje", () => {
    const g = groupRooms([consultorio, curativo, triagem, vazia], "");
    expect(g.now.map((r) => r.name)).toEqual(["Triagem 1"]);
    expect(g.later.map((r) => r.name)).toEqual(["Sala de curativo"]);
  });

  it("a busca acha pelo nome da sala ou da fila, sem acento nem maiúscula; vírgula separa termos", () => {
    expect(groupRooms([triagem, curativo], "TRIAGEM").now.map((r) => r.name)).toEqual(["Triagem 1"]);
    expect(groupRooms([triagem, curativo], "coleta").later.map((r) => r.name)).toEqual(["Sala de curativo"]);
    expect(groupRooms([triagem, curativo], "acolhimento, coleta").now).toHaveLength(1);
    expect(groupRooms([triagem, curativo], "xyz")).toMatchObject({ now: [], later: [], empty: true });
  });

  it("as que você não atende não aparecem nem na busca, e não há aviso delas", () => {
    const g = groupRooms([consultorio, vazia, triagem], "consult");
    expect(g).toEqual({ now: [], later: [], empty: true });
    expect(groupRooms([vazia], "sala 9")).toEqual({ now: [], later: [], empty: true });
  });

  it("a sala em que a pessoa está sempre aparece (mesmo chamando uma fila que ela não atende)", () => {
    expect(groupRooms([consultorio, triagem], "", "Consultório 1").now.map((r) => r.name)).toEqual([
      "Consultório 1",
      "Triagem 1",
    ]);
  });

  it("no máximo 12 por grupo", () => {
    expect(ROOMS_PER_GROUP).toBe(12);
  });

  it("o cartão: a pílula da fila e o horário; mais tarde, o que a sala faz agora", () => {
    expect(cardText(triagem, "now", TZ)).toEqual({ queue: "Acolhimento", when: "até 11:00", sub: null });
    expect(cardText(curativo, "later", TZ)).toEqual({
      queue: "Coleta",
      when: "a partir das 13:00",
      sub: "agora: Curativo, de técnico(a) ou auxiliar de enfermagem",
    });
    expect(cardText({ ...curativo, now: null }, "later", TZ).sub).toBe("nada nesta sala agora");
  });

  it("a sala de outra pessoa: o cadeado com o motivo; só a parada há 30 min deixa assumir", () => {
    expect(lockText({ kind: "free" }, TZ)).toBeNull();
    expect(lockText({ kind: "mine" }, TZ)).toBeNull();
    expect(lockText({ kind: "serving", name: "Rita", ticket: "C-014", patient: "Paulo", sinceMin: 40 }, TZ)).toEqual({
      pill: "atendendo C-014: Paulo",
      text: "Em atendimento há 40 min. Não dá para assumir até o atendimento de Paulo terminar.",
      takeOver: false,
    });
    expect(lockText({ kind: "serving", name: "Rita", ticket: "C-014", patient: "", sinceMin: 5 }, TZ)?.pill).toBe(
      "atendendo C-014",
    );
    expect(lockText({ kind: "paused", name: "Rita", until: at("09:00") }, TZ)?.text).toBe(
      "Em pausa até 09:00. Não dá para assumir uma sala em pausa.",
    );
    expect(lockText({ kind: "in_use", name: "Lia", idleMin: 18 }, TZ)?.text).toBe(
      "Sala livre, última ação há 18 min. Libera para assumir com 30 min parada; antes, peça para Lia sair.",
    );
    expect(lockText({ kind: "idle", name: "Marta", idleMin: 40, canTakeOver: true }, TZ)).toEqual({
      pill: "em uso: Marta",
      text: "Tela parada há 40 min. Se Marta já saiu, você pode assumir.",
      takeOver: true,
    });
    expect(lockText({ kind: "idle", name: "Marta", idleMin: 40, canTakeOver: false }, TZ)).toMatchObject({
      text: "Você já assumiu 3 salas na última hora. Para outra, fale com a coordenação.",
      takeOver: false,
    });
  });

  it("a sala guardada pergunta no primeiro acesso do dia; o formato antigo (só o id) também pergunta", () => {
    expect(parseSaved(null)).toBeNull();
    expect(parseSaved("abc")).toEqual({ roomId: "abc", confirmedOn: null });
    expect(parseSaved(JSON.stringify(savedFor("abc", "2026-12-07")))).toEqual({
      roomId: "abc",
      confirmedOn: "2026-12-07",
    });
    expect(needsConfirm({ roomId: "abc", confirmedOn: "2026-12-07" }, "2026-12-07")).toBe(false);
    expect(needsConfirm({ roomId: "abc", confirmedOn: "2026-12-06" }, "2026-12-07")).toBe(true);
    expect(needsConfirm({ roomId: "abc", confirmedOn: null }, "2026-12-07")).toBe(true);
  });
});

describe("as recusas de entrar na sala (AD-086)", () => {
  it("dizem quem está na sala e por quê", () => {
    const refusal = (data: Record<string, unknown>) =>
      errorMessage(new ApiError(409, "room_occupied", undefined, undefined, data));
    expect(refusal({ reason: "serving", name: "Rita" })).toBe(
      "Rita está atendendo nesta sala. Não dá para assumir agora.",
    );
    expect(refusal({ reason: "in_use", name: "Lia" })).toMatch(/peça para Lia sair/);
    expect(refusal({ reason: "idle", name: "Marta", idleMin: 45 })).toBe(
      "A tela de Marta está parada há 45 min. Toque em “Assumir mesmo assim” para assumir a sala.",
    );
    expect(errorMessage(new ApiError(409, "take_over_limit"))).toMatch(/3 salas na última hora/);
  });
});

describe("SL34 / AD-086: tiraram a pessoa da sala", () => {
  const base = { mode: "in" as const, roomId: "r1", opRoomId: "r1", moving: false };
  const mine = { mine: true, tookOver: false };

  it("SL34: a sala ficou livre (a gestão liberou, ou saiu em outra aba): volta à escolha", () => {
    expect(expelledFromRoom({ ...base, occupant: null })).toBe(true);
  });

  it("SL34: outra pessoa entrou depois de liberarem: volta à escolha, sem a faixa", () => {
    expect(expelledFromRoom({ ...base, occupant: { mine: false, tookOver: false } })).toBe(true);
  });

  it('AD-086: quem assumiu fica com a faixa e o "não fui eu que saí"; a pessoa não é tirada', () => {
    expect(expelledFromRoom({ ...base, occupant: { mine: false, tookOver: true } })).toBe(false);
  });

  it("na sala, ainda dela, nada muda", () => {
    expect(expelledFromRoom({ ...base, occupant: mine })).toBe(false);
  });

  it("trocando de sala ou em computador novo, a sala antiga liberada não é aviso falso", () => {
    expect(expelledFromRoom({ ...base, moving: true, occupant: null })).toBe(false);
  });

  it("o dado ainda de outra sala, sem dado, ou fora da sala: não decide", () => {
    expect(expelledFromRoom({ ...base, opRoomId: "r0", occupant: null })).toBe(false);
    expect(expelledFromRoom({ ...base, occupant: undefined })).toBe(false);
    expect(expelledFromRoom({ ...base, mode: "pick", occupant: null })).toBe(false);
    expect(expelledFromRoom({ ...base, roomId: null, occupant: null })).toBe(false);
  });
});
