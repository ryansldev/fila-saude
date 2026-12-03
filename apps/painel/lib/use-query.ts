"use client";

import { LiveClient } from "@fila-saude/schemas/live";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { useApi } from "@/lib/api-context";
import { errorMessage } from "@/lib/forms/errors";

/** O erro que o canal manda no formato da API (`{ error, message? }`). */
function liveError(status: number, body: unknown): ApiError {
  const b = (body ?? {}) as { error?: unknown; message?: unknown };
  return new ApiError(
    status,
    typeof b.error === "string" ? b.error : "invalid_response",
    typeof b.message === "string" ? b.message : undefined,
  );
}

/**
 * Lê `caminho` e repete a cada `ms` (PD-33). `null` = não busca.
 * - Trocar de caminho limpa o dado; recarregar não (a tela não pisca nem perde a seleção).
 * - A próxima consulta só sai `ms` depois da resposta anterior (nunca duas ao mesmo tempo).
 * - `setDetail` (resposta de uma ação) vence qualquer consulta que já estava no ar e, ao vivo, a tela montada antes
 *   dela (pela hora do servidor, `now`).
 * - `live` (plano do WebSocket): assiste a tela pelo canal `/v1/live`; enquanto ele está conectado, a consulta
 *   para, e volta sozinha quando ele cai (o plano B). Sem o canal (fora do navegador, nos testes), só a consulta.
 */
export function useQuery<T>(path: string | null, ms: number, options: { live?: boolean } = {}) {
  const api = useApi();
  const [detail, setRawDetail] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const generation = useRef(0);
  const lastPath = useRef<string | null>(null);
  const connected = useRef(false);
  /** A hora do servidor (`now`) da última resposta de ação: tela ao vivo montada antes dela é velha. */
  const actionNow = useRef<number | null>(null);
  const live = options.live === true;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `versao` é o gatilho da recarga.
  useEffect(() => {
    if (lastPath.current !== path) {
      lastPath.current = path;
      setRawDetail(null);
      setError(null);
    }
    if (!path) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fetch = async () => {
      const my = generation.current;
      try {
        const d = await api.get<T>(path);
        if (active && my === generation.current) {
          setRawDetail(d);
          setError(null);
        }
      } catch (e) {
        if (active) setError(errorMessage(e));
      }
    };
    // Conectado ao canal, a consulta espera; a primeira volta (a carga ou a recarga, `versao`) consulta sempre.
    const loop = async (first = false) => {
      if (first || !connected.current) await fetch();
      if (active) timer = setTimeout(() => void loop(), ms);
    };
    void loop(true);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [api, path, ms, version]);

  useEffect(() => {
    const open = api.openLive;
    if (!live || !path || !open) return;
    const client = new LiveClient({
      url: "",
      path,
      socket: () => open(),
      onView: (body) => {
        // Montada antes da última ação (outra ação da unidade disparou a montagem): desfaria a resposta da ação.
        const at = serverNow(body);
        if (at !== null && actionNow.current !== null && at < actionNow.current) return;
        generation.current++;
        setRawDetail(body as T);
        setError(null);
      },
      onError: (status, body) => setError(errorMessage(liveError(status, body))),
      onConnected: (c) => {
        connected.current = c;
      },
    });
    client.start();
    return () => {
      client.stop();
      connected.current = false;
    };
  }, [api, path, live]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setDetail = useCallback((d: T | null) => {
    generation.current++;
    actionNow.current = serverNow(d);
    setRawDetail(d);
  }, []);
  return { detail, error, reload, setDetail };
}

/** A hora do servidor na tela (`now`, nas que têm), em ms; `null` sem ela. */
function serverNow(body: unknown): number | null {
  const now = body !== null && typeof body === "object" ? (body as { now?: unknown }).now : undefined;
  const at = typeof now === "string" ? Date.parse(now) : Number.NaN;
  return Number.isNaN(at) ? null : at;
}
