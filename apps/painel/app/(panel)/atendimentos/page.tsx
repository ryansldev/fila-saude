"use client";

import { attendanceInputSchema, type TodayItem, type TodayList } from "@fila-saude/schemas/queue";
import { StatusDot } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { Filters } from "@fila-saude/ui/components/filters";
import { SearchField } from "@fila-saude/ui/components/input-group";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@fila-saude/ui/components/item";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { notify } from "@fila-saude/ui/components/sonner";
import { Stat, StatGroup } from "@fila-saude/ui/components/stat";
import { Segmented } from "@fila-saude/ui/components/toggle-group";
import { CircleStopIcon, DoorOpenIcon, IdCardIcon, ListIcon, PlayIcon, UserPlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { Notice } from "@/components/form";
import { DeskPanel } from "@/components/queue/desk-panel";
import { type AttendanceAnswer, PersonPanel } from "@/components/queue/person-panel";
import { PreRegistrationPanel } from "@/components/queue/pre-registration";
import { QueueTable } from "@/components/queue/queue-table";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage, validateClient } from "@/lib/forms/errors";
import {
  emptyQueue,
  entryByCode,
  type Place,
  queueActions,
  queueByPlace,
  roomText,
  searchQueue,
  sessionPill,
  validFilter,
  waitNumbers,
} from "@/lib/queue";
import { useMe } from "@/lib/session";
import { useQuery } from "@/lib/use-query";

const NOBODY: Record<Exclude<Place, "all">, string> = {
  check: "Ninguém para conferir.",
  unit: "Ninguém na unidade agora.",
  home: "Ninguém em casa esperando a vez.",
  gone: "Ninguém saiu ainda.",
};

const FILTER_KEY = "fila-painel:filtro-da-fila";

function readFilter(): string | null {
  try {
    return localStorage.getItem(FILTER_KEY);
  } catch {
    return null;
  }
}

/**
 * Atendimentos do dia: a unidade inteira numa fila só, para a recepção no balcão. As pílulas escolhem o serviço (e só
 * com um escolhido dá para abrir e encerrar a sessão); a lista filtra por lugar; a busca olha o dia todo, sem os
 * filtros, para ninguém "sumir"; cada linha abre a gaveta da pessoa, onde a presença é marcada.
 */
