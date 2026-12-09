"use client";

import { Volume2Icon, VolumeXIcon, XIcon } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useState } from "react";
import { Notice } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Bubble, DrLino } from "@/components/ui/dr-lino";

/**
 * As peças das telas passo a passo do painel (criar a fila, abrir a sessão; painel-fila.md): o progresso, o som, o
 * Dr. Lino explicando cada pergunta, o elogio ao continuar e o confete ao terminar.
 */

export const PRAISE = ["boa!", "isso!", "ótimo!", "perfeito!"];
const SOUND_KEY = "fila-saude:som";

/** Um bipe curto sintetizado (sem arquivo de áudio); `notes` sobe em escala para a comemoração. */
export function beep(notes: number[]) {
  try {
    const ctx = new AudioContext();
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.09);
      o.stop(ctx.currentTime + i * 0.09 + 0.2);
    });
  } catch {
    // Sem áudio no navegador: segue em silêncio.
  }
}

export const CHEER = [523, 659, 784, 1047];

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Confete ao terminar: pedacinhos coloridos caindo, sem CSS próprio (Web Animations); nada com "reduzir movimento". */
export function confetti(host: HTMLElement | null) {
  if (!host || reducedMotion()) return;
  const colors = ["#1a73c8", "#2f9e44", "#f59f00", "#e8590c", "#7048e8"];
  for (let i = 0; i < 40; i++) {
    const piece = document.createElement("span");
    Object.assign(piece.style, {
      position: "absolute",
      top: "-12px",
      left: `${Math.random() * 100}%`,
      width: "10px",
      height: "14px",
      borderRadius: "3px",
      background: colors[i % colors.length],
      pointerEvents: "none",
    });
    host.appendChild(piece);
    const dx = (Math.random() - 0.5) * 200;
    piece
      .animate(
        [
          { transform: "none" },
          { transform: `translate(${dx}px, 760px) rotate(${Math.random() * 720}deg)`, opacity: 0.2 },
        ],
        { duration: 1400 + Math.random() * 600, easing: "cubic-bezier(.2,.6,.4,1)" },
      )
      .finished.then(() => piece.remove());
  }
}

/** O som ligado ou não, lembrado no navegador (o mesmo para todas as telas passo a passo). */
export function useSound(): [boolean, () => void] {
  const [sound, setSound] = useState(true);
  useEffect(() => {
    setSound(localStorage.getItem(SOUND_KEY) !== "off");
  }, []);
  return [
    sound,
    () => {
      localStorage.setItem(SOUND_KEY, sound ? "off" : "on");
      setSound(!sound);
    },
  ];
}

/** A moldura: sair, a barra de progresso com "n de m" e o som. */
export function WizardFrame({
  frameRef,
  index,
  total,
  done,
  sound,
  toggleSound,
  onClose,
  children,
}: {
  frameRef: RefObject<HTMLDivElement | null>;
  index: number;
  total: number;
  done: boolean;
  sound: boolean;
  toggleSound: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      ref={frameRef}
      className="relative flex min-h-[640px] flex-col overflow-hidden rounded-[22px] border border-slate-300 bg-white shadow-[0_10px_30px_#0f172a1a]"
    >
      <div className="flex items-center gap-4 px-6 py-4">
        <Button variant="text" size="icon" icon={XIcon} aria-label="Sair sem salvar" onClick={onClose} />
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-[#e9eef0]" aria-hidden>
          <div
            className="h-full rounded-full bg-[var(--ds-action)] transition-[width] motion-reduce:transition-none"
            style={{ width: `${done ? 100 : ((index + 1) / total) * 100}%` }}
          />
        </div>
        <span className="text-sm font-extrabold whitespace-nowrap text-slate-500">
          {Math.min(index + 1, total)} de {total}
        </span>
        <Button
          variant="text"
          size="icon"
          icon={sound ? Volume2Icon : VolumeXIcon}
          aria-label={sound ? "Desligar o som" : "Ligar o som"}
          onClick={toggleSound}
        />
      </div>
      {children}
    </div>
  );
}

/** Uma pergunta: o título, o Dr. Lino com o balão, as opções, o que falta e o erro da API. */
export function Ask({
  title,
  says,
  missing,
  error,
  children,
}: {
  title: string;
  says: ReactNode;
  missing: string | null;
  error: string | null;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[700px] flex-1 flex-col gap-5 px-5 pt-2 pb-7">
      <h2 className="text-[26px] leading-tight font-black">{title}</h2>
      <div className="flex items-center gap-2.5">
        <DrLino className="w-20 shrink-0 sm:w-24" />
        <Bubble className="max-w-[460px]">{says}</Bubble>
      </div>
      {children}
      {missing ? <p className="text-sm font-bold text-slate-500">{missing}</p> : null}
      <Notice text={error} />
    </div>
  );
}

/** O fim: o Dr. Lino comemora, com o que foi feito e os próximos passos. */
export function Done({ title, text, children }: { title: string; text: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-8 text-center">
      <DrLino className="w-36" />
      <h2 className="text-3xl font-black">{title}</h2>
      <p className="max-w-md text-slate-600">{text}</p>
      <div className="flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

export const BAR = "flex items-center justify-between gap-3 border-t-2 border-[var(--ds-line)] px-6 py-4";

/** O elogio no rodapé ao continuar. */
export function PraiseBar({ text }: { text: string }) {
  return (
    <div className={`${BAR} bg-[#d7f5dd]`} aria-live="polite">
      <span className="text-xl font-black text-[#1d6b2c]">{text}</span>
    </div>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[13px] font-extrabold text-[#155fa6]">
      {children}
    </span>
  );
}

/** Os grupos do resumo, cada um num cartão com as linhas (SummaryRow). */
export function SummaryGroups({ groups }: { groups: { title: string; rows: ReactNode[] }[] }) {
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <div key={g.title} className="flex flex-col gap-2">
          <h3 className="font-black">{g.title}</h3>
          <div className="overflow-hidden rounded-[18px] border-2 border-b-4 border-[var(--ds-line)]">{g.rows}</div>
        </div>
      ))}
    </div>
  );
}
