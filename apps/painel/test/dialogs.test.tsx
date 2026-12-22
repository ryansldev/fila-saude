import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DialogsProvider, useConfirm } from "@/components/dialogs";

afterEach(cleanup);

describe("diálogos de confirmação", () => {
  it("um segundo diálogo por cima do primeiro: o primeiro responde 'cancelar' (não fica esperando)", async () => {
    let confirm: ReturnType<typeof useConfirm> | null = null;
    function Probe() {
      confirm = useConfirm();
      return null;
    }
    render(
      <DialogsProvider>
        <Probe />
      </DialogsProvider>,
    );
    const ask = { title: "Remover?", description: "", action: "Remover" };
    let first: Promise<boolean> | undefined;
    await act(async () => {
      first = confirm?.(ask);
      void confirm?.(ask);
    });
    await expect(first).resolves.toBe(false);
  });

  it("AD-109: abre com o foco em 'Voltar', que vem depois da ação e responde 'cancelar'", async () => {
    let confirm: ReturnType<typeof useConfirm> | null = null;
    function Probe() {
      confirm = useConfirm();
      return null;
    }
    render(
      <DialogsProvider>
        <Probe />
      </DialogsProvider>,
    );
    let answer: Promise<boolean> | undefined;
    await act(async () => {
      answer = confirm?.({ title: "Encerrar?", action: "Encerrar" });
    });
    const buttons = screen.getAllByRole("button").map((b) => b.textContent);
    expect(buttons).toEqual(["Encerrar", "Voltar"]);
    const back = screen.getByRole("button", { name: "Voltar" });
    await waitFor(() => expect(document.activeElement).toBe(back));
    await act(async () => back.click());
    await expect(answer).resolves.toBe(false);
  });
});
