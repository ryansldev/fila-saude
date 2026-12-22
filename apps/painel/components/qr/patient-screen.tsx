"use client";

import type { UnitQr } from "@fila-saude/schemas/queue";
import type { TodaySummary } from "@fila-saude/schemas/unit";
import { Bubble, DrLino, Logo } from "@fila-saude/ui/components/brand";
import { WallNote, WallSteps, WallTag } from "@fila-saude/ui/components/wall";
import { useEffect, useRef, useState } from "react";
import { useCurrentUnit } from "@/lib/current-unit";
import { patientSpeech, qrState } from "@/lib/qr";
import { useQuery } from "@/lib/use-query";
import { cn } from "@/lib/utils";
import { EntryQr } from "./entry-qr";

const STEPS = ["abra a câmera do celular", "aponte para o código ao lado", "pronto! fique de olho na TV"];

/** O QR da unidade escolhida, para a tela da equipe e a do paciente: o código, a situação e a próxima abertura. */
export function useUnitQr() {
  const { current, unit, error } = useCurrentUnit(["verify_and_mark_attendance", "open_cancel_close_session"]);
  const qr = useQuery<UnitQr>(current ? `/v1/panel/units/${current}/qr` : null, 5_000);
  const today = useQuery<TodaySummary[]>(current ? "/v1/panel/units/today" : null, 60_000);
  // `undefined`: ainda não se sabe (a consulta não chegou ou falhou); `null`: nada mais abre hoje.
  const nextOpening = today.detail?.find((h) => h.unitId === current)?.nextOpening;
  return {
    current,
    unit,
    qr: qr.detail,
    state: qrState(qr.detail, error ?? qr.error),
    nextOpening,
    timeZone: unit?.timeZone ?? "America/Sao_Paulo",
  };
}

/**
 * A tela do paciente (RN-PRES-01), lida de longe: o código grande, o Dr. Lino falando com quem chega e os 3 passos.
 * Tudo em `vw`, em fundo sempre branco. Sem código, só o Dr. Lino, dizendo por quê.
 */
export function PatientScreen({ data, className }: { data: ReturnType<typeof useUnitQr>; className?: string }) {
  const { qr, state, unit } = data;
  return (
    <div className={cn("flex flex-col bg-card px-[5vw] pt-[2.4vw] pb-[3vw] leading-snug text-neutral-900", className)}>
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[1.25vw] font-semibold text-brand-900">
          <Logo className="size-[1.6vw] text-primary" />
          fila saúde
        </span>
        {unit ? (
          <span className="text-right text-[1.02vw] font-semibold text-brand-900">
            {unit.name}
            {unit.address ? (
              <span className="block text-[0.8em] text-muted-foreground">
                {unit.address.street}, {unit.address.number}, {unit.address.neighborhood}
              </span>
            ) : null}
          </span>
        ) : null}
      </header>
      {state === "open" && qr?.content ? (
        <div className="grid flex-1 grid-cols-[38%_1fr] items-center gap-x-[4%]">
          <EntryQr
            content={qr.content}
            expiresAt={qr.expiresAt}
            serverNow={qr.now}
            intervalSeconds={qr.intervalSeconds}
          />
          <div className="grid grid-cols-[30%_1fr] items-center gap-x-[5%]">
            <DrLino className="w-full" />
            <div className="flex flex-col gap-[1.5vw]">
              <Bubble className="text-[1.5vw] leading-tight">{patientSpeech(state, undefined, data.timeZone)}</Bubble>
              <WallSteps steps={STEPS} />
              <div className="flex flex-wrap gap-[0.5vw]">
                {qr.sessions.map((s) => (
                  <WallTag key={s.id}>{s.queue.toLowerCase()}</WallTag>
                ))}
              </div>
              <WallNote>sem celular ou não deu certo? fale com a recepção.</WallNote>
            </div>
          </div>
        </div>
      ) : state === "loading" ? null : (
        <div className="flex flex-1 items-center justify-center gap-[4vw]">
          <DrLino className="w-[18vw]" />
          <Bubble className="max-w-[38vw] text-[2.6vw] leading-tight">
            {patientSpeech(state, data.nextOpening, data.timeZone)}
          </Bubble>
        </div>
      )}
    </div>
  );
}

/** A tela do paciente inteira (a largura da janela, em 16:9), reduzida para caber onde a prévia está. */
export function PatientPreview({ data }: { data: ReturnType<typeof useUnitQr> }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / window.innerWidth);
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return (
    <div ref={box} role="img" aria-label="Prévia da tela do paciente" className="relative aspect-video overflow-hidden">
      <div
        inert
        className="absolute top-0 left-0 h-[56.25vw] w-screen origin-top-left"
        style={{ transform: `scale(${scale})` }}
      >
        <PatientScreen data={data} className="h-full" />
      </div>
    </div>
  );
}
