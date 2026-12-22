import type { CheckIn, MyEntry } from "@fila-saude/schemas/queue";
import { describe, expect, it } from "vitest";
import { arrivedPill, checkInView, readQr } from "@/lib/check-in";

const U = "11111111-1111-4111-8111-111111111111";

describe("check-in pelo QR no app (RN-PRES-01)", () => {
  it("lê o link do QR da unidade; outro QR qualquer é recusado", () => {
    expect(readQr(`filasaude://check-in?m=exemplo&u=${U}&t=aaa,bbb`)).toEqual({
      municipality: "exemplo",
      unitId: U,
      tokens: ["aaa", "bbb"],
    });
    expect(readQr("https://exemplo.com")).toBeNull();
    expect(readQr("filasaude://check-in?m=exemplo")).toBeNull();
    expect(readQr("qualquer coisa")).toBeNull();
    // Um QR qualquer com codificação quebrada não derruba a leitura da câmera.
    expect(readQr(`filasaude://check-in?m=%E0%A4%A&u=${U}&t=aaa`)).toBeNull();
  });
});

const HERE = "11111111-1111-4111-8111-111111111111";
const THERE = "22222222-2222-4222-8222-222222222222";
const NOW = Date.parse("2026-11-14T14:00:00.000Z");
const entry = (over: Partial<MyEntry> = {}): MyEntry => ({
  entryId: "00000000-0000-4000-8000-000000000001",
  person: "ana souza",
  state: "in_queue",
  queue: "Clínico geral",
  unit: "UBS Centro",
  session: {
    id: "00000000-0000-4000-8000-000000000002",
    start: "2026-11-14T13:00:00.000Z",
    end: "2026-11-14T17:00:00.000Z",
    breaks: [],
    state: "open",
  },
  ticket: "C-012",
  itemState: "present",
  estimate: { kind: "position", position: 3, minutes: 20 },
  call: null,
  attendedRoom: null,
  pendingChecks: [],
  arrivalDeadline: null,
  callRound: null,
  confirmationDeadline: null,
  queueId: "00000000-0000-4000-8000-0000000000aa",
  unitId: HERE,
  forMe: false,
  birthDate: "1950-01-01",
  refusalEnds: false,
  timeZone: "America/Sao_Paulo",
  canCancel: true,
  stage: "care",
  triaged: false,
  referred: false,
  referredOutside: null,
  ...over,
});
const result = (over: Partial<CheckIn[number]> = {}): CheckIn[number] => ({
  entryId: "00000000-0000-4000-8000-000000000001",
  person: "ana souza",
  ticket: "C-012",
  result: "present",
  pendingChecks: [],
  code: null,
  ...over,
});
const view = (results: CheckIn, mine: MyEntry[], account: string | null = "bruno lima") =>
  checkInView({ results, mine, qrUnitId: HERE, qrUnitName: "UBS Vila Nova", account, now: NOW });

describe("depois de ler o QR (RN-PRES-01, design de 2026-11-26)", () => {
  it("chegou: o nome de quem está com o celular, para quem é o atendimento e as entradas", () => {
    expect(view([result()], [entry()])).toEqual({
      kind: "arrived",
      title: "você chegou, Bruno!",
      lines: ["o atendimento é para Ana Souza.", "agora é com a TV."],
      entryIds: ["00000000-0000-4000-8000-000000000001"],
    });
    // Para si mesmo, sem "o atendimento é para"; sem nome na conta, só "você chegou!".
    expect(view([result({ result: "already_in_unit" })], [entry({ forMe: true })], null)).toMatchObject({
      title: "você chegou!",
      lines: ["agora é com a TV."],
    });
  });

  it("já chamado: vá para a sala, sem mandar para a recepção", () => {
    expect(view([result({ result: "called" })], [entry({ itemState: "called" })])).toMatchObject({
      kind: "arrived",
      title: "já é a sua vez!",
      lines: ["vá para a sala que aparece na TV."],
    });
  });

  it("RN-FILA-05: passe na recepção, com o documento de quem vai ser atendido e a senha", () => {
    expect(
      view([result({ result: "pending_check", pendingChecks: ["attended_person"] })], [entry({ itemState: "remote" })]),
    ).toEqual({
      kind: "reception",
      bring: ["um documento com foto de Ana Souza", "a senha C-012"],
      others: false,
    });
  });

  it("várias pessoas: só quem tem pendência vai à recepção; os outros já entraram", () => {
    const bia = "00000000-0000-4000-8000-000000000009";
    expect(
      view(
        [
          result(),
          result({
            entryId: bia,
            person: "bia lima",
            ticket: "C-013",
            result: "pending_check",
            pendingChecks: ["account"],
          }),
        ],
        [entry(), entry({ entryId: bia, person: "bia lima", ticket: "C-013", itemState: "remote" })],
      ),
    ).toEqual({ kind: "reception", bring: ["um documento com foto de Bia Lima", "a senha C-013"], others: true });
  });

  it("senha de hoje em outra unidade: diz qual é e leva até ela", () => {
    const elsewhere = entry({ unitId: THERE, itemState: "remote" });
    expect(view([], [elsewhere])).toEqual({
      kind: "other_unit",
      lines: ["este QR é da UBS Vila Nova.", "o seu atendimento é na UBS Centro."],
      entry: elsewhere,
    });
    // Sem saber o nome da unidade do QR, não inventa.
    expect(
      checkInView({ results: [], mine: [elsewhere], qrUnitId: HERE, qrUnitName: null, account: null, now: NOW }),
    ).toMatchObject({ lines: ["este QR é de outra unidade.", "o seu atendimento é na UBS Centro."] });
  });

  it("RN-PRE-02: com o pré-cadastro para conferir, leva também o ID de atendimento", () => {
    const r = result({ result: "pending_check", pendingChecks: ["pre_registration"], code: "K7M2PQ" });
    expect(view([r], [])).toMatchObject({
      kind: "reception",
      bring: expect.arrayContaining(["o ID de atendimento K7M2PQ"]),
    });
  });

  it("nenhuma senha em lugar nenhum hoje: não manda para outra unidade", () => {
    const tomorrow = entry({
      unitId: THERE,
      ticket: null,
      itemState: null,
      estimate: null,
      session: {
        id: "00000000-0000-4000-8000-000000000003",
        start: "2026-11-15T13:00:00.000Z",
        end: "2026-11-15T17:00:00.000Z",
        breaks: [],
        state: "planned",
      },
    });
    expect(view([], [tomorrow])).toEqual({ kind: "none" });
    expect(view([], [entry({ unitId: THERE, state: "cancelled" })])).toEqual({ kind: "none" });
    // RN-CHAM-04: quem o médico encaminhou para fora já saiu da fila de lá.
    const outside = entry({ unitId: THERE, state: "completed", referredOutside: { kind: "upa", place: null } });
    expect(view([], [outside])).toEqual({ kind: "none" });
    expect(view([], [])).toEqual({ kind: "none" });
  });

  it("a pílula do bilhete: posição e tempo", () => {
    expect(arrivedPill(entry(), NOW)).toBe("3º na fila, cerca de 20 min");
    expect(arrivedPill(entry({ estimate: { kind: "position", position: 1, minutes: 0 } }), NOW)).toBe(
      "1º na fila, você é o próximo",
    );
    expect(arrivedPill(entry({ estimate: null }), NOW)).toBe("sem previsão agora");
  });
});
