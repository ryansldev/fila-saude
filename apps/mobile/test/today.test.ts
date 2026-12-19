import { describe, expect, it } from "vitest";
import type { Situation } from "@/lib/texts";
import { onTodayTab, rowFor, sortForDay, tabCount, ticketCardFor } from "@/lib/today";

const positioned = (position: number, present = false): Situation => ({
  kind: "position",
  position,
  minutes: position * 5,
  present,
});

describe("a aba hoje", () => {
  it("perdeu a vez: a faixa diz isso, e o QR fica (se vier, vai para o fim da fila)", () => {
    expect(ticketCardFor({ ticket: "V-001", itemState: "remote" }, { kind: "lost" })).toEqual({
      banner: "você foi para o fim da fila",
      ticket: "V-001",
      button: "qr",
    });
    expect(rowFor({ kind: "lost" })).toEqual({ box: null, sentence: "fim da fila" });
  });

  it("chamada para a sala: depois de fechar o aviso verde, o bilhete diz 'é a sua vez!' e a sala", () => {
    const sit: Situation = { kind: "turn", ticket: "CU-001", room: "Sala de curativo" };
    expect(ticketCardFor({ ticket: "CU-001", itemState: "present" }, sit)).toEqual({
      banner: "é a sua vez! sala de curativo",
      ticket: "CU-001",
      button: null,
    });
    expect(ticketCardFor({ ticket: "CU-001", itemState: "present" }, { ...sit, room: null }).banner).toBe(
      "é a sua vez!",
    );
  });

  it("atendido hoje: o bilhete fica em verde, com a sala, até o fim do dia", () => {
    const sit: Situation = { kind: "completed" };
    expect(
      ticketCardFor({ ticket: "CU-001", itemState: "done_in_queue", attendedRoom: "Sala de curativo" }, sit),
    ).toEqual({
      banner: "atendido!",
      ticket: null,
      button: null,
      done: "atendimento concluído.\nsala de curativo",
    });
    expect(ticketCardFor({ ticket: "CU-001", itemState: "done_in_queue", attendedRoom: null }, sit).done).toBe(
      "atendimento concluído.",
    );
    expect(rowFor(sit)).toEqual({ box: null, sentence: "atendido" });
  });

  it("atendido hoje fica na aba 'hoje'; o de ontem, não; e quem pede ação vem antes", () => {
    const now = Date.parse("2026-12-18T16:20:00.000Z");
    const day = (start: string) => ({ session: { start }, timeZone: "America/Sao_Paulo" });
    const done = {
      en: day("2026-12-18T15:00:00.000Z"),
      sit: { kind: "completed" } as Situation,
      summary: { group: "closed" },
    };
    const yesterday = { ...done, en: day("2026-12-17T15:00:00.000Z") };
    const left = { ...done, sit: { kind: "left" } as Situation };
    expect(onTodayTab(done, now)).toBe(true);
    expect(onTodayTab(yesterday, now)).toBe(false);
    expect(onTodayTab(left, now)).toBe(false);
    expect(onTodayTab({ ...left, summary: { group: "today" } }, now)).toBe(true);
    const come = { sit: { kind: "come" } as Situation };
    const notOpen = { sit: { kind: "confirmed" } as Situation };
    expect(sortForDay([notOpen, done, come]).map((x) => x.sit.kind)).toEqual(["come", "completed", "confirmed"]);
  });

  it("AD-100: a última chamada vira a faixa 'última chamada!', com o QR", () => {
    const sit: Situation = { kind: "come", until: "11h30", last: true };
    expect(ticketCardFor({ ticket: "V-001", itemState: "remote" }, sit)).toMatchObject({
      banner: "última chamada!",
      button: "qr",
    });
  });

  it("o que pede ação agora vira o bilhete", () => {
    const items: { id: string; sit: Situation }[] = [
      { id: "waiting", sit: { kind: "waiting" } },
      { id: "casa3", sit: positioned(3) },
      { id: "casa2", sit: positioned(2) },
      { id: "confirm", sit: { kind: "allocated" } },
      { id: "unit", sit: positioned(4, true) },
      { id: "come", sit: { kind: "come" } },
      { id: "reception", sit: { kind: "reception" } },
      { id: "sem", sit: { kind: "no_estimate", present: false } },
    ];
    expect(sortForDay(items).map((x) => x.id)).toEqual([
      "come",
      "reception",
      "unit",
      "casa2",
      "casa3",
      "sem",
      "confirm",
      "waiting",
    ]);
  });

  it("RN-SES-05: modo manual no bilhete e na linha: procure a recepção (o QR continua, a unidade pode tê-lo)", () => {
    const manual: Situation = { kind: "no_estimate", present: false, manual: true };
    expect(ticketCardFor({ ticket: "C-003", itemState: "remote" }, manual)).toEqual({
      banner: "procure a recepção",
      ticket: "C-003",
      button: "qr",
    });
    expect(rowFor(manual)).toEqual({ box: null, sentence: "modo manual: procure a recepção" });
  });

  it("o bilhete: a faixa, a senha e o botão de cada situação", () => {
    expect(ticketCardFor({ ticket: "C-003", itemState: "remote" }, { kind: "come" })).toEqual({
      banner: "venha agora!",
      ticket: "C-003",
      button: "qr",
    });
    // UN3: passou do prazo, com gente à frente.
    expect(ticketCardFor({ ticket: "C-003", itemState: "remote" }, { kind: "come", overdue: true })).toMatchObject({
      banner: "venha o quanto antes!",
    });
    expect(ticketCardFor({ ticket: "V-002", itemState: "remote" }, positioned(2))).toEqual({
      banner: "você está na fila",
      ticket: "V-002",
      button: "qr",
    });
    expect(ticketCardFor({ ticket: "C-002", itemState: "present" }, positioned(1, true))).toEqual({
      banner: "você está na unidade",
      ticket: "C-002",
      button: null,
    });
    expect(ticketCardFor({ ticket: "C-004", itemState: "present" }, { kind: "reception" })).toMatchObject({
      banner: "mostre na recepção",
      button: null,
    });
    expect(ticketCardFor({ ticket: null, itemState: null }, { kind: "allocated" })).toEqual({
      banner: "confirme a sua data",
      ticket: null,
      button: "confirm",
    });
    expect(ticketCardFor({ ticket: null, itemState: null }, { kind: "waiting" })).toEqual({
      banner: "a fila ainda não abriu",
      ticket: null,
      button: null,
    });
  });

  it("a linha: o quadro com a posição e uma frase curta", () => {
    expect(rowFor(positioned(2))).toEqual({ box: "2º", sentence: "cerca de 10 min" });
    expect(rowFor(positioned(1))).toEqual({ box: "1º", sentence: "você é o próximo" });
    expect(rowFor({ kind: "come" })).toEqual({ box: null, sentence: "venha agora" });
    expect(rowFor({ kind: "come", until: "10h30" })).toEqual({ box: null, sentence: "chegue até 10h30" });
    expect(rowFor({ kind: "reception", overdue: true })).toEqual({
      box: null,
      sentence: "venha o quanto antes e mostre na recepção",
    });
    expect(rowFor({ kind: "come", until: "10h30", overdue: true })).toEqual({
      box: null,
      sentence: "venha o quanto antes",
    });
    expect(rowFor({ kind: "reception", until: "10h30" })).toEqual({
      box: null,
      sentence: "chegue até 10h30 e mostre na recepção",
    });
    expect(rowFor({ kind: "waiting" })).toEqual({ box: null, sentence: "a fila ainda não abriu" });
  });

  it("PM2: com a pausa à frente, o tempo vale mesmo no 1º lugar", () => {
    const sit = { kind: "position", position: 1, minutes: 60, present: false } as const;
    expect(rowFor({ ...sit, pauseAhead: true })).toEqual({ box: "1º", sentence: "cerca de 60 min" });
  });

  it("frases que não se contradizem: 5º não é 'o próximo'; reserva e sua vez não são 'a fila não abriu'", () => {
    expect(rowFor({ kind: "position", position: 5, minutes: 0, present: false })).toEqual({
      box: "5º",
      sentence: "já já",
    });
    expect(rowFor({ kind: "reserve" }).sentence).toBe("na reserva: se alguém desistir, a vaga é sua");
    expect(rowFor({ kind: "turn", ticket: "C-001", room: "Sala 1" }).sentence).toBe("é a sua vez");
    expect(rowFor({ kind: "late" }).sentence).toBe("a fila vai abrir");
    expect(ticketCardFor({ ticket: null, itemState: null }, { kind: "reserve" }).banner).toBe("você está na reserva");
  });
});

