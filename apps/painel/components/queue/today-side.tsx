"use client";

import type { QueueWaitlist, StationRooms, TodayList } from "@fila-saude/schemas/queue";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@fila-saude/ui/components/card";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { canAccess, MENU_ICONS, type UserProfile } from "@/lib/navigation";
import { dayNumbers, roomNow, sessionsOfDay, splitRooms, waitingQueues } from "@/lib/today-overview";
import { useQuery } from "@/lib/use-query";

// Os blocos em volta da fila de Atendimentos do dia: os números, as salas, as sessões, a lista de espera e os atalhos.

type Sessions = TodayList["sessions"];

/** Os números do dia, numa faixa só, ao lado do título. */
export function DayNumbers({ sessions }: { sessions: Sessions }) {
  const n = dayNumbers(sessions);
  const items = [
    ["Inscritos", n.taken],
    ["Na unidade", n.inUnit],
    ["A caminho", n.onTheWay],
    ["Atendidos", n.attended],
  ] as const;
  return (
    <Card size="sm" role="region" aria-label="Números do dia" className="grid grid-cols-2 gap-0 p-0 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-0.5 px-4 py-3 sm:not-first:border-l sm:not-first:border-border">
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className="ds-num text-2xl font-semibold tracking-tight">{value}</span>
        </div>
      ))}
    </Card>
  );
}

const TONE = { success: "success", warning: "warning", neutral: "neutral" } as const;

/** As salas agora: o que cada uma faz e o estado, sem o nome do paciente. Só para quem opera a estação. */
export function RoomsNow({ unitId, timeZone }: { unitId: string; timeZone: string }) {
  const q = useQuery<StationRooms>(`/v1/panel/units/${unitId}/station-rooms`, 15_000, { live: true });
  const { active, closed } = splitRooms(q.detail?.rooms ?? []);
  return (
    <Card size="sm" role="region" aria-label="Salas agora">
      <CardHeader>
        <CardTitle>Salas agora</CardTitle>
        <CardAction>
          <MoreLink href="/estacao">Estação</MoreLink>
        </CardAction>
      </CardHeader>
      <CardContent>
        {q.detail && active.length === 0 && closed.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma sala nesta unidade.</p>
        ) : null}
        {active.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border">
            {active.map((r) => {
              const s = roomNow(r, timeZone);
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="flex min-w-0 flex-col">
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

/** As sessões de hoje, na ordem do horário. */
export function SessionsOfDay({ sessions, timeZone }: { sessions: Sessions; timeZone: string }) {
  const list = sessionsOfDay(sessions, timeZone);
  if (list.length === 0) return null;
  return (
    <Card size="sm" role="region" aria-label="Sessões de hoje">
      <CardHeader>
        <CardTitle>Sessões de hoje</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col divide-y divide-border">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="ds-num w-24 shrink-0 text-sm text-neutral-600">{s.when}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{s.queue}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {s.professional ? `${s.professional}, ${s.taken}` : s.taken}
                </span>
              </span>
              <Badge variant={SESSION_STATE[s.state].variant} className="shrink-0">
                {SESSION_STATE[s.state].label}
              </Badge>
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
        <CardTitle>Lista de espera</CardTitle>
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
        <CardTitle>Atalhos</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-2">
        {list.map((s) => (
          <Button
            key={s.href}
            variant="secondary"
            icon={MENU_ICONS[s.href]}
            className="justify-start"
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
