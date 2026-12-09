import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useUntilNextAction } from "@/lib/next-action";

afterEach(cleanup);

let show: ((text: string) => void) | null = null;
function Probe() {
  const [error, setError] = useState<string | null>(null);
  show = setError;
  useUntilNextAction(error !== null, () => setError(null));
  return error ? <p role="alert">{error}</p> : null;
}

describe("AD-087: o erro fica até a próxima ação", () => {
  it("um toque em qualquer lugar depois do erro o tira", () => {
    render(<Probe />);
    act(() => show?.("Finalize o atendimento de A-001 antes de sair da sala."));
    expect(screen.getByRole("alert")).not.toBeNull();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("uma tecla também conta como ação", () => {
    render(<Probe />);
    act(() => show?.("Erro."));
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sem nenhuma ação, o erro fica", () => {
    render(<Probe />);
    act(() => show?.("Erro."));
    expect(screen.getByRole("alert")).not.toBeNull();
  });
});