describe("o número nas abas de baixo", () => {
  const de = (...groups: ("today" | "upcoming" | "no_date" | "closed")[]) =>
    groups.map((group) => ({ summary: { group } }));

  it("'atendimentos' conta os de outros dias e os sem data; hoje e encerrados ficam de fora", () => {
    expect(tabCount(de("today", "upcoming", "no_date", "closed", "upcoming"))).toEqual({ appointments: 3 });
  });

  it("sem nada pendente, nenhuma aba tem número", () => {
    expect(tabCount(de("today", "closed"))).toEqual({});
    expect(tabCount([])).toEqual({});
  });
});

describe("pausa na aba hoje (RN-EST-06)", () => {
  const inPause = (noReturn: boolean, position = 5, minutes = 70): Situation => ({
    kind: "position",
    position,
    minutes,
    present: false,
    pause: {
      title: noReturn ? "pausa por tempo indeterminado" : "pausa, volta às 13h32",
      noReturn,
      back: noReturn ? null : "13h32",
    },
  });

  it("o bilhete diz a pausa na faixa; a linha mostra o tempo, ou a pausa sem hora de volta", () => {
    expect(ticketCardFor({ ticket: "C-005", itemState: "remote" }, inPause(false))).toEqual({
      banner: "pausa, volta às 13h32",
      ticket: "C-005",
      button: "qr",
    });
    expect(rowFor(inPause(false))).toEqual({ box: "5º", sentence: "cerca de 70 min" });
    expect(rowFor(inPause(true))).toEqual({ box: "5º", sentence: "pausa por tempo indeterminado" });
    // 1º da fila com a pausa em curso: o tempo (que soma a pausa) vale mais que "você é o próximo".
    expect(rowFor(inPause(false, 1, 60))).toEqual({ box: "1º", sentence: "cerca de 60 min" });
  });

  it("opção C: na unidade, quem recebeu a justificativa vê 'pausa antes da sua vez' na faixa", () => {
    const held: Situation = {
      kind: "position",
      position: 1,
      minutes: 60,
      present: true,
      pause: {
        title: "pausa, volta às 13h32",
        noReturn: false,
        back: "13h32",
        beforeTurn: true,
      },
    };
    expect(ticketCardFor({ ticket: "C-005", itemState: "present" }, held)).toEqual({
      banner: "pausa antes da sua vez",
      ticket: "C-005",
      button: null,
    });
  });
});
