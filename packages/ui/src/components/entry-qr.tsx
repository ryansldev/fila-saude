"use client";

import { styledQr } from "@fila-saude/ui/lib/qr";
import { cn } from "@fila-saude/ui/lib/utils";
import { useMemo } from "react";

/**
 * O QR de entrada: pontos pretos e o coração da marca no meio (`styledQr`), numa moldura branca com sombra leve e,
 * embaixo, a barrinha do tempo até o código trocar (`remaining`, de 1 a 0). Quem usa conta o tempo.
 */
function EntryQr({
  content,
  remaining,
  className,
}: {
  content: string;
  remaining?: number | null;
  className?: string;
}) {
  const svg = useMemo(() => styledQr(content), [content]);
  return (
    <div data-slot="entry-qr" className={cn("flex w-56 flex-col items-center", className)}>
      <div
        className="w-full rounded-lg border border-border bg-white p-[6%] shadow-xs [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG gerado localmente (styledQr).
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {remaining == null ? null : (
        <div className="mt-[6%] h-1 w-[70%] overflow-hidden rounded-full bg-neutral-100" aria-hidden>
          <div
            className="h-full rounded-full bg-brand-200 transition-[width] duration-500"
            style={{ width: `${Math.max(0, Math.min(1, remaining)) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

export { EntryQr };
