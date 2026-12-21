"use client";

import { attendanceInputSchema, type TodayItem, type TodayList } from "@fila-saude/schemas/queue";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { Filters } from "@fila-saude/ui/components/filters";
import { SearchField } from "@fila-saude/ui/components/input-group";
import { StethoscopeIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useAsk, useConfirm } from "@/components/dialogs";
import { Notice } from "@/components/form";
import { SessionState } from "@/components/page";
import { QueueHead, QueueRow } from "@/components/queue/queue-row";
import { DayNumbers, RoomsNow, SessionsOfDay, Shortcuts, Waitlist } from "@/components/queue/today-side";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage, validateClient } from "@/lib/forms/errors";
import { canAccess, profilesInUnit } from "@/lib/navigation";
import { emptyQueue, groupQueue, queueActions, searchQueue, sessionPill, validFilter } from "@/lib/queue";
import { useMe } from "@/lib/session";
import { useQuery } from "@/lib/use-query";

const FILTER_KEY = "fila-painel:filtro-da-fila";

function readFilter(): string | null {
  try {
    return localStorage.getItem(FILTER_KEY);
  } catch {
    return null;
  }
}

/**
 * Atendimentos do dia (caminho C do design system): a unidade inteira numa fila só, para a recepção no
 * balcão — busca por nome, senha ou CPF, pílulas por serviço e, em cada linha, há quanto tempo a
 * pessoa espera. Abrir e encerrar sessão só aparece com um serviço escolhido.
 */
