import { notify, Toaster } from "@fila-saude/ui/components/sonner";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  act(() => {
    toast.dismiss();
    vi.runAllTimers();
  });
  cleanup();
  vi.useRealTimers();
});

const mount = () => render(<Toaster />);
// O sonner tira o aviso depois da animação de saída: um pouco de folga além do tempo de vida.
const gone = (text: string) => screen.queryByText(text) === null;
// O sonner põe o aviso na tela no tick seguinte.
const emit = (fn: () => void) =>
  act(() => {
    fn();
    vi.advanceTimersByTime(0);
  });
const visible = () => document.querySelectorAll('[data-sonner-toast][data-visible="true"]');

describe("avisos em toast (regra B: resultado em toast, erro no lugar)", () => {
  it("o sucesso aparece e some sozinho em 6 s", () => {
    mount();
    emit(() => notify.ok("Sala criada."));
    expect(screen.getByText("Sala criada.")).toBeDefined();
    act(() => vi.advanceTimersByTime(5_900));
    expect(gone("Sala criada.")).toBe(false);
    act(() => vi.advanceTimersByTime(1_000));
    expect(gone("Sala criada.")).toBe(true);
  });

  it("AD-087: o tempo de cada aviso não recomeça quando outro chega ou sai", () => {
    mount();
    emit(() => notify.ok("Sala criada."));
    act(() => vi.advanceTimersByTime(3_000));
    emit(() => notify.ok("Ana encaminhada."));
    act(() => vi.advanceTimersByTime(3_900));
    expect(gone("Sala criada.")).toBe(true);
    expect(gone("Ana encaminhada.")).toBe(false);
    act(() => vi.advanceTimersByTime(3_000));
    expect(gone("Ana encaminhada.")).toBe(true);
  });

  it("a informação fica 8 s", () => {
    mount();
    emit(() => notify.info("A sala mudou de fila."));
    act(() => vi.advanceTimersByTime(7_900));
    expect(gone("A sala mudou de fila.")).toBe(false);
    act(() => vi.advanceTimersByTime(1_000));
    expect(gone("A sala mudou de fila.")).toBe(true);
  });

  it("fechar tira o aviso", () => {
    mount();
    emit(() => notify.ok("Sessão salva."));
    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
    act(() => vi.advanceTimersByTime(1_000));
    expect(gone("Sessão salva.")).toBe(true);
  });

  it("no máximo 3 à vista: o mais antigo sai de vista", () => {
    mount();
    emit(() => {
      for (const t of ["um", "dois", "três", "quatro"]) notify.ok(t);
    });
    const shown = [...visible()].map((el) => el.textContent);
    expect(shown).toHaveLength(3);
    expect(shown.some((t) => t?.includes("um"))).toBe(false);
  });

  it("o mesmo texto de novo não empilha", () => {
    mount();
    emit(() => {
      notify.ok("Nome da TV salvo.");
      notify.ok("Nome da TV salvo.");
    });
    expect(screen.getAllByText("Nome da TV salvo.")).toHaveLength(1);
  });
});
