"use client";

import { type Action, can, type Profile } from "@fila-saude/domain";
import type { SignalAlertOutput } from "@fila-saude/schemas/unit";
import { Alert, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { WifiOffIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { signalBand } from "@/lib/signal";
import { useQuery } from "@/lib/use-query";

/** Quem tem alguma ação da fila na unidade (recepção, admin, estações) vê a faixa, como a API confere. */
const QUEUE_ACTIONS: Action[] = ["open_cancel_close_session", "verify_and_mark_attendance", "operate_calls"];

/** QP2: a faixa no topo de todas as telas do painel da unidade quando a TV ou uma estação perde o sinal. */
export function SignalBand({ unitId, profiles }: { unitId: string | null; profiles: Profile[] }) {
  const sees = unitId !== null && QUEUE_ACTIONS.some((a) => can(profiles, a));
  // Ao vivo: o servidor remonta a faixa a cada ping (25 s), então um alerta novo não espera a consulta de 30 s.
  const { detail, error } = useQuery<SignalAlertOutput[]>(
    sees ? `/v1/panel/units/${unitId}/signal-alerts` : null,
    30_000,
    { live: true },
  );
  // Ao vivo, o mesmo alerta não chega de novo: um relógio próprio faz o "há N min" andar.
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  // Com a consulta falhando, o último resultado já não vale: sem faixa (nem um alerta velho, nem um "tudo certo").
  const band = error ? null : signalBand(detail ?? [], Date.now());
  if (!band) return null;
  return (
    // Compacta, numa linha: avisa sem empurrar a tela para baixo.
    <Alert variant={band.tone === "danger" ? "danger" : "warning"} className="py-2">
      <WifiOffIcon aria-hidden />
      <AlertTitle className="flex flex-wrap items-baseline gap-x-2">
        {band.title}
        <AlertDescription className="inline font-normal">{band.text}</AlertDescription>
      </AlertTitle>
    </Alert>
  );
}
