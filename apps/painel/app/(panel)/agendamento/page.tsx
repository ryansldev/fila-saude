"use client";

import type { CallListItem, QueueWaitlist, SessionAllocation } from "@fila-saude/schemas/queue";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@fila-saude/ui/components/alert";
import { Button } from "@fila-saude/ui/components/button";
import { Card, CardHeader, CardTitle } from "@fila-saude/ui/components/card";
import { ItemButton } from "@fila-saude/ui/components/item";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { notify } from "@fila-saude/ui/components/sonner";
import { Segmented } from "@fila-saude/ui/components/toggle-group";
import { PhoneIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { Notice, Selection, SidePanel } from "@/components/form";
import { CallList } from "@/components/scheduling/call-list";
import type { Answer } from "@/components/scheduling/kinds";
import { SessionSlots } from "@/components/scheduling/session-slots";
import { SlotBars } from "@/components/scheduling/slot-bars";
import { Suggestion } from "@/components/scheduling/suggestion";
import { ApiError } from "@/lib/api";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage } from "@/lib/forms/errors";
import { announceCallListChange, pendingChecksSummary, refusalNotice, whenInTimeZone } from "@/lib/scheduling";
import { useQuery } from "@/lib/use-query";

const MAX_IN_SEGMENTED = 4;

/**
 * Agendamento (T5.3, T5.4), caminho A do design system: as sessões privadas à esquerda, a sessão
 * escolhida à direita (vagas, alocados e a sugestão) e, no topo, quem falta ligar. Inspiração: o
 * gestor de pedidos do iFood — bater o olho e saber o que fazer agora.
 */
