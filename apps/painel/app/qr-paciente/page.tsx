"use client";

import type { UnitQr } from "@fila-saude/schemas/queue";
import type { TodaySummary } from "@fila-saude/schemas/unit";
import { Bubble, DrLino, Logo } from "@fila-saude/ui/components/brand";
import { WallNote, WallSteps, WallTag } from "@fila-saude/ui/components/wall";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EntryQr } from "@/components/entry-qr";
import { useCurrentUnit } from "@/lib/current-unit";
import { qrVisible, speechWithoutSession } from "@/lib/qr";
import { useMe } from "@/lib/session";
import { useQuery } from "@/lib/use-query";

const STEPS = ["abra a câmera do celular", "aponte para o código ao lado", "pronto! fique de olho na TV"];

/**
 * QR de entrada, a tela do paciente (tela cheia, no monitor do balcão): o código grande, o Dr. Lino
 * falando com quem chega e os 3 passos. Aberta pela equipe, com a sessão dela; fundo sempre branco.
 */
export default function PatientQr() {
  const router = useRouter();
  const me = useMe();
  useEffect(() => {
    if (me.state === "anonymous") router.replace("/login");
  }, [me.state, router]);
  const { current, unit } = useCurrentUnit(["verify_and_mark_attendance", "open_cancel_close_session"]);
  const qr = useQuery<UnitQr>(current ? `/v1/panel/units/${current}/qr` : null, 5_000);
  const today = useQuery<TodaySummary[]>(current ? "/v1/panel/units/today" : null, 60_000);
  const valid = qrVisible(qr.detail, qr.error);
  const next = today.detail?.find((h) => h.unitId === current)?.nextOpening ?? null;
  const speech = valid
    ? "chegou? que bom! leia o código com a câmera do celular."
    : speechWithoutSession(next, unit?.timeZone ?? "America/Sao_Paulo");

  return (
    <main className="relative flex min-h-screen flex-col bg-card px-[5vw] pt-[2.4vw] pb-[4vw] text-neutral-900">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[1.25vw] font-semibold text-brand-900">
          <Logo className="size-[1.6vw] text-primary" />
          fila saúde
        </span>
        {unit ? (
          <span className="text-right text-[1.02vw] font-semibold text-brand-900">
            {unit.name}
            {unit.address ? (
              <span className="block text-[0.8em] font-semibold text-muted-foreground">
                {unit.address.street}, {unit.address.number} — {unit.address.neighborhood}
              </span>
            ) : null}
          </span>
        ) : null}
      </header>
      <div className="grid flex-1 grid-cols-[30%_1fr] items-center gap-x-[4%] pt-[4vw]">
        <div>
          {valid && qr.detail?.content ? (
            <EntryQr
              content={qr.detail.content}
              expiresAt={qr.detail.expiresAt}
              serverNow={qr.detail.now}
              intervalSeconds={qr.detail.intervalSeconds}
            />
          ) : null}
        </div>
        <div className="grid grid-cols-[27%_1fr] items-center gap-x-[4%]">
          <DrLino />
          <div className="flex flex-col gap-[1.5vw]">
            <Bubble className="text-[1.5vw] leading-tight">{speech}</Bubble>
            {valid ? (
              <>
                <WallSteps steps={STEPS} />
                <div className="flex flex-wrap gap-2">
                  {qr.detail?.sessions.map((s) => (
                    <WallTag key={s.id}>{s.queue.toLowerCase()}</WallTag>
                  ))}
                </div>
              </>
            ) : null}
            <WallNote>sem celular ou não deu certo? fale com a recepção.</WallNote>
          </div>
        </div>
      </div>
    </main>
  );
}
