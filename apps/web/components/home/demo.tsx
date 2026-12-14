"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/logo";

// As animações da página inicial: exemplos de uma manhã, sem dado real. Rodam em laço, param com o
// botão "pausar animações" (vale para todas) e ficam paradas no último quadro com o movimento reduzido.

let paused = false;
const listeners = new Set<() => void>();
const pauseStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => paused,
  toggle() {
    paused = !paused;
    for (const fn of listeners) fn();
  },
};

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(media.matches);
    const on = () => setReduce(media.matches);
    media.addEventListener("change", on);
    return () => media.removeEventListener("change", on);
  }, []);
  return reduce;
}

// O passo atual de um laço de `length` quadros; com o movimento reduzido, o último quadro.
function useLoop(length: number, ms: number) {
  const reduce = useReducedMotion();
  const stopped = useSyncExternalStore(pauseStore.subscribe, pauseStore.get, () => false);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduce || stopped) return;
    const id = setInterval(() => setStep((s) => (s + 1) % length), ms);
    return () => clearInterval(id);
  }, [reduce, stopped, length, ms]);
  return reduce ? length - 1 : step;
}

// Um número que conta até o valor novo.
function Count({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const t0 = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 500);
      setShown(Math.round(start + (value - start) * k));
      if (k < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      from.current = value;
    };
  }, [value]);
  return <>{shown}</>;
}

export function PauseButton() {
  const stopped = useSyncExternalStore(pauseStore.subscribe, pauseStore.get, () => false);
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <button
      type="button"
      className="ds-btn ds-btn-secondary ds-btn-compact pause"
      aria-pressed={stopped}
      onClick={pauseStore.toggle}
    >
      {stopped ? "continuar animações" : "pausar animações"}
    </button>
  );
}

type Phone = { clock: string; ahead: number; progress: number; note: string; push: boolean };

