"use client";

import { Logo } from "@fila-saude/ui/components/brand";
import { useEffect, useRef } from "react";
import { fitTv } from "@/lib/site-waitlist";

const SERVICES = [
  { name: "Acolhimento", waiting: 4, coming: 3 },
  { name: "Consulta médica", waiting: 5, coming: 2 },
  { name: "Curativo", waiting: 1, coming: 0 },
];

const LAST_CALLS = [
  ["C-011", "Consultório 1"],
  ["A-024", "Acolhimento 2"],
  ["K-003", "Curativo"],
  ["V-007", "Sala de vacina"],
];

// A TV aprovada (tv.md): branca, azul cheio só na chamada; só senhas, nunca nomes (RN-TV-05).
export function Tv() {
  const tv = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = tv.current;
    const frame = panel.current;
    const scr = screen.current;
    if (!box || !frame || !scr) return;
    const fit = () => {
      box.classList.toggle("small", fitTv(frame.clientWidth).small);
      const { scale, height } = fitTv(frame.clientWidth, scr.offsetHeight);
      scr.style.transform = `scale(${scale})`;
      frame.style.height = `${height}px`;
      frame.dataset.fit = "";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={tv}
      className="tv"
      role="img"
      aria-label="Exemplo da TV da sala de espera: chamando a senha C-012 para o Consultório 2, últimas chamadas, quantos aguardam e quantos estão a caminho em cada serviço, e o QR de entrada. Só senhas, nunca nomes."
    >
      <div ref={panel} className="panel">
        <div ref={screen} className="scr">
          <div className="scr-top">
            <span className="scr-brand">
              <Logo />
              fila saúde
            </span>
            <b>UBS Centro</b>
            <span className="num">09:50</span>
          </div>
          <div className="scr-grid">
            <div className="card call">
              <p className="lh">chamando agora</p>
              <div className="n num">
                <span className="old">C-011</span>
                <span className="new">C-012</span>
              </div>
              <p className="to">→ Consultório 2</p>
            </div>
            <div className="card last">
              <p className="lh">últimas chamadas</p>
              {LAST_CALLS.map(([ticket, room]) => (
                <p key={ticket} className="num">
                  <b>{ticket}</b>
                  <span>{room}</span>
                </p>
              ))}
            </div>
            <div className="svcs">
              {SERVICES.map((s) => (
                <div key={s.name} className="svc">
                  <b>{s.name}</b>
                  <span className="w">
                    <PeopleIcon />
                    {s.waiting} aguardando
                  </span>
                  <span className="c">
                    <WalkingIcon />
                    {s.coming} a caminho
                  </span>
                </div>
              ))}
            </div>
            <div className="card qr">
              <QrIcon />
              <span>chegou? leia o QR</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PeopleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .7 3 2.8 3 6" />
    </svg>
  );
}

function WalkingIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="13" cy="4.5" r="2" />
      <path d="M10 21l2-6 3 3v3M12 15l-1-5 4 2 3-1M11 10l-3 2-1 3" />
    </svg>
  );
}

function QrIcon() {
  return (
    <svg viewBox="0 0 21 21" aria-hidden="true" shapeRendering="crispEdges">
      <path
        fill="#0c2e4e"
        d="M0 0h7v7H0zM1 1v5h5V1zM2 2h3v3H2zM14 0h7v7h-7zM15 1v5h5V1zM16 2h3v3h-3zM0 14h7v7H0zM1 15v5h5v-5zM2 16h3v3H2zM8 0h2v2H8zM11 1h2v3h-2zM8 3h2v2H8zM9 6h3v2H9zM8 9h4v2H8zM13 8h2v3h-2zM16 9h4v2h-4zM0 8h3v2H0zM4 9h3v2H4zM8 12h2v2H8zM11 12h3v2h-3zM15 12h2v3h-2zM18 12h3v2h-3zM8 15h3v2H8zM12 15h2v4h-2zM8 18h3v3H8zM15 16h2v2h-2zM18 15h3v3h-3zM15 19h6v2h-6z"
      />
    </svg>
  );
}
