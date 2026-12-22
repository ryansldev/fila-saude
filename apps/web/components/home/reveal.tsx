"use client";

import { type ComponentProps, useEffect, useRef, useState } from "react";

/** Marca o bloco como visto quando um terço dele entra na tela, uma vez só (os filhos animam pelo `home.css`). */
export function Reveal({ children, ...props }: ComponentProps<"div">) {
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} data-reveal="" data-shown={shown ? "" : undefined} {...props}>
      {children}
    </div>
  );
}
