import { Button } from "@fila-saude/ui/components/button";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(cleanup);

const classes = (el: HTMLElement) => el.className.split(/\s+/);

describe("Button do design system", () => {
  it("padrão: principal, tamanho padrão, nas classes do kit", () => {
    render(<Button>Alocar</Button>);
    expect(classes(screen.getByRole("button", { name: "Alocar" }))).toEqual(
      expect.arrayContaining(["bg-primary", "h-9"]),
    );
  });

  it("variante e tamanho com os nomes do design system", () => {
    render(
      <Button variant="outlineDanger" size="compact">
        Recusou
      </Button>,
    );
    expect(classes(screen.getByRole("button", { name: "Recusou" }))).toEqual(
      expect.arrayContaining(["border-danger-solid", "text-danger-ink", "h-8"]),
    );
  });

  it("carregando: não aceita clique (nem dois), fica ocupado e diz 'Aguarde…'", () => {
    const click = vi.fn();
    render(
      <Button loading onClick={click}>
        Alocar
      </Button>,
    );
    const b = screen.getByRole("button");
    fireEvent.click(b);
    fireEvent.click(b);
    expect(click).not.toHaveBeenCalled();
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(b.getAttribute("aria-busy")).toBe("true");
    expect(b.textContent).toContain("Aguarde…");
  });
});
