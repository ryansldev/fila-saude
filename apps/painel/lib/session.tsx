"use client";

import { type StaffMe, staffMeSchema } from "@fila-saude/schemas/auth";
import { CAPTCHA_HEADER } from "@fila-saude/schemas/captcha";
import { createContext, createElement, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { type Api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/api-context";
import { errorMessage } from "@/lib/forms/errors";
import { panelMenu } from "@/lib/navigation";

export type { StaffMe } from "@fila-saude/schemas/auth";
export { ApiProvider } from "@/lib/api-context";

const ME_PATH = "/v1/panel/me";
const LOGIN_PATH = "/v1/panel/auth/sign-in/username";

/** `/eu` validado pelo contrato; fora dele é erro, não sessão. */
async function fetchMe(api: Api): Promise<StaffMe> {
  const result = staffMeSchema.safeParse(await api.get(ME_PATH));
  if (!result.success) throw new Error("me_out_of_contract");
  return result.data;
}

export type MeState =
  | { state: "loading" }
  | { state: "anonymous" }
  | { state: "error" }
  | { state: "authenticated"; me: StaffMe };

const MeContext = createContext<MeState | null>(null);

/**
 * Quem está logado, uma vez para o painel inteiro (layout): as páginas leem daqui em vez de pedir `/me`
 * de novo a cada navegação (e piscar sem unidades enquanto esperam).
 */
export function MeProvider({ children }: { children: ReactNode }) {
  const state = useOwnMe(true);
  return createElement(MeContext.Provider, { value: state }, children);
}

/** Quem está logado no painel (cookie da sessão). 401 → anônimo. Fora do provedor, busca sozinho. */
export function useMe(): MeState {
  const ctx = useContext(MeContext);
  const own = useOwnMe(ctx === null);
  return ctx ?? own;
}

function useOwnMe(fetch: boolean): MeState {
  const api = useApi();
  const [state, setState] = useState<MeState>({ state: "loading" });

  useEffect(() => {
    if (!fetch) return;
    let active = true;
    fetchMe(api)
      .then((me) => active && setState({ state: "authenticated", me }))
      .catch((e: unknown) => {
        if (!active) return;
        setState(e instanceof ApiError && e.status === 401 ? { state: "anonymous" } : { state: "error" });
      });
    return () => {
      active = false;
    };
  }, [api, fetch]);

  return state;
}

export type LoginError = "credentials" | "locked" | "captcha" | "rate_limited" | "network";
export type LoginState =
  | { state: "idle" }
  | { state: "sending" }
  | { state: "error"; error: LoginError; message?: string | undefined };

function classifySignIn(e: unknown): LoginError {
  if (e instanceof ApiError) {
    // RN-ID-04: senhas erradas seguidas bloqueiam por um tempo (passa sozinho).
    if (e.error === "login_locked") return "locked";
    // AD-064: passado o teto de erros no login, só entra com o captcha resolvido.
    if (e.error === "captcha_required") return "captcha";
    // Outro 429 é o limite curto do próprio better-auth (segundos), não o bloqueio do login.
    if (e.status === 429) return "rate_limited";
    // 400 no campo login: o plugin username recusou o formato (ex.: com espaço); para quem digita, é login errado.
    if (e.status === 401 || (e.status === 400 && e.error === "invalid_input")) return "credentials";
  }
  return "network";
}

/** PD-23: login do painel pelo `login` (plugin username do better-auth). */
async function signIn(api: Api, login: string, password: string, captcha?: string): Promise<StaffMe> {
  try {
    const headers = captcha ? { [CAPTCHA_HEADER]: captcha } : undefined;
    await api.post(LOGIN_PATH, { username: login, password: password }, headers);
  } catch (e) {
    throw new EntryError(classifySignIn(e), e instanceof ApiError ? e.userMessage : undefined);
  }
  // Falha do /eu depois do sign-in (ex.: cookie não chegou) não é erro de credenciais.
  try {
    return await fetchMe(api);
  } catch {
    throw new EntryError("network");
  }
}

class EntryError extends Error {
  constructor(
    readonly kind: LoginError,
    readonly userMessage?: string,
  ) {
    super(kind);
  }
}

export function useLogin(navigate: (href: string) => void) {
  const api = useApi();
  const [state, setState] = useState<LoginState>({ state: "idle" });

  const send = useCallback(
    async (login: string, password: string, captcha?: string) => {
      setState({ state: "sending" });
      try {
        const me = await signIn(api, login, password, captcha);
        navigate(panelMenu(me.profiles, me.features)[0]?.href ?? "/em-breve");
      } catch (e) {
        if (e instanceof EntryError) setState({ state: "error", error: e.kind, message: e.userMessage });
        else setState({ state: "error", error: "network" });
      }
    },
    [api, navigate],
  );

  return { state, send };
}

// O pareamento da TV é do aparelho, não de quem logou no painel: fica.
const KEEP = new Set(["fila-saude:tv"]);

/**
 * Logout consciente: apaga o que o painel guardou neste navegador (armazenamento e cache). O cookie da sessão é
 * httpOnly: quem o apaga é a resposta do sign-out.
 */
export async function clearBrowser(): Promise<void> {
  try {
    for (const key of Object.keys(localStorage)) if (!KEEP.has(key)) localStorage.removeItem(key);
    sessionStorage.clear();
  } catch {
    // Sem armazenamento: nada guardado.
  }
  try {
    if (typeof caches !== "undefined") for (const k of await caches.keys()) await caches.delete(k);
  } catch {
    // Sem Cache Storage (página não segura): nada a apagar.
  }
}

/**
 * Sai do painel: encerra a sessão (a API tira a pessoa das salas), limpa o navegador e volta ao login, mesmo se a API
 * falhar. Com alguém chamado na sala a API recusa: a pessoa segue logada e recebe o motivo.
 */
export async function leave(
  api: Api,
  navigate: (href: string) => void,
  clear: () => Promise<void> = clearBrowser,
): Promise<string | null> {
  try {
    await api.post("/v1/panel/auth/sign-out", {});
  } catch (e) {
    if (e instanceof ApiError && e.error === "room_has_call") return errorMessage(e);
    // Sem conexão: o cookie expira sozinho; a tela de login é o destino de qualquer jeito.
  }
  await clear();
  navigate("/login");
  return null;
}
