"use client";

import { Badge } from "@fila-saude/ui/components/badge";
import { Button, buttonVariants } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { Step, Steps } from "@fila-saude/ui/components/steps";
import { MonitorIcon, UserCheckIcon } from "lucide-react";
import Link from "next/link";
import { PatientPreview, useUnitQr } from "@/components/qr/patient-screen";
import { qrStatus } from "@/lib/qr";
import { queueActions } from "@/lib/queue";
import { useMe } from "@/lib/session";

/**
 * QR de entrada, a tela da equipe (RN-PRES-01): a tela do paciente ao vivo, com a situação e o botão que a abre no
 * monitor; ao lado, o que fazer quando não dá certo e como funciona.
 */
export default function StaffEntryQr() {
  const me = useMe();
  const data = useUnitQr();
  const status = qrStatus(data.state, data.qr?.sessions.map((s) => s.queue) ?? [], data.nextOpening, data.timeZone);
  const profiles = me.state === "authenticated" ? me.me.profiles : [];
  const canMark = data.current !== null && queueActions(profiles, data.current, "open").attendance;

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="QR de entrada"
        description="Quem já se inscreveu lê este código ao chegar e entra na fila de hoje."
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card role="region" aria-label="Tela do paciente" className="gap-0 py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 max-sm:px-4">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">Tela do paciente</h2>
                <span role="status">{status ? <Badge variant={status.tone}>{status.label}</Badge> : null}</span>
              </div>
              <p className="text-sm text-muted-foreground">{status?.text ?? "Buscando o código…"}</p>
            </div>
            <Button icon={MonitorIcon} onClick={() => window.open("/qr-paciente", "_blank", "noopener")}>
              Abrir no monitor
            </Button>
          </div>
          <PatientPreview data={data} />
        </Card>
        <div className="grid gap-6 max-xl:md:grid-cols-2">
          <Card role="region" aria-label="Não deu certo?" className="gap-3 px-5">
            <h2 className="text-base font-semibold">Não deu certo?</h2>
            <p className="text-neutral-600">
              Sem celular, câmera que não lê ou aviso de "passe na recepção": a recepção confere o documento e marca a
              presença.
            </p>
            {canMark ? (
              <Link href="/atendimentos" className={buttonVariants({ variant: "secondary", className: "self-start" })}>
                <UserCheckIcon aria-hidden />
                Marcar presença
              </Link>
            ) : null}
          </Card>
          <Card role="region" aria-label="Como funciona" className="gap-4 px-5">
            <h2 className="text-base font-semibold">Como funciona</h2>
            <Steps>
              <Step mark={1}>
                Tem TV na sala de espera? Ela já mostra o código. Se não tem, abra num monitor virado para quem chega e
                aperte F11.
              </Step>
              <Step mark={2}>A pessoa lê com o celular e aparece "Esperando" em Atendimentos do dia.</Step>
              <Step mark={3}>
                O código troca a cada {data.qr?.intervalSeconds ?? 30} segundos. Foto antiga não vale.
              </Step>
            </Steps>
          </Card>
        </div>
      </div>
    </div>
  );
}