export default function Scheduling() {
  const api = useApi();
  const confirm = useConfirm();
  const { current, unit } = useCurrentUnit(["allocate_confirm_refuse_for_patient"]);
  const timeZone = unit?.timeZone ?? "America/Sao_Paulo";
  const list = useQuery<QueueWaitlist[]>(current ? `/v1/panel/units/${current}/waitlist` : null, 30_000);
  const callList = useQuery<CallListItem[]>(current ? `/v1/panel/units/${current}/call-list` : null, 30_000);
  const [queueId, setQueueId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionIdRef = useRef(sessionId);
  sessionIdRef.current = sessionId;
  const allocation = useQuery<SessionAllocation>(
    sessionId ? `/v1/panel/sessions/${sessionId}/allocation` : null,
    10_000,
  );
  // AD-087: o erro de alocar ou de registrar a resposta fica na linha da pessoa.
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [seeCallList, setSeeCallList] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const queues = useMemo(() => (list.detail ?? []).filter((s) => s.queue.mode !== "regulated"), [list.detail]);
  const queue = queues.find((s) => s.queue.id === queueId) ?? null;

  // Primeiro o serviço com mais alertas; depois a primeira sessão. Trocar de unidade recomeça.
  useEffect(() => {
    if (!list.detail || queues.some((s) => s.queue.id === queueId)) return;
    setQueueId([...queues].sort((a, b) => b.alerts - a.alerts)[0]?.queue.id ?? null);
  }, [list.detail, queues, queueId]);
  useEffect(() => {
    if (!queue) return setSessionId(null);
    if (queue.sessions.some((s) => s.id === sessionId)) return;
    setSessionId(queue.sessions[0]?.id ?? null);
  }, [queue, sessionId]);

  // O erro é da última ação nesta unidade e nesta sessão: trocar uma delas o apaga.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `current`, `queueId` e `sessionId` são os gatilhos.
  useEffect(() => setRowError(null), [current, queueId, sessionId]);
  const errorFor = (entryId: string) => (rowError?.id === entryId ? rowError.text : null);

  function updateEverything() {
    allocation.reload();
    callList.reload();
    list.reload();
    announceCallListChange();
  }

  async function allocate(entryId: string, name: string) {
    setSending(true);
    const asked = sessionId;
    try {
      const r = await api.post<SessionAllocation>(`/v1/panel/sessions/${asked}/allocate`, { entryId });
      // Trocou de sessão durante o pedido: a vista é da anterior e não vai para a tela (a nova recarrega).
      if (sessionIdRef.current === asked) allocation.setDetail(r);
      setRowError(null);
      const withoutApp = allocation.detail?.suggestion.find((x) => x.entryId === entryId)?.withoutApp;
      notify.ok(
        withoutApp
          ? `Vaga marcada para ${name}. Ligue para avisar: não usa o app.`
          : `Vaga marcada para ${name}. O app pede a confirmação; se não responder, ligue.`,
      );
      callList.reload();
      list.reload();
      announceCallListChange();
    } catch (e) {
      // I7: outro agendador mexeu antes; a resposta traz a vista atualizada.
      const fresh = e instanceof ApiError ? (e.data?.allocation as SessionAllocation | undefined) : undefined;
      if (fresh && sessionIdRef.current === asked) allocation.setDetail(fresh);
      else allocation.reload();
      list.reload();
      setRowError({ id: entryId, text: errorMessage(e) });
    } finally {
      setSending(false);
    }
  }

  async function answer(entryId: string, name: string, answer: Answer) {
    if (
      answer === "refused" &&
      !(await confirm({
        title: `${name} recusou?`,
        description:
          "A vaga fica livre. A pessoa volta para a lista com a data de entrada de antes. Quem foi remanejado e já recusou uma vez tem o pedido encerrado.",
        action: "Registrar recusa",
        danger: true,
      }))
    )
      return;
    setSending(true);
    try {
      const r = await api.post<{ state: string }>(`/v1/panel/entries/${entryId}/answer`, { answer });
      const texts: Record<Answer, string> = {
        confirmed: `${name} confirmou.`,
        refused: refusalNotice(r.state),
        no_contact: "Tentativa anotada. Tente de novo mais tarde.",
      };
      setRowError(null);
      notify.ok(texts[answer]);
      updateEverything();
    } catch (e) {
      // A pessoa pode ter respondido pelo app enquanto isso: a tela volta ao estado de agora.
      updateEverything();
      setRowError({ id: entryId, text: errorMessage(e) });
    } finally {
      setSending(false);
    }
  }

  const pendingChecks = pendingChecksSummary(callList.detail ?? [], now);
  const d = allocation.detail;
  const queueOptions = queues.map((s) => ({
    id: s.queue.id,
    label: `${s.queue.name} · ${s.waiting}${s.alerts > 0 ? ` · ${s.alerts} alerta${s.alerts > 1 ? "s" : ""}` : ""}`,
  }));

  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Agendamento"
        description={[unit?.name, queue?.queue.name].filter(Boolean).join(" · ") || "Lista de espera"}
        actions={
          queues.length > MAX_IN_SEGMENTED ? (
            <Selection
              className="w-72"
              value={queueId ?? ""}
              onChange={(id) => id && setQueueId(id)}
              options={queueOptions.map((o) => ({ value: o.id, label: o.label }))}
            />
          ) : queues.length > 1 ? (
            <Segmented label="Serviço" options={queueOptions} current={queueId ?? ""} change={setQueueId} />
          ) : null
        }
      />
      <Notice text={list.error ?? allocation.error ?? callList.error ?? null} />

      {pendingChecks ? (
        <Alert variant="warning">
          <PhoneIcon aria-hidden />
          <AlertTitle>{pendingChecks.howMany}</AlertTitle>
          <AlertDescription>{pendingChecks.oldest}</AlertDescription>
          <AlertAction>
            <Button size="compact" variant="secondary" onClick={() => setSeeCallList(true)}>
              Ver lista de ligação
            </Button>
          </AlertAction>
        </Alert>
      ) : null}

      {list.detail && queues.length === 0 ? (
        <p className="text-neutral-600">Nenhum serviço com lista de espera nesta unidade.</p>
      ) : null}

      {queue ? (
        <div className="grid items-start gap-4 lg:grid-cols-[280px_1fr]">
          <Card size="sm" className="gap-2">
            <CardHeader>
              <CardTitle>
                <h2>Sessões privadas</h2>
              </CardTitle>
            </CardHeader>
            {queue.sessions.length === 0 ? (
              <p className="px-3 text-sm text-neutral-600">
                Nenhuma sessão privada planejada. Crie uma em Sessões para alocar a lista.
              </p>
            ) : (
              <div className="flex flex-col gap-1 px-2 pb-2">
                {queue.sessions.map((s) => {
                  const free = s.slots === null ? null : Math.max(0, s.slots - s.taken);
                  return (
                    <ItemButton
                      key={s.id}
                      aria-current={s.id === sessionId || undefined}
                      onClick={() => setSessionId(s.id)}
                      className="flex-col items-stretch gap-1"
                    >
                      <span className="font-semibold text-foreground">{whenInTimeZone(s.start, timeZone)}</span>
                      {s.professional ? <span className="text-sm text-muted-foreground">{s.professional}</span> : null}
                      <span className="mt-1 flex items-center justify-between gap-2">
                        <SlotBars slots={s.slots} taken={s.taken} confirmed={s.confirmed} pending={s.pending} />
                        <span className="text-xs text-muted-foreground">
                          {free === null ? "" : free === 1 ? "1 livre" : `${free} livres`}
                        </span>
                      </span>
                    </ItemButton>
                  );
                })}
              </div>
            )}
          </Card>
          <div className="flex flex-col gap-4">
            {d ? (
              <>
                <SessionSlots d={d} timeZone={timeZone} sending={sending} answer={answer} errorFor={errorFor} />
                <Suggestion d={d} sending={sending} allocate={allocate} errorFor={errorFor} />
              </>
            ) : queue.sessions.length > 0 ? (
              <p className="text-neutral-600">Carregando a sessão…</p>
            ) : null}
          </div>
        </div>
      ) : null}

      <SidePanel
        open={seeCallList}
        onClose={() => setSeeCallList(false)}
        title="Lista de ligação"
        description="Quem foi alocado e ainda não respondeu, pela sessão mais próxima. Ligue e registre a resposta."
      >
        <CallList
          items={callList.detail ?? []}
          timeZone={timeZone}
          sending={sending}
          answer={answer}
          errorFor={errorFor}
        />
      </SidePanel>
    </div>
  );
}