function PhoneScreen({ phone, rows }: { phone: Phone; rows?: boolean }) {
  return (
    <div className="phone">
      <div className="ph">
        <div className="ph-top">
          <span>{phone.clock}</span>
          <span>●●●</span>
        </div>
        <div className={phone.push ? "push on" : "push"}>
          <div className="push-top">
            <span>
              <Logo />
              fila saúde
            </span>
            <span>agora</span>
          </div>
          <b>venha agora</b>
          <p>Chegue até 9h50 e leia o QR da entrada.</p>
        </div>
        <h4>sua senha</h4>
        <div className="ticket">
          <small>consulta médica, UBS Centro</small>
          <b>C-012</b>
          <div className="ahead">
            <b>
              <Count value={phone.ahead} />
            </b>{" "}
            na sua frente
          </div>
        </div>
        <div className="prog">
          <i style={{ width: `${phone.progress}%` }} />
        </div>
        <p className="ph-note">{phone.note}</p>
        {rows ? (
          <div className="ph-rows">
            <div>
              entrou na fila<b>7h05</b>
            </div>
            <div>
              prazo para chegar<b>30 min</b>
            </div>
            <div>
              unidade<b>UBS Centro</b>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const SCENES = [
  {
    now: "C-011",
    room: "Consultório 1",
    waiting: 14,
    coming: 9,
    done: 31,
    arrived: "ainda em casa",
    status: ["way", "a caminho"],
    phone: { clock: "9:05", ahead: 6, progress: 30, note: "pode esperar em casa", push: false },
  },
  {
    now: "A-024",
    room: "Acolhimento 2",
    waiting: 13,
    coming: 9,
    done: 32,
    arrived: "ainda em casa",
    status: ["way", "a caminho"],
    phone: { clock: "9:20", ahead: 3, progress: 70, note: "hora de sair de casa", push: true },
  },
  {
    now: "A-024",
    room: "Acolhimento 2",
    waiting: 14,
    coming: 8,
    done: 32,
    arrived: "9h38",
    status: ["wait", "aguardando"],
    phone: { clock: "9:38", ahead: 1, progress: 88, note: "você chegou na unidade", push: false },
  },
  {
    now: "C-012",
    room: "Consultório 2",
    waiting: 13,
    coming: 8,
    done: 33,
    arrived: "9h38",
    status: ["in", "chamado"],
    phone: { clock: "9:50", ahead: 0, progress: 100, note: "é a sua vez", push: false },
  },
] as const;

const ROWS = [
  ["A-025", "acolhimento", "9h31", "wait", "aguardando"],
  ["K-004", "curativo", "9h34", "wait", "aguardando"],
  ["C-013", "consulta médica", "ainda em casa", "way", "a caminho"],
] as const;

// A janela da abertura: o painel da unidade e o celular de um paciente contam a mesma manhã.
export function HeroWindow() {
  const scene = SCENES[useLoop(SCENES.length, 2600)];
  return (
    <div className="win">
      <div
        className="shot"
        role="img"
        aria-label="exemplo do painel da unidade, com a fila do dia, e o celular de um paciente recebendo o aviso para vir"
      >
        <div className="app">
          <aside className="side">
            <span className="brand">
              <Logo />
              fila saúde
            </span>
            <div className="unit">
              UBS Centro <small>hoje</small>
            </div>
            <div className="nav-i on">
              <Icon d="M4 6h16M4 12h16M4 18h10" />
              fila do dia
            </div>
            <div className="nav-i">
              <Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c1-4 4.5-6 8-6s7 2 8 6" />
              estação
            </div>
            <div className="nav-i">
              <Icon d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 21h8" />
              TV da sala
            </div>
            <div className="nav-i">
              <Icon d="M4 4h16v16H4zM9 9h2v2H9zM13 13h2v2h-2z" />
              QR da entrada
            </div>
          </aside>
          <div className="main">
            <div className="chips">
              <span className="on">todos os serviços</span>
              <span>acolhimento</span>
              <span>consulta médica</span>
              <span>curativo</span>
            </div>
            <div className="kpis">
              <div className="kpi now">
                <small>chamando agora</small>
                <b>{scene.now}</b>
                <span>→ {scene.room}</span>
              </div>
              <div className="kpi">
                <small>aguardando</small>
                <b>
                  <Count value={scene.waiting} />
                </b>
              </div>
              <div className="kpi">
                <small>a caminho</small>
                <b>
                  <Count value={scene.coming} />
                </b>
              </div>
              <div className="kpi">
                <small>atendidos</small>
                <b>
                  <Count value={scene.done} />
                </b>
              </div>
            </div>
            <div className="rows">
              <div className="rows-h">
                <span>senha</span>
                <span>serviço</span>
                <span>chegou</span>
                <span>situação</span>
              </div>
              <div className="qrow">
                <b>C-012</b>
                <span>consulta médica</span>
                <span>{scene.arrived}</span>
                <span className={`st ${scene.status[0]}`}>{scene.status[1]}</span>
              </div>
              {ROWS.map(([code, service, arrived, kind, label]) => (
                <div className="qrow" key={code}>
                  <b>{code}</b>
                  <span>{service}</span>
                  <span>{arrived}</span>
                  <span className={`st ${kind}`}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <PhoneScreen phone={scene.phone} rows />
      </div>
      <div className="win-foot">
        <span>exemplo</span>
        <PauseButton />
      </div>
    </div>
  );
}

const STEPS = [
  {
    label: "pega a senha pelo celular, de casa",
    phone: { clock: "8:40", ahead: 8, progress: 20, note: "pode esperar em casa", push: false },
  },
  {
    label: "recebe o aviso para vir, com o prazo de chegada",
    phone: { clock: "9:20", ahead: 3, progress: 70, note: "hora de sair de casa", push: true },
  },
  {
    label: "chega, lê o QR da entrada e espera ser chamado",
    phone: { clock: "9:38", ahead: 1, progress: 90, note: "você chegou: leia o QR da entrada", push: false },
  },
];

// O celular da seção "em casa", com os três passos acesos em sequência.
export function PhoneSteps() {
  const step = useLoop(STEPS.length, 2800);
  return (
    <div className="split">
      <div className="art" aria-hidden="true">
        <PhoneScreen phone={STEPS[step].phone} />
      </div>
      <div>
        <h2 id="casa-h">
          a espera sai da sala e vai <span className="hl">para casa.</span>
        </h2>
        <p className="say">O paciente acompanha a fila pelo celular e só sai de casa quando a vez fica perto.</p>
        <ol className="steps3">
          {STEPS.map((s, i) => (
            <li key={s.label} className={i === step ? "on" : undefined}>
              <span>{i + 1}</span>
              {s.label}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const MORNINGS = {
  sem: {
    tab: "sem a fila saúde",
    result: "2h50",
    tone: "bad",
    steps: [
      ["7h00", "chega quando a unidade abre e pega a senha no balcão"],
      ["7h05", "espera na sala, sem saber quanto falta"],
      ["9h50", "é chamada para o Consultório 2"],
    ],
  },
  com: {
    tab: "com a fila saúde",
    result: "12 min",
    tone: "good",
    steps: [
      ["7h05", "de casa, entra na fila pelo app e recebe a senha C-012"],
      ["9h20", "recebe o aviso venha agora: chegue até 9h50"],
      ["9h38", "chega e lê o QR da entrada"],
      ["9h50", "a TV e o celular chamam C-012 para o Consultório 2"],
    ],
  },
} as const;

type Morning = keyof typeof MORNINGS;
const KEYS: Morning[] = ["sem", "com"];

// A faixa escura: a mesma manhã, sem e com a fila (horários de exemplo).
export function Mornings() {
  const [open, setOpen] = useState<Morning>("com");
  const tabs = useRef<Record<Morning, HTMLButtonElement | null>>({ sem: null, com: null });
  const day = MORNINGS[open];
  function key(e: React.KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const to: Morning = e.key === "ArrowLeft" ? "sem" : "com";
    setOpen(to);
    tabs.current[to]?.focus();
  }
  return (
    <>
      <div className="tabs" role="tablist" aria-label="comparar a manhã" onKeyDown={key}>
        {KEYS.map((k) => (
          <button
            key={k}
            ref={(el) => {
              tabs.current[k] = el;
            }}
            type="button"
            role="tab"
            id={`t-${k}`}
            aria-selected={open === k}
            aria-controls="manha-panel"
            tabIndex={open === k ? 0 : -1}
            className="ds-btn ds-btn-default tab"
            onClick={() => setOpen(k)}
          >
            {MORNINGS[k].tab}
          </button>
        ))}
      </div>
      <div className="panel" id="manha-panel" role="tabpanel" aria-labelledby={`t-${open}`}>
        <div className="result">
          <small>esperando na unidade</small>
          <b className={day.tone}>{day.result}</b>
        </div>
        <ol className="tl">
          {day.steps.map(([time, text]) => (
            <li key={time}>
              <b>{time}</b>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
