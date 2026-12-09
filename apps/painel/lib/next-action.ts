"use client";

import { useEffect } from "react";

/**
 * AD-087: o erro fica onde a pessoa agiu até a próxima ação dela. Enquanto `active`, o próximo toque ou tecla em
 * qualquer lugar da página chama `clear` (uma vez). A ação que mostrou o erro já passou quando ele aparece.
 */
export function useUntilNextAction(active: boolean, clear: () => void): void {
  useEffect(() => {
    if (!active) return;
    const onAction = () => clear();
    const opts = { capture: true, once: true } as const;
    document.addEventListener("pointerdown", onAction, opts);
    document.addEventListener("keydown", onAction, opts);
    return () => {
      document.removeEventListener("pointerdown", onAction, opts);
      document.removeEventListener("keydown", onAction, opts);
    };
  }, [active, clear]);
}
