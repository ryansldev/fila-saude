import { describe, expect, it, vi } from "vitest";
import { type Api, ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/forms/errors";
import { clearBrowser, leave } from "@/lib/session";

function apiWith(post: Api["post"]): Api {
  const nothing = async () => undefined as never;
  return { get: nothing, post, patch: nothing, put: nothing, del: nothing };
}

describe("sair", () => {
  it("encerra a sessão, limpa o que ficou neste navegador e vai para o login", async () => {
    const post = vi.fn(async () => ({ success: true })) as unknown as Api["post"];
    const navigate = vi.fn();
    const clear = vi.fn(async () => {});
    expect(await leave(apiWith(post), navigate, clear)).toBeNull();
    expect(post).toHaveBeenCalledWith("/v1/panel/auth/sign-out", {});
    expect(clear).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("/login");
  });

  it("mesmo se a API falhar, limpa e volta para o login", async () => {
    const navigate = vi.fn();
    const clear = vi.fn(async () => {});
    await leave(
      apiWith((async () => {
        throw new ApiError(0, "no_connection");
      }) as Api["post"]),
      navigate,
      clear,
    );
    expect(clear).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("/login");
  });

  it("com alguém chamado na sala, não sai: devolve o motivo e não limpa nada", async () => {
    const navigate = vi.fn();
    const clear = vi.fn(async () => {});
    const why = await leave(
      apiWith((async () => {
        throw new ApiError(409, "room_has_call", "Finalize o atendimento de A-001 antes de sair da sala.");
      }) as Api["post"]),
      navigate,
      clear,
    );
    expect(why).toBe("Finalize o atendimento de A-001 antes de sair da sala.");
    expect(clear).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("limpar o navegador no logout", () => {
  it("apaga o armazenamento do painel, mas não o pareamento da TV", async () => {
    localStorage.setItem("fila-painel:estacao", "x");
    localStorage.setItem("fila-painel:unidade-atual", "u");
    localStorage.setItem("fila-saude:som", "off");
    localStorage.setItem("fila-saude:tv", "token");
    sessionStorage.setItem("algo", "1");
    await clearBrowser();
    expect(localStorage.getItem("fila-painel:estacao")).toBeNull();
    expect(localStorage.getItem("fila-painel:unidade-atual")).toBeNull();
    expect(localStorage.getItem("fila-saude:som")).toBeNull();
    expect(sessionStorage.getItem("algo")).toBeNull();
    expect(localStorage.getItem("fila-saude:tv")).toBe("token");
  });
});

describe("mensagens das remoções", () => {
  it("unidade em uso e remover a si mesmo explicam o motivo", () => {
    expect(errorMessage(new ApiError(409, "unit_has_sessions"))).toMatch(/sessões planejadas ou abertas/i);
    expect(errorMessage(new ApiError(409, "unit_has_entries", undefined, undefined, { activeEntries: 2 }))).toMatch(
      /2 pacientes/,
    );
    expect(errorMessage(new ApiError(409, "remove_self"))).toMatch(/você mesmo/i);
  });
});
