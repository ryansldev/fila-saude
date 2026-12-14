"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

// Aparece uma vez, quando entra na tela. Só se esconde depois que o script vê o bloco fora da tela:
// sem JavaScript (ou para quem busca a página), tudo fica visível. Com o movimento reduzido, o CSS mostra tudo.
export function Reveal({
  as = "div",
  className,
  children,
}: {
  as?: "div" | "li";
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"shown" | "waiting" | "seen">("shown");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setState("seen");
          io.disconnect();
        } else setState((now) => (now === "shown" ? "waiting" : now));
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Tag = as;
  return (
    <Tag
      ref={ref as never}
      className={[className, "rv", state === "waiting" ? "waiting" : ""].filter(Boolean).join(" ")}
    >
      {children}
    </Tag>
  );
}