export default function TodayListPage() {
  const api = useApi();
  const confirm = useConfirm();
  const ask = useAsk();
  const me = useMe();
  const { current, unit } = useCurrentUnit([
    "open_cancel_close_session",
    "verify_and_mark_attendance",
    "operate_calls",
  ]);
  const timeZone = unit?.timeZone ?? "America/Sao_Paulo";
  const queue = useQuery<TodayList>(current ? `/v1/panel/units/${current}/today-list` : null, 3_000, {
    live: true,
  });
  const [filter, setFilter] = useState<string>("todas");
  const [term, setTerm] = useState("");
  const [showDone, setShowDone] = useState(false);
  // AD-087: o erro fica onde a pessoa agiu: na linha da pessoa (`id` do item) ou na faixa da sessão (`session`).
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const errorFor = (id: string) => (rowError?.id === id ? rowError.text : null);
  // O erro é da unidade em que aconteceu: trocar de unidade o apaga.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `current` é o gatilho.
  useEffect(() => setRowError(null), [current]);

  const sessions = queue.detail?.sessions ?? [];
  // O filtro guardado só vale se a sessão ainda está entre as de hoje.
  useEffect(() => {
    if (!queue.detail) return;
    const today = queue.detail.sessions;
    setFilter((f) => (f !== "todas" && today.some((s) => s.id === f) ? f : validFilter(readFilter(), today)));
  }, [queue.detail]);

  function chooseFilter(id: string) {
    setFilter(id);
    try {
      localStorage.setItem(FILTER_KEY, id);
    } catch {
      // vale só nesta página
    }
  }

  const profiles = me.state === "authenticated" ? me.me.profiles : [];
  const session = sessions.find((s) => s.id === filter) ?? null;
  const can = (state: Parameters<typeof queueActions>[2]) =>
    current ? queueActions(profiles, current, state) : { open: false, close: false, attendance: false };
  const canAttendance = can("open").attendance;
  const now = queue.detail ? Date.parse(queue.detail.now) : Date.now();

  async function act(where: string, path: string, body: unknown, question?: Parameters<typeof confirm>[0]) {
    if (question && !(await confirm(question))) return;
    try {
      await api.post(path, body);
      setRowError(null);
      queue.reload();
    } catch (e) {
      setRowError({ id: where, text: errorMessage(e) });
    }
  }

  async function attendance(i: TodayItem, body: { result: "matches" | "does_not_match"; reason?: string }) {
    const request = { entryId: i.entryId, ...body };
    const invalid = validateClient(attendanceInputSchema, request);
    if (invalid)
      return setRowError({
        id: i.id,
        text: invalid.general ?? Object.values(invalid.fields)[0] ?? "Confira os dados.",
      });
    await act(i.id, `/v1/panel/sessions/${i.sessionId}/attendance`, request);
  }

  async function notMatches(i: TodayItem) {
    // AD-039: recusar tira da fila de hoje, sem falta; sempre com motivo.
    const reason = await ask({
      title: "Documentos não conferem",
      description: "A pessoa sai da fila de hoje, sem falta.",
      label: "Motivo",
      action: "Não confere",
    });
    if (reason) await attendance(i, { result: "does_not_match", reason });
  }

  const fromFilter = (queue.detail?.items ?? []).filter((i) => filter === "todas" || i.sessionId === filter);
  const found = searchQueue(fromFilter, term);
  const g = groupQueue(found);
  const totalInQueue = sessions.reduce((n, s) => n + s.counts.inQueue, 0);
  const options = [
    { id: "todas", label: "Todas", detail: String(totalInQueue) },
    ...sessions.map((s) => ({ id: s.id, icon: StethoscopeIcon, ...sessionPill(s, timeZone) })),
  ];

  const here = profilesInUnit(profiles, current);
  const sessionBar =
    session && (can(session.state).open || can(session.state).close) ? (
      <div className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-3">
        <SessionState state={session.state} />
        <span className="text-sm text-neutral-700">
          <strong>{session.taken}</strong>
          {session.slots === null ? " inscritos" : ` de ${session.slots} vagas ocupadas`}
        </span>
        {session.reserve > 0 ? (
          <span className="text-sm text-muted-foreground">{session.reserve} na reserva</span>
        ) : null}
        <div className="flex-1" />
        {can(session.state).open ? (
          <Button
            size="compact"
            onClick={() =>
              act(
                "session",
                `/v1/panel/sessions/${session.id}/open`,
                {},
                { title: "Abrir a sessão agora?", action: "Abrir" },
              )
            }
          >
            Abrir sessão
          </Button>
        ) : null}
        {can(session.state).close ? (
          <Button
            size="compact"
            variant="outlineDanger"
            onClick={() =>
              act(
                "session",
                `/v1/panel/sessions/${session.id}/close`,
                {},
                {
                  title: "Encerrar a sessão?",
                  description: "Quem ainda está na fila vai ser remanejado ou levar falta.",
                  action: "Encerrar",
                  danger: true,
                },
              )
            }
          >
            Encerrar sessão
          </Button>
        ) : null}
        {errorFor("session") ? (
          <div className="basis-full">
            <Notice text={errorFor("session")} />
          </div>
        ) : null}
      </div>
    ) : null;

  const markPresence = (i: TodayItem) =>
    canAttendance ? (
      <Button size="compact" variant="secondary" onClick={() => attendance(i, { result: "matches" })}>
        Marcar presença
      </Button>
    ) : null;
  const checkDocuments = (i: TodayItem) =>
    canAttendance ? (
      <>
        <Button size="compact" variant="dangerText" onClick={() => notMatches(i)}>
          Não confere
        </Button>
        <Button size="compact" variant="success" onClick={() => attendance(i, { result: "matches" })}>
          Confere, marcar presença
        </Button>
      </>
    ) : null;
  // Uma lista só, na ordem de quem precisa de atenção: chamados, conferir documentos, na unidade, a caminho.
  const rows: { i: TodayItem; document: boolean; actions?: ReactNode }[] = [
    ...g.called.map((i) => ({ i, document: false })),
    ...g.reception.map((i) => ({ i, document: canAttendance, actions: checkDocuments(i) })),
    ...g.inUnit.map((i) => ({ i, document: false })),
    ...g.onTheWay.map((i) => ({ i, document: canAttendance, actions: markPresence(i) })),
    ...(showDone ? g.closed.map((i) => ({ i, document: false })) : []),
  ];
  const side = current ? (
    <>
      <SessionsOfDay sessions={sessions} timeZone={timeZone} />
      {canAccess("/agendamento", here) ? <Waitlist unitId={current} /> : null}
      <Shortcuts profiles={here} />
    </>
  ) : null;

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Atendimentos do dia</h1>
          {unit ? <p className="text-neutral-600">{unit.name}</p> : null}
        </div>
        {sessions.length > 0 ? <DayNumbers sessions={sessions} /> : null}
      </div>
      <Notice text={queue.error} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card role="region" aria-label="Fila de hoje" className="gap-0 py-0 lg:col-span-2 lg:h-[38rem]">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
            <h2 className="text-base font-semibold">Fila de hoje</h2>
            <SearchField
              label="Buscar na fila"
              placeholder="Buscar nome, senha ou CPF"
              value={term}
              onChange={setTerm}
              className="w-full sm:w-64"
            />
          </div>
          {sessions.length > 0 ? (
            <div className="shrink-0 px-5 pb-3">
              <Filters label="Serviço" options={options} current={filter} change={chooseFilter} />
            </div>
          ) : null}
          {sessionBar}
          {queue.detail && sessions.length === 0 ? (
            <p className="border-t border-border px-5 py-8 text-center text-neutral-600">
              Nenhuma sessão hoje nesta unidade.
            </p>
          ) : null}
          {sessions.length > 0 && fromFilter.length === 0 ? (
            <p className="border-t border-border px-5 py-8 text-center text-neutral-600">
              {emptyQueue(session ? [session] : sessions, timeZone, !session && can("planned").open)}
            </p>
          ) : null}
          {fromFilter.length > 0 && found.length === 0 ? (
            <p className="border-t border-border px-5 py-8 text-center text-neutral-600">
              Ninguém com &quot;{term.trim()}&quot; na fila de hoje.
            </p>
          ) : null}
          {found.length > 0 ? (
            <div className="min-h-0 flex-1 overflow-auto border-t border-border">
              <table className="w-full min-w-[560px] border-collapse">
                <QueueHead />
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <QueueRow
                      key={r.i.id}
                      i={r.i}
                      now={now}
                      document={r.document}
                      error={errorFor(r.i.id)}
                      actions={r.actions}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {g.closed.length > 0 ? (
            <div className="flex shrink-0 items-center justify-between border-t border-border px-5 py-2 text-sm text-muted-foreground">
              <span>
                <span className="ds-num">{g.closed.length}</span> atendidos ou encerrados
              </span>
              <Button variant="text" size="compact" onClick={() => setShowDone(!showDone)}>
                {showDone ? "Esconder" : "Mostrar"}
              </Button>
            </div>
          ) : null}
        </Card>
        {current && canAccess("/estacao", here) ? (
          <RoomsNow unitId={current} timeZone={timeZone} className="lg:h-[38rem]" />
        ) : (
          <div className="flex flex-col gap-5">{side}</div>
        )}
        {current && canAccess("/estacao", here) ? (
          <div className="grid items-start gap-5 md:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] lg:col-span-3">
            {side}
          </div>
        ) : null}
      </div>
    </div>
  );
}
