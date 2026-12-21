"use client";

import type { QueueWaitlist, StationRooms, TodayList } from "@fila-saude/schemas/queue";
import { Badge, StatusDot } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@fila-saude/ui/components/card";
import { ItemMedia } from "@fila-saude/ui/components/item";
import { ArrowRightIcon, DoorOpenIcon } from "lucide-react";
import Link from "next/link";
import { canAccess, MENU_ICONS, type UserProfile } from "@/lib/navigation";
import { dayNumbers, roomNow, sessionsOfDay, splitRooms, waitingQueues } from "@/lib/today-overview";
import { useQuery } from "@/lib/use-query";

// Os blocos em volta da fila de Atendimentos do dia: os números, as salas, as sessões, a lista de espera e os atalhos.

type Sessions = TodayList["sessions"];

/** Os números do dia ao lado do título: o total grande e, ao lado, cada parte com a cor dela. */
export function DayNumbers({ sessions }: { sessions: Sessions }) {
  const n = dayNumbers(sessions);
  const parts = [
    ["Na unidade", n.inUnit, "info"],
    ["A caminho", n.onTheWay, "warning"],
    ["Atendidos", n.attended, "success"],
  ] as const;
  return (
    <Card size="sm" role="region" aria-label="Números do dia" className="flex-row gap-0 p-0">
      <div className="flex flex-col justify-center px-5 py-3">
        <span className="text-sm text-muted-foreground">Inscritos hoje</span>
        <span className="ds-num text-3xl font-semibold tracking-tight">{n.taken}</span>
      </div>
      {parts.map(([label, value, dot]) => (
        <div key={label} className="flex flex-col justify-center border-l border-border px-5 py-3">
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <StatusDot tone={dot} aria-hidden />
            {label}
          </span>
          <span className="ds-num text-xl font-semibold">{value}</span>
        </div>
      ))}
    </Card>
  );
}

const TONE = { success: "success", warning: "warning", neutral: "neutral" } as const;

/** As salas agora: o que cada uma faz e o estado, sem o nome do paciente. Só para quem opera a estação. */
export function RoomsNow({ unitId, timeZone, className }: { unitId: string; timeZone: string; className?: string }) {
  const q = useQuery<StationRooms>(`/v1/panel/units/${unitId}/station-rooms`, 15_000, { live: true });
  const { active, closed } = splitRooms(q.detail?.rooms ?? []);
  return (
    <Card size="sm" role="region" aria-label="Salas agora" className={className}>
      <CardHeader>
        <CardTitle className="text-base!">Salas agora</CardTitle>
        <CardAction>
          <MoreLink href="/estacao">Estação</MoreLink>
        </CardAction>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto">
        {q.detail && active.length === 0 && closed.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma sala nesta unidade.</p>
        ) : null}
        {active.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border">
            {active.map((r) => {
              const s = roomNow(r, timeZone);
              return (
                <li key={r.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <ItemMedia variant="tile" className="size-9">
                    <DoorOpenIcon aria-hidden />
                  </ItemMedia>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{r.name}</span>
                    <span className="truncate text-sm text-muted-foreground">{s.queue}</span>
                  </span>
                  <Badge variant={TONE[s.tone]} className="shrink-0">
                    {s.state}
                  </Badge>
                </li>
              );
            })}
          </ul>
        ) : null}
        {closed.length > 0 ? (
          <p className={active.length > 0 ? "mt-3 text-sm text-muted-foreground" : "text-sm text-muted-foreground"}>
            {active.length === 0 ? "Todas fechadas: " : "Fechadas: "}
            {closed.join(", ")}.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

const SESSION_STATE = {
  planned: { label: "Planejada", variant: "neutral" },
  open: { label: "Aberta", variant: "success" },
  closed: { label: "Encerrada", variant: "outline" },
  cancelled: { label: "Cancelada", variant: "outline" },
} as const;

const SESSION_BAR = {
  planned: "bg-neutral-300",
  open: "bg-success-solid",
  closed: "bg-neutral-200",
  cancelled: "bg-neutral-200",
} as const;

/** A agenda de hoje: o horário à esquerda e cada sessão com uma barra na cor do estado. */
export function SessionsOfDay({ sessions, timeZone }: { sessions: Sessions; timeZone: string }) {
  const list = sessionsOfDay(sessions, timeZone);
  if (list.length === 0) return null;
  return (
    <Card size="sm" role="region" aria-label="Sessões de hoje">
      <CardHeader>
        <CardTitle className="text-base!">Sessões de hoje</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-3">
          {list.map((s) => (
            <li key={s.id} className="flex items-stretch gap-3">
              <span className="ds-num w-12 shrink-0 pt-0.5 text-sm text-muted-foreground">{s.when.slice(0, 5)}</span>
              <span className={`w-1 shrink-0 ${SESSION_BAR[s.state]}`} aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{s.queue}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">{SESSION_STATE[s.state].label}</span>
                </span>
                <span className="truncate text-sm text-muted-foreground">
                  {s.when}, {s.professional ? `${s.professional}, ${s.taken}` : s.taken}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

/** Quem espera vaga na agenda, por fila. Só para quem agenda. */
export function Waitlist({ unitId }: { unitId: string }) {
  const q = useQuery<QueueWaitlist[]>(`/v1/panel/units/${unitId}/waitlist`, 60_000);
  const list = waitingQueues(q.detail ?? []);
  return (
    <Card size="sm" role="region" aria-label="Lista de espera">
      <CardHeader>
        <CardTitle className="text-base!">Lista de espera</CardTitle>
        <CardAction>
          <MoreLink href="/agendamento">Agendamento</MoreLink>
        </CardAction>
      </CardHeader>
      <CardContent>
        {q.detail && list.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguém esperando vaga.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {list.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="truncate font-medium">{w.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {w.alerts > 0 ? <Badge variant="warning">{w.alerts} com alerta</Badge> : null}
                  <span className="ds-num text-sm text-neutral-600">{w.waiting} esperando</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

const SHORTCUTS = [
  { href: "/sessoes", label: "Sessões" },
  { href: "/qr", label: "QR de entrada" },
  { href: "/estacao", label: "Estação" },
  { href: "/agendamento", label: "Agendamento" },
] as const;

/** Os atalhos para as telas de trabalho, só os que a pessoa pode abrir. */
export function Shortcuts({ profiles }: { profiles: UserProfile[] }) {
  const list = SHORTCUTS.filter((s) => canAccess(s.href, profiles));
  if (list.length === 0) return null;
  return (
    <Card size="sm" role="region" aria-label="Atalhos">
      <CardHeader>
        <CardTitle className="text-base!">Atalhos</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-2">
        {list.map((s) => (
          <Button
            key={s.href}
            variant="secondary"
            icon={MENU_ICONS[s.href]}
            className="h-auto flex-col items-start gap-2 py-3 text-left [&_svg]:size-5"
            nativeButton={false}
            render={<Link href={s.href} />}
          >
            {s.label}
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}

function MoreLink({ href, children }: { href: string; children: string }) {
  return (
    <Button variant="text" size="compact" nativeButton={false} render={<Link href={href} />}>
      {children}
      <ArrowRightIcon aria-hidden />
    </Button>
  );
}
