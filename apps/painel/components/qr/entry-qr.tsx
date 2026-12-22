"use client";

import { EntryQr as KitEntryQr } from "@fila-saude/ui/components/entry-qr";
import { useEffect, useMemo, useState } from "react";
import { qrRemaining } from "@/lib/qr";

/** O QR de entrada do kit com a barrinha contada pelo relógio do servidor (a resposta do QR traz a hora dele). */
export function EntryQr({
  content,
  expiresAt,
  serverNow,
  intervalSeconds,
}: {
  content: string;
  expiresAt: string | null;
  serverNow: string;
  intervalSeconds: number;
}) {
  const [now, setNow] = useState(() => Date.now());
  // Quando chegou a resposta, no relógio do computador: a barrinha conta o que passou desde então.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `serverNow` muda a cada resposta (é o gatilho).
  const receivedAt = useMemo(() => Date.now(), [serverNow]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const remaining = qrRemaining(expiresAt, Date.parse(serverNow), receivedAt, now, intervalSeconds);
  return <KitEntryQr content={content} remaining={remaining} className="w-full" />;
}
