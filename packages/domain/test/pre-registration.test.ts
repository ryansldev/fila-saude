import { describe, expect, it } from "vitest";
import {
  newPreRegistrationCode,
  normalizePreRegistrationCode,
  preRegistrationNeed,
  preRegistrationPending,
} from "../src/pre-registration";

const unit = { requiresPreRegistration: true, onlyLinked: false };
const linked = { requiresPreRegistration: true, onlyLinked: true };
const none = { requiresPreRegistration: false, onlyLinked: false };

describe("RN-LE-01: o que falta para entrar pelo app", () => {
  it("unidade que exige: basta ter enviado", () => {
    expect(preRegistrationNeed(unit, false, null)).toBe("pre_registration_required");
    expect(preRegistrationNeed(unit, false, "refused")).toBe("pre_registration_required");
    expect(preRegistrationNeed(unit, false, "sent")).toBeNull();
    expect(preRegistrationNeed(unit, false, "validated")).toBeNull();
  });

  it("vínculo: só validado, mesmo com a exigência de envio desligada", () => {
    expect(preRegistrationNeed(linked, false, "sent")).toBe("linked_only");
    expect(preRegistrationNeed(linked, false, null)).toBe("linked_only");
    expect(preRegistrationNeed(linked, false, "validated")).toBeNull();
    expect(preRegistrationNeed({ ...none, onlyLinked: true }, false, "sent")).toBe("linked_only");
  });

  it("sessão que dispensa e unidade que não exige: nada", () => {
    expect(preRegistrationNeed(linked, true, null)).toBeNull();
    expect(preRegistrationNeed(none, false, null)).toBeNull();
  });
});

describe("RN-FILA-05: pendência no QR", () => {
  it("até ser validado, salvo dispensa ou unidade que não exige", () => {
    expect(preRegistrationPending(unit, false, "sent")).toBe(true);
    expect(preRegistrationPending(unit, false, null)).toBe(true);
    expect(preRegistrationPending(unit, false, "validated")).toBe(false);
    expect(preRegistrationPending(unit, true, "sent")).toBe(false);
    expect(preRegistrationPending(none, false, "sent")).toBe(false);
  });
});

describe("RN-PRE-02: ID de atendimento", () => {
  it("6 caracteres, sem os que se confundem ao ler em voz alta", () => {
    for (let i = 0; i < 200; i++) expect(newPreRegistrationCode()).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
  });

  it("aceita minúsculas, espaço e hífen; recusa o resto", () => {
    expect(normalizePreRegistrationCode(" k7m-2pq ")).toBe("K7M2PQ");
    expect(normalizePreRegistrationCode("K7M2P")).toBeNull();
    expect(normalizePreRegistrationCode("K7M2P0")).toBeNull();
  });
});
