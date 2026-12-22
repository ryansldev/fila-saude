import type { Session } from "@fila-saude/schemas/session";
import { describe, expect, it } from "vitest";
import { lastActionText, roomDay } from "@/lib/forms/room";

const TZ = "America/Sao_Paulo";
const session = (id: string, state: Session["state"], from: string, to: string, rooms: Session["rooms"]) =>
  ({
    id,
    state,
    start: `2026-12-21T${from}:00.000Z`,
    end: `2026-12-21T${to}:00.000Z`,
    breaks: [],
    rooms,
  }) as unknown as Session;

describe("a lista de salas", () => {
  const sessions = [
    session("tarde", "open", "17:00", "21:00", [
      { roomId: "s1", queueId: "consulta" },
      { roomId: "s2", queueId: "triagem" },
    ]),
    session("manha", "closed", "10:00", "15:00", [{ roomId: "s1", queueId: "triagem" }]),
    session("noite", "planned", "22:00", "23:00", [{ roomId: "s2", queueId: "vacina" }]),
    session("fora", "cancelled", "10:00", "15:00", [{ roomId: "s2", queueId: "vacina" }]),
  ];

  it("o dia da sala: só as sessões dela, na ordem do dia, no fuso da unidade", () => {
    expect(roomDay("s1", sessions, TZ).map((d) => [d.queueId, d.open, d.text])).toEqual([
      ["triagem", false, "07:00–12:00, encerrada"],
      ["consulta", true, "14:00–18:00, aberta"],
    ]);
  });

  it("a cancelada não aparece; a planejada vem só com o horário; sala sem sessão fica vazia", () => {
    expect(roomDay("s2", sessions, TZ).map((d) => d.text)).toEqual(["14:00–18:00, aberta", "19:00–20:00"]);
    expect(roomDay("s3", sessions, TZ)).toEqual([]);
  });

  it("a última ação: a hora se foi hoje, com a data se foi em outro dia (no fuso da unidade)", () => {
    const at = (lastActionAt: string) => lastActionText({ name: "Ana", lastActionAt }, "2026-12-21", TZ);
    expect(at("2026-12-21T17:53:00.000Z")).toBe("última ação às 14:53");
    expect(at("2026-12-21T01:30:00.000Z")).toBe("última ação em 20/12, às 22:30");
  });
});
