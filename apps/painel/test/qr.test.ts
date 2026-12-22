// @vitest-environment node
import { describe, expect, it } from "vitest";
import { patientSpeech, qrRemaining, qrState, qrStatus } from "@/lib/qr";

const TZ = "America/Sao_Paulo";
const AT_13 = "2026-11-16T16:00:00.000Z";

describe("situação do QR", () => {
  it("no ar com conteúdo da API e sem erro, sem comparar com o relógio do computador (que pode estar adiantado)", () => {
    const past = { content: "filasaude://check-in?t=a", expiresAt: new Date(Date.now() - 60_000).toISOString() };
    expect(qrState(past, null)).toBe("open");
    expect(qrState({ content: null }, null)).toBe("none");
    expect(qrState(past, "Sem conexão")).toBe("failed");
    expect(qrState(null, null)).toBe("loading");
  });
});

describe("o Dr. Lino na tela do paciente", () => {
  it("diz quando a fila abre, ou que hoje não tem", () => {
    expect(patientSpeech("none", AT_13, TZ)).toBe("a fila abre às 13:00.");
    expect(patientSpeech("none", null, TZ)).toBe("hoje não tem atendimento por aqui.");
  });

  it("sem resposta da API ou sem saber a próxima abertura, nunca diz que não tem atendimento", () => {
    expect(patientSpeech("failed", null, TZ)).toBe("o código já volta. se tiver pressa, fale com a recepção.");
    expect(patientSpeech("none", undefined, TZ)).toBe("o código aparece quando a fila abrir.");
  });
});

describe("a situação para a equipe", () => {
  it("em quais filas vale, quando volta e quando falhou; nada enquanto busca", () => {
    expect(qrStatus("open", ["Acolhimento", "Curativo"], null, TZ)).toEqual({
      tone: "success",
      label: "No ar",
      text: "Vale para Acolhimento e Curativo",
    });
    expect(qrStatus("none", [], AT_13, TZ)?.text).toBe("Aparece sozinho quando a sessão abrir, às 13:00");
    expect(qrStatus("none", [], null, TZ)?.text).toBe("Nenhuma sessão para abrir hoje");
    expect(qrStatus("failed", [], null, TZ)?.label).toBe("Fora do ar");
    expect(qrStatus("loading", [], null, TZ)).toBeNull();
  });
});

describe("barrinha de troca do QR", () => {
  it("conta pelo relógio do servidor, mesmo com o do computador adiantado", () => {
    const server = Date.parse("2026-11-17T12:00:15.000Z");
    const expiresAt = "2026-11-17T12:00:30.000Z"; // faltam 15 s de 30
    const local = server + 40_000; // computador 40 s adiantado
    expect(qrRemaining(expiresAt, server, local, local, 30)).toBeCloseTo(0.5);
    expect(qrRemaining(expiresAt, server, local, local + 6_000, 30)).toBeCloseTo(0.3);
    expect(qrRemaining(expiresAt, server, local, local + 60_000, 30)).toBe(0);
    expect(qrRemaining(null, server, local, local, 30)).toBe(1);
  });
});
