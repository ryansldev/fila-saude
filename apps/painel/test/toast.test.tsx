import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "@/components/ui/toast";

afterEach(cleanup);
beforeEach(() => {
  vi.useFakeTimers();
  return () => vi.useRealTimers();
});

let toast: ReturnType<typeof useToast> | null = null;
function Probe() {
  toast = useToast();
  return null;
}
const mount = () =>
  render(
    <ToastProvider>
      <Probe />
    </ToastProvider>,
  );

describe("avisos em toast (regra B: resultado em toast, erro no lugar)", () => {
  it("o sucesso aparece como status e some sozinho em 6 s", () => {
    mount();
    act(() => toast?.ok("Sala criada."));
    expect(screen.getByRole("status").textContent).toContain("Sala criada.");
    act(() => vi.advanceTimersByTime(5_900));
    expect(screen.queryByText("Sala criada.")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByText("Sala criada.")).toBeNull();
  });

  it("AD-087: o tempo de cada aviso não recomeça quando outro chega ou sai", () => {
    mount();
    act(() => toast?.ok("Sala criada."));
    act(() => vi.advanceTimersByTime(3_000));
    act(() => toast?.ok("Ana encaminhada."));
    act(() => vi.advanceTimersByTime(3_100));
    expect(screen.queryByText("Sala criada.")).toBeNull();
    expect(screen.queryByText("Ana encaminhada.")).not.toBeNull();
    act(() => vi.advanceTimersByTime(2_900));
    expect(screen.queryByText("Ana encaminhada.")).toBeNull();
  });

  it("a informação fica 8 s", () => {
    mount();
    act(() => toast?.info("A sala mudou de fila."));
    act(() => vi.advanceTimersByTime(7_900));
    expect(screen.queryByText("A sala mudou de fila.")).not.toBeNull();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByText("A sala mudou de fila.")).toBeNull();
  });

  it("fechar tira o aviso na hora", () => {
    mount();
    act(() => toast?.ok("Sessão salva."));
    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
    expect(screen.queryByText("Sessão salva.")).toBeNull();
  });

  it("no máximo 3 ao mesmo tempo: o mais antigo sai", () => {
    mount();
    act(() => {
      for (const t of ["um", "dois", "três", "quatro"]) toast?.ok(t);
    });
    expect(screen.queryByText("um")).toBeNull();
    expect(screen.getAllByRole("status")).toHaveLength(3);
  });

  it("o mesmo texto de novo não empilha", () => {
    mount();
    act(() => {
      toast?.ok("Nome da TV salvo.");
      toast?.ok("Nome da TV salvo.");
    });
    expect(screen.getAllByText("Nome da TV salvo.")).toHaveLength(1);
  });
});
