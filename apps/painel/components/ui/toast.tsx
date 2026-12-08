"use client";

import { CheckIcon, InfoIcon, XIcon } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Avisos (AD-087, regra B): o resultado de uma ação (sucesso) e a informação que chega sozinha viram toast, no canto de
// baixo à direita; o erro fica no lugar onde a pessoa agiu (campo, botão, linha), nunca aqui.

type Kind = "ok" | "info";
type Item = { id: number; kind: Kind; text: string };

const LIFE: Record<Kind, number> = { ok: 6_000, info: 8_000 };
const MAX = 3;

const STYLE = {
  ok: { icon: CheckIcon, box: "border-b-[#bfe5c7]", mark: "bg-[#eefaf0] text-[#2f9e44]", bar: "bg-[#2f9e44]" },
  info: { icon: InfoIcon, box: "border-b-[#cfe3f7]", mark: "bg-primary-50 text-primary", bar: "bg-primary" },
} as const;

type Toast = { ok: (text: string) => void; info: (text: string) => void };

const Context = createContext<Toast | null>(null);

export function useToast(): Toast {
  const t = useContext(Context);
  if (!t) throw new Error("useToast fora do ToastProvider");
  return t;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);
  const close = useCallback((id: number) => setItems((all) => all.filter((i) => i.id !== id)), []);
  const show = useCallback((kind: Kind, text: string) => {
    setItems((all) => {
      // O mesmo aviso de novo (dois cliques, a mesma resposta): troca o antigo, para o tempo recomeçar.
      const rest = all.filter((i) => !(i.kind === kind && i.text === text));
      next.current += 1;
      return [...rest, { id: next.current, kind, text }].slice(-MAX);
    });
  }, []);
  const api = useMemo<Toast>(() => ({ ok: (t) => show("ok", t), info: (t) => show("info", t) }), [show]);
  return (
    <Context.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-[min(380px,calc(100vw-40px))] flex-col gap-2.5">
        {items.map((i) => (
          <ToastCard key={i.id} item={i} onClose={close} />
        ))}
      </div>
    </Context.Provider>
  );
}

// `onClose` é estável (o `close` do provider): o tempo de um aviso não recomeça quando outro chega ou sai.
function ToastCard({ item, onClose }: { item: Item; onClose: (id: number) => void }) {
  const s = STYLE[item.kind];
  const Icon = s.icon;
  const life = LIFE[item.kind];
  useEffect(() => {
    const t = setTimeout(() => onClose(item.id), life);
    return () => clearTimeout(t);
  }, [onClose, item.id, life]);
  return (
    <div
      role="status"
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-2xl border-2 border-b-4 border-[var(--ds-line)] bg-white py-3 pr-2 pl-3.5 shadow-[0_10px_26px_#0f172a26] motion-safe:animate-[toast-in_.22s_ease-out]",
        s.box,
      )}
    >
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[10px]", s.mark)}>
        <Icon className="size-[18px]" strokeWidth={2.6} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="text-sm font-bold text-slate-800">{item.text}</p>
        <div
          className={cn("mt-2 h-[3px] rounded-full opacity-35 motion-safe:animate-[toast-bar_linear_forwards]", s.bar)}
          style={{ animationDuration: `${life}ms` }}
          aria-hidden
        />
      </div>
      <Button variant="text" size="icon" icon={XIcon} aria-label="Fechar aviso" onClick={() => onClose(item.id)} />
    </div>
  );
}