export default function TodayListPage() {
  const api = useApi();
  const confirm = useConfirm();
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
  const [place, setPlace] = useState<Place>("all");
  const [term, setTerm] = useState("");
  // `key` nova a cada abertura: a gaveta começa do zero. Ela segue montada ao fechar, até a animação acabar.
  const [opened, setOpened] = useState<{ person: TodayItem; key: number } | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  /** O ID a conferir: vazio, a recepção digita; `null`, fechado. */
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [desk, setDesk] = useState({ open: false, key: 0 });
  const [moved, setMoved] = useState<string | null>(null);
  // AD-087: o erro fica onde a pessoa agiu: na gaveta da pessoa (`id` do item) ou no topo (`session`).
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const errorFor = (id: string) => (rowError?.id === id ? rowError.text : null);
  // O erro e a gaveta são da unidade em que se abriram: trocar de unidade os apaga.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `current` é o gatilho.
  useEffect(() => {
    setRowError(null);
    setPanelOpen(false);
    setCheckingId(null);
    setDesk({ open: false, key: 0 });
  }, [current]);
  useEffect(() => {
    if (!moved) return;
    const t = setTimeout(() => setMoved(null), 1800);
    return () => clearTimeout(t);
  }, [moved]);

  const sessions = queue.detail?.sessions ?? [];
  // O filtro guardado só vale se a sessão ainda está entre as de hoje.
  useEffect(() => {
    if (!queue.detail) return;
    const today = queue.detail.sessions;
    setFilter((f) => (f !== "todas" && today.some((s) => s.id === f) ? f : validFilter(readFilter(), today)));
  }, [queue.detail]);

  function chooseFilter(id: string) {
    setFilter(id);
    setPlace("all");
    setTerm("");
    try {
      localStorage.setItem(FILTER_KEY, id);
    } catch {
      // vale só nesta página
    }
  }

  const access = me.state === "authenticated" ? me.me.permissions : [];
  const session = sessions.find((s) => s.id === filter) ?? null;
  const can = (state: Parameters<typeof queueActions>[2]) =>
    current ? queueActions(access, current, state) : { open: false, close: false, attendance: false };
  const canAttendance = can("open").attendance;
  const now = queue.detail ? Date.parse(queue.detail.now) : Date.now();

  async function act(where: string, path: string, body: unknown): Promise<boolean> {
    try {
      await api.post(path, body);
      setRowError(null);
      queue.reload();
      return true;
    } catch (e) {
      setRowError({ id: where, text: errorMessage(e) });
      return false;
    }
  }

  async function changeSession(id: string, event: "open" | "close") {
    const question =
      event === "open"
        ? { title: "Abrir a sessão agora?", action: "Abrir", icon: PlayIcon }
        : {
            title: "Encerrar a sessão?",
            description: "Quem ainda está na fila vai ser remanejado ou levar falta.",
            action: "Encerrar",
            icon: CircleStopIcon,
            danger: true,
          };
    if (!(await confirm(question))) return;
    if (await act("session", `/v1/panel/sessions/${id}/${event}`, {}))
      notify.ok(event === "open" ? "Sessão aberta." : "Sessão encerrada.");
  }

  async function answer(i: TodayItem, a: AttendanceAnswer) {
    const request = { entryId: i.entryId, ...a };
    const invalid = validateClient(attendanceInputSchema, request);
    if (invalid)
      return setRowError({
        id: i.id,
        text: invalid.general ?? Object.values(invalid.fields)[0] ?? "Confira os dados.",
      });
    if (!(await act(i.id, `/v1/panel/sessions/${i.sessionId}/attendance`, request))) return;
    setPanelOpen(false);
    setMoved(i.id);
    notify.ok(a.result === "matches" ? `Presença de ${i.name} marcada.` : `${i.name} saiu da fila de hoje, sem falta.`);
  }

  function openPerson(person: TodayItem) {
    setRowError(null);
    setOpened((o) => ({ person, key: (o?.key ?? 0) + 1 }));
    setPanelOpen(true);
  }

  const items = queue.detail?.items ?? [];
  const mine = items.filter((i) => filter === "todas" || i.sessionId === filter);
  const rooms = (queue.detail?.rooms ?? []).filter((r) => filter === "todas" || r.sessionId === filter);
  const numbers = waitNumbers(mine, now);
  const byPlace = queueByPlace(mine);
  const searching = term.trim() !== "";
  const found = queueByPlace(searchQueue(items, term));
  const shown = searching ? [...found.all, ...found.gone] : byPlace[place];
  const pending = !searching && place === "all" ? byPlace.check : [];
  const person = opened && (items.find((i) => i.id === opened.person.id) ?? opened.person);
  const places: { id: Place; label: string }[] = [
    { id: "all", label: `Todos ${byPlace.all.length}` },
    { id: "check", label: `Para conferir ${byPlace.check.length}` },
    { id: "unit", label: `Na unidade ${byPlace.unit.length}` },
    { id: "home", label: `Em casa ${byPlace.home.length}` },
    { id: "gone", label: `Já saíram ${byPlace.gone.length}` },
  ];
  const options = [
    { id: "todas", label: "Todas", detail: String(sessions.reduce((n, s) => n + s.counts.inQueue, 0)) },
    ...sessions.map((s) => ({ id: s.id, ...sessionPill(s, timeZone) })),
  ];
  const nobody = searching
    ? `Ninguém com "${term.trim()}" na fila de hoje.`
    : place !== "all"
      ? NOBODY[place]
      : mine.length > 0
        ? "Todos já saíram da fila."
        : emptyQueue(session ? [session] : sessions, timeZone, !session && can("planned").open);
  const allowed = session ? can(session.state) : null;

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Atendimentos do dia"
        description={unit?.name}
        actions={
          <>
            {canAttendance ? (
              <>
                <Button variant="secondary" icon={IdCardIcon} onClick={() => setCheckingId("")}>
                  Conferir pré-cadastro
                </Button>
                <Button
                  variant="secondary"
                  icon={UserPlusIcon}
                  onClick={() => setDesk((d) => ({ open: true, key: d.key + 1 }))}
                >
                  Incluir na recepção
                </Button>
              </>
            ) : null}
            {session && allowed?.open ? (
              <Button icon={PlayIcon} onClick={() => void changeSession(session.id, "open")}>
                Abrir sessão
              </Button>
            ) : session && allowed?.close ? (
              <Button
                variant="outlineDanger"
                icon={CircleStopIcon}
                onClick={() => void changeSession(session.id, "close")}
              >
                Encerrar sessão
              </Button>
            ) : null}
          </>
        }
      />
      <Notice text={queue.error} />
      <Notice text={errorFor("session")} />

      {queue.detail && sessions.length === 0 ? (
        <p className="text-neutral-600">Nenhuma sessão hoje nesta unidade.</p>
      ) : null}

      {sessions.length > 0 ? (
        <>
          <Filters label="Serviço" options={options} current={filter} change={chooseFilter} />
          <StatGroup
            aria-label="Números de agora"
            className={
              session ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3 lg:grid-cols-3 xl:grid-cols-3 max-sm:[&>*]:px-3"
            }
          >
            <Stat label="Esperando" value={numbers.waiting} />
            <Stat label="Espera média" value={numbers.average} unit="min" />
            <Stat label="Maior espera" value={numbers.longest} unit="min" />
            {session ? (
              <Stat
                label={session.slots === null ? "Inscritos" : "Vagas ocupadas"}
                value={session.taken}
                unit={[
                  session.slots === null ? "" : `de ${session.slots}`,
                  session.reserve > 0 ? `+ ${session.reserve} na reserva` : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              />
            ) : null}
          </StatGroup>
          <div className="grid items-start gap-6 min-[1400px]:grid-cols-[minmax(0,1fr)_17rem]">
            <Card role="region" aria-label="Fila de agora" className="gap-0 py-0">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 max-sm:px-4">
                {/* No celular, o filtro rola para o lado em vez de quebrar. */}
                <div className="max-w-full overflow-x-auto [&>*]:w-max [&>*]:max-w-none [&>*]:flex-nowrap">
                  <Segmented
                    label="Onde a pessoa está"
                    options={places}
                    current={searching ? ("" as Place) : place}
                    change={(p) => {
                      setPlace(p);
                      setTerm("");
                    }}
                  />
                </div>
                {/* Enter abre a pessoa quando só sobrou uma. */}
                <form
                  className="max-sm:w-full"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const [only, other] = shown;
                    if (searching && only && !other) openPerson(only);
                  }}
                >
                  <SearchField
                    className="sm:w-56"
                    label="Buscar no dia todo"
                    placeholder="Nome, senha ou CPF"
                    value={term}
                    onChange={setTerm}
                  />
                </form>
              </div>
              <p
                role="status"
                className={
                  searching && shown.length > 0 ? "px-5 pb-3 text-sm text-muted-foreground max-sm:px-4" : "sr-only"
                }
              >
                {searching
                  ? `${shown.length} ${shown.length === 1 ? "pessoa encontrada" : "pessoas encontradas"} no dia todo`
                  : ""}
              </p>
              <QueueTable
                pending={pending}
                rest={shown.slice(pending.length)}
                longest={waitNumbers(items, now).longest ?? 0}
                now={now}
                moved={moved}
                onOpen={openPerson}
                empty={
                  <>
                    <p>{nobody}</p>
                    {searching || place !== "all" || session ? (
                      <Button
                        variant="secondary"
                        size="compact"
                        icon={ListIcon}
                        className="mt-3"
                        onClick={() => chooseFilter("todas")}
                      >
                        Ver a fila toda
                      </Button>
                    ) : null}
                  </>
                }
              />
            </Card>
            <Card role="region" aria-label="Salas agora" className="gap-0 py-0">
              <h2 className="border-b px-5 py-4 text-base font-semibold">Salas agora</h2>
              {rooms.length === 0 ? <p className="px-5 py-4 text-muted-foreground">Nenhuma sala agora.</p> : null}
              <ul className="p-2 empty:hidden">
                {rooms.map((r) => {
                  const now = roomText(r, timeZone);
                  return (
                    <li key={r.id}>
                      <Item>
                        <ItemMedia variant="tile">
                          <DoorOpenIcon aria-hidden />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle className="text-base">{r.name}</ItemTitle>
                          <ItemDescription className="ds-num flex items-center gap-1.5">
                            <StatusDot tone={now.tone} />
                            {now.text}
                          </ItemDescription>
                        </ItemContent>
                      </Item>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </>
      ) : null}

      {opened && person ? (
        <PersonPanel
          key={opened.key}
          person={person}
          unitId={current ?? ""}
          open={panelOpen}
          now={now}
          canAttendance={canAttendance}
          error={errorFor(person.id)}
          onClose={() => setPanelOpen(false)}
          onAnswer={answer}
          onCheckDocument={(code) => {
            setPanelOpen(false);
            setCheckingId(code);
          }}
        />
      ) : null}
      {desk.key > 0 && current ? (
        <DeskPanel
          key={`desk-${desk.key}`}
          unitId={current}
          unit={unit?.name ?? ""}
          timeZone={timeZone}
          open={desk.open}
          onClose={() => setDesk((d) => ({ ...d, open: false }))}
          onInclude={queue.reload}
        />
      ) : null}
      {checkingId !== null && current ? (
        <PreRegistrationPanel
          unitId={current}
          initialCode={checkingId}
          onClose={() => setCheckingId(null)}
          inQueue={(code) => {
            const person = entryByCode(items, sessions, code);
            if (!person) return false;
            setCheckingId(null);
            openPerson(person);
            return true;
          }}
          onCheck={(text) => {
            setCheckingId(null);
            notify.ok(text);
            queue.reload();
          }}
        />
      ) : null}
    </div>
  );
}
