"use client";

import type { Session } from "@fila-saude/schemas/session";
import { AgendaEvent } from "@fila-saude/ui/components/agenda-event";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { addDays, calendarBlocks, dayLabel, hourRange, weekOf, weekTitle } from "@/lib/calendar";
import { bandsText } from "@/lib/forms/session";
import { cn } from "@/lib/utils";

/** A altura de uma hora na agenda, em px. */
const HOUR = 52;
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const STATE = { planned: "planejada", open: "aberta", closed: "encerrada", cancelled: "cancelada" } as const;

/**
 * A semana de Sessões como no Google Agenda: os dias em colunas, as horas em linhas e cada faixa da sessão como um
 * bloco na cor do serviço. Clicar no dia escolhe o dia (para "Adicionar sessão"); clicar na sessão abre a edição.
 */
export function WeekCalendar({
  day,
  today,
  sessions,
  queueName,
  queueTone,
  timeZone,
  onDay,
  onPick,
  nowMinutes,
}: {
  day: string;
  today: string;
  sessions: Session[];
  queueName: (id: string) => string;
  queueTone: (id: string) => number;
  timeZone: string;
  onDay: (day: string) => void;
  onPick: (s: Session) => void;
  /** Agora, em minutos desde a meia-noite no fuso: a linha vermelha de hoje. */
  nowMinutes: number;
}) {
  const days = weekOf(day);
  const blocks = calendarBlocks(sessions, days, timeZone);
  const { first, last } = hourRange(blocks);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const columns = "grid grid-cols-[3.5rem_repeat(7,minmax(7rem,1fr))]";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="compact" onClick={() => onDay(today)}>
          Hoje
        </Button>
        <Button
          variant="text"
          size="iconCompact"
          icon={ChevronLeftIcon}
          aria-label="Semana anterior"
          onClick={() => onDay(addDays(day, -7))}
        />
        <Button
          variant="text"
          size="iconCompact"
          icon={ChevronRightIcon}
          aria-label="Próxima semana"
          onClick={() => onDay(addDays(day, 7))}
        />
        <h2 className="ml-1 text-lg font-semibold">{weekTitle(days)}</h2>
      </div>
      <Card className="gap-0 overflow-x-auto py-0">
        <div className="min-w-[52rem]">
          <div className={cn(columns, "border-b border-border")}>
            <span />
            {days.map((d) => {
              const { weekday, date } = dayLabel(d);
              return (
                <Button
                  key={d}
                  variant="text"
                  aria-pressed={d === day}
                  aria-label={`Escolher ${weekday} ${date}`}
                  onClick={() => onDay(d)}
                  className={cn(
                    "h-auto flex-col gap-0 border-l border-border py-2 text-neutral-600",
                    d === day && "bg-neutral-100",
                    d === today && "text-primary",
                  )}
                >
                  <span className="text-xs font-medium uppercase">{weekday}</span>
                  <span className="ds-num text-xl font-semibold">{date}</span>
                </Button>
              );
            })}
          </div>
          <div className={cn(columns, "relative")} style={{ height: hours.length * HOUR }}>
            <div className="relative">
              {hours.map((h, i) => (
                <span
                  key={h}
                  className="ds-num absolute right-2 -translate-y-1/2 text-xs text-muted-foreground"
                  style={{ top: i * HOUR }}
                >
                  {i === 0 ? "" : `${String(h).padStart(2, "0")}:00`}
                </span>
              ))}
            </div>
            {days.map((d) => (
              <div
                key={d}
                className="relative border-l border-border"
                style={{
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR - 1}px, var(--color-border) ${HOUR - 1}px, var(--color-border) ${HOUR}px)`,
                }}
              >
                {d === today && nowMinutes >= first * 60 && nowMinutes <= last * 60 ? (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-danger-solid"
                    style={{ top: ((nowMinutes - first * 60) / 60) * HOUR }}
                  />
                ) : null}
                {(blocks.get(d) ?? []).map((b) => {
                  const s = byId.get(b.id);
                  if (!s) return null;
                  const top = ((b.start - first * 60) / 60) * HOUR;
                  const height = Math.max(((b.end - b.start) / 60) * HOUR - 2, 22);
                  const name = queueName(s.queueId);
                  const when = bandsText(s, timeZone).join(" e ");
                  const slots = s.slots === null ? `${s.taken} inscritos` : `${s.taken} de ${s.slots} vagas`;
                  return (
                    <AgendaEvent
                      key={`${b.id}-${b.start}`}
                      tone={queueTone(s.queueId)}
                      muted={s.state === "closed" || s.state === "cancelled"}
                      struck={s.state === "cancelled"}
                      title={name}
                      lines={[`${clock(b.start)}–${clock(b.end)}`, slots].slice(
                        0,
                        Math.max(0, Math.floor((height - 20) / 16)),
                      )}
                      aria-label={`${name}, ${when}, ${slots}, ${STATE[s.state]}${s.professional ? `, ${s.professional}` : ""}`}
                      disabled={s.state === "closed" || s.state === "cancelled"}
                      onClick={() => onPick(s)}
                      style={{
                        top,
                        height,
                        left: `calc(${(b.lane / b.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / b.lanes}% - 4px)`,
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
