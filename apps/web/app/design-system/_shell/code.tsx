"use client";

import { Button } from "@fila-saude/ui/components/button";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";

/** O código do exemplo, com o botão de copiar. */
export function Code({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="border-t border-border bg-neutral-50">
      <div className="flex h-10 items-center justify-between border-b border-border pr-2 pl-4">
        <span className="text-sm font-medium text-neutral-600">Código</span>
        <Button
          variant="text"
          size="iconSmall"
          icon={copied ? CheckIcon : CopyIcon}
          aria-label={copied ? "Copiado" : "Copiar o código"}
          className="text-neutral-600 hover:text-foreground"
          onClick={() => {
            void navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        />
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-sm leading-6 text-neutral-800">
        <code>{code}</code>
      </pre>
    </div>
  );
}
