"use client";

import { useEffect, useState } from "react";

// No celular, o botão da lista fica preso embaixo depois da abertura, menos quando o formulário aparece.
export function MobileBar() {
  const [pastHero, setPastHero] = useState(false);
  const [atForm, setAtForm] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("hero-cta");
    const form = document.getElementById("lista");
    if (!hero || !form) return;
    const heroWatch = new IntersectionObserver(([e]) => setPastHero(!e?.isIntersecting));
    const formWatch = new IntersectionObserver(([e]) => setAtForm(Boolean(e?.isIntersecting)));
    heroWatch.observe(hero);
    formWatch.observe(form);
    return () => {
      heroWatch.disconnect();
      formWatch.disconnect();
    };
  }, []);

  return (
    <div className="mbar" data-show={pastHero && !atForm ? "" : undefined} aria-hidden="true">
      <a className="ds-btn ds-btn-primary ds-btn-default" href="#lista" tabIndex={-1}>
        entrar na lista de espera
      </a>
    </div>
  );
}
