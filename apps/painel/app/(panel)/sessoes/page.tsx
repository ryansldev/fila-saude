"use client";

import { sessionMode } from "@fila-saude/domain";
import type { Queue as QueueSchema } from "@fila-saude/schemas/queues";
import type { Session } from "@fila-saude/schemas/session";

import { sessionEditSchema, visibilityInputSchema } from "@fila-saude/schemas/session";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fila-saude/ui/components/dropdown-menu";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { notify } from "@fila-saude/ui/components/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { ChevronLeftIcon, ChevronRightIcon, EllipsisVerticalIcon, PlusIcon, SettingsIcon, XIcon } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import {
  Choice,
  ErrorRow,
  FormField,
  Notice,
  NumberField,
  Section,
  SidePanel,
  SwitchField,
  Text,
} from "@/components/form";
import { SessionState } from "@/components/page";
import { Bands } from "@/components/session/bands";
import { SessionWizard } from "@/components/session/session-wizard";
import { useApi } from "@/lib/api-context";
import { useCurrentUnit } from "@/lib/current-unit";
import { errorMessage, type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
import {
  addDays,
  adjustVisibility,
  allowedVisibilities,
  type BandInput,
  bandsForScreen,
  bandsForSending,
  bandsText,
  dayTitle,
  readSlots,
  sameBands,
  sessionsOfDayPath,
  slotsForList,
  timeForScreen,
  todayInTimeZone,
  type Visibility,
  validDay,
} from "@/lib/forms/session";
import { useList } from "@/lib/use-list";

// Os tipos do contrato: estado da sessão e modo do serviço são os enums do schema, não strings soltas.
type Queue = Omit<QueueSchema, "unitId" | "description">;
type Room = { id: string; name: string };

const WITHOUT_ERRORS: SendingErrors = { general: null, fields: {} };

/** Vagas do formulário: "sem limite" ligado vale null; desligado precisa de um inteiro ≥ 1. */
function formSlots(
  withoutLimit: boolean,
  text: string,
): { ok: true; slots: number | null } | { ok: false; error: string } {
  if (withoutLimit) return { ok: true, slots: null };
  if (!text.trim()) return { ok: false, error: 'Informe quantas vagas, ou ligue "Sem limite de vagas".' };
  const read = readSlots(text);
  return read.ok ? read : { ok: false, error: "Use 1 vaga ou mais." };
}

const VISIBILITIES: Record<Visibility, { label: string; description: string }> = {
  public: { label: "Pública", description: "Aparece na agenda do app; qualquer pessoa se inscreve" },
  private: { label: "Privada", description: "Só pela lista de espera da unidade" },
};

function visibilityOptions(allowed: Visibility[]) {
  return (Object.keys(VISIBILITIES) as Visibility[]).map((p) => ({
    value: p,
    ...VISIBILITIES[p],
    disabled: !allowed.includes(p),
  }));
}

const REGULATED_HINT = "Serviço regulado: a vaga vem da central de regulação, então a sessão é sempre privada.";

/** "Sem limite de vagas" e, desligado, o número de vagas. */
function SlotField({
  withoutLimit,
  slots,
  error,
  onChange,
}: {
  withoutLimit: boolean;
  slots: string;
  error?: string | undefined;
  onChange: (m: { withoutLimit: boolean; slots: string }) => void;
}) {
  return (
    <>
      <SwitchField
        label="Sem limite de vagas"
        description="A sessão aceita pacientes até o fim do horário."
        checked={withoutLimit}
        onChange={(checked) => onChange({ withoutLimit: checked, slots })}
      />
      {withoutLimit ? (
        error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : null
      ) : (
        <FormField label="Quantidade" error={error} className="w-auto">
          <NumberField suffix="vagas" value={slots} onChange={(text) => onChange({ withoutLimit, slots: text })} />
        </FormField>
      )}
    </>
  );
}

type EditValues = {
  /** HF3: o horário em faixas; só muda com a sessão planejada. */
  bands: BandInput[];
  withoutLimit: boolean;
  slots: string;
  visibility: Visibility;
  waivesPreRegistration: boolean;
  professional: string;
};

function fromSession(s: Session, timeZone: string): EditValues {
  return {
    bands: bandsForScreen(s, timeZone),
    withoutLimit: s.slots === null,
    slots: s.slots === null ? "" : String(s.slots),
    visibility: s.visibility,
    waivesPreRegistration: s.waivesPreRegistration,
    professional: s.professional ?? "",
  };
}

function PanelEditSession({
  session,
  onClose,
  title,
  queues,
  cancel,
  onSave,
  timeZone,
}: {
  session: Session | null;
  timeZone: string;
  onClose: () => void;
  title: string;
  queues: Queue[];
  /** `null`: cancelada (ou a pessoa desistiu, `false`); o texto: o erro, que o painel mostra. */
  cancel: (s: Session) => Promise<string | false | null>;
  onSave: () => void;
}) {
  const api = useApi();
  const [v, setV] = useState<EditValues | null>(null);
  const [errors, setErrors] = useState(WITHOUT_ERRORS);
  const [sending, setSending] = useState(false);
  // Versão já gravada nesta abertura (a edição passou e a visibilidade falhou).
  const [savedVersion, setSavedVersion] = useState<number | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: só ao abrir outra sessão.
  useEffect(() => {
    if (session) {
      setV(fromSession(session, timeZone));
      setErrors(WITHOUT_ERRORS);
      setSavedVersion(null);
    }
  }, [session?.id]);

  const allowed = allowedVisibilities(sessionMode(queues.find((x) => x.id === session?.queueId)?.channels ?? []));
  // A visibilidade só muda enquanto a sessão não terminou (mesma regra de antes).
  const changesVisibility = session?.state === "planned" || session?.state === "open";

  async function onSend() {
    if (!session || !v) return;
    const slots = formSlots(v.withoutLimit, v.slots);
    if (!slots.ok) return setErrors({ general: null, fields: { slots: slots.error } });
    const professional = v.professional.trim() || null;
    // Só vai o que mudou; `versao` é a trava otimista.
    const edit: {
      bands?: { start: string; end: string }[];
      slots?: number | null;
      professional?: string | null;
      channelSlots?: Record<string, number>;
    } = {};
    // O horário só é conferido e enviado se mudou (uma sessão gravada pela API pode não caber no formulário).
    if (session.state === "planned" && !sameBands(v.bands, session, timeZone)) {
      const time = bandsForSending(timeForScreen(session.start, timeZone).data, v.bands, timeZone);
      if (!time.ok) return setErrors({ general: null, fields: { bands: time.error } });
      edit.bands = time.bands;
    }
    if (slots.slots !== session.slots) {
      edit.slots = slots.slots;
      // A divisão por caminho de chegada era do total antigo: com o total novo, ela sai (fica só o total).
      if (Object.keys(session.channelSlots).length > 0) edit.channelSlots = {};
    }
    if (professional !== session.professional) edit.professional = professional;
    const waives = v.visibility === "public" && v.waivesPreRegistration;
    const changedVisibility =
      changesVisibility && (v.visibility !== session.visibility || waives !== session.waivesPreRegistration);

    const hasEdit = Object.keys(edit).length > 0;
    if (hasEdit) {
      const invalid = validateClient(sessionEditSchema, { ...edit, version: session.version });
      if (invalid) return setErrors(invalid);
    }
    if (changedVisibility) {
      const invalid = validateClient(visibilityInputSchema, {
        visibility: v.visibility,
        waivesPreRegistration: waives,
        version: session.version,
      });
      if (invalid) return setErrors(invalid);
    }
    if (!hasEdit && !changedVisibility) return onClose();

    setSending(true);
    // A edição e a visibilidade são dois pedidos: se só o segundo falha, o primeiro já valeu. A versão
    // nova fica guardada para o próximo "Salvar" e a lista recarrega com o que mudou.
    let version = savedVersion ?? session.version;
    let edited = false;
    try {
      if (hasEdit) {
        const saved = await api.patch<Session>(`/v1/panel/sessions/${session.id}`, { ...edit, version });
        version = saved.version;
        edited = true;
        setSavedVersion(saved.version);
      }
      if (changedVisibility) {
        await api.post(`/v1/panel/sessions/${session.id}/visibility`, {
          visibility: v.visibility,
          waivesPreRegistration: waives,
          version,
        });
      }
      onSave();
      onClose();
    } catch (err) {
      if (edited) onSave();
      setErrors(sendingErrors(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <SidePanel
      open={session !== null}
      onClose={onClose}
      title="Editar sessão"
      description={title}
      onSend={onSend}
      action="Salvar"
      sending={sending}
      {...(session?.state === "planned"
        ? {
            danger: {
              label: "Cancelar sessão",
              onClick: async () => {
                const r = await cancel(session);
                if (r === null) onClose();
                else if (r) setErrors({ general: r, fields: {} });
              },
            },
          }
        : {})}
    >
      {v ? (
        <>
          {session?.state === "planned" ? (
            <Section title="Horário" description="Quem já se inscreveu recebe um aviso com o horário novo.">
              <Bands bands={v.bands} error={errors.fields.bands} onChange={(bands) => setV({ ...v, bands })} />
            </Section>
          ) : null}
          <Section title="Vagas">
            <SlotField
              withoutLimit={v.withoutLimit}
              slots={v.slots}
              error={errors.fields.slots ?? errors.fields.channelSlots}
              onChange={(m) => setV({ ...v, ...m })}
            />
          </Section>
          {changesVisibility ? (
            <Section title="Quem vê esta sessão" description={allowed.includes("public") ? undefined : REGULATED_HINT}>
              <Choice
                value={v.visibility}
                onChange={(vis) => setV({ ...v, ...adjustVisibility(v, vis as Visibility) })}
                options={visibilityOptions(
                  // Já pública num serviço que virou regulado: deixa ficar como está.
                  session?.visibility === "public" ? [...allowed, "public"] : allowed,
                )}
              />
              {errors.fields.visibility ? <p className="text-sm text-destructive">{errors.fields.visibility}</p> : null}
              {v.visibility === "public" ? (
                <SwitchField
                  label="Dispensar pré-cadastro"
                  description="O paciente se inscreve sem ter feito o pré-cadastro na unidade."
                  checked={v.waivesPreRegistration}
                  onChange={(waivesPreRegistration) => setV({ ...v, waivesPreRegistration })}
                />
              ) : null}
              {errors.fields.waivesPreRegistration ? (
                <p className="text-sm text-destructive">{errors.fields.waivesPreRegistration}</p>
              ) : null}
            </Section>
          ) : null}
          <Section title="Profissional" description="Opcional. Aparece para o paciente junto do horário.">
            <FormField label="Nome do profissional" error={errors.fields.professional}>
              <Text
                placeholder="Dra. Ana Souza"
                value={v.professional}
                onChange={(professional) => setV({ ...v, professional })}
              />
            </FormField>
          </Section>
          <Notice text={errors.general} />
        </>
      ) : null}
    </SidePanel>
  );
}

export default function Sessions() {
  const api = useApi();
  const confirm = useConfirm();
  const { current, unit } = useCurrentUnit(["configure_queues_sessions_rooms_tv"]);
  const timeZone = unit?.timeZone ?? "America/Sao_Paulo";
  const [day, setDay] = useState(() => todayInTimeZone("America/Sao_Paulo"));
  // O dia padrão segue o fuso da unidade (Acre e Amazonas viram o dia antes de Brasília).
  const dayTimeZone = unit?.timeZone;
  useEffect(() => {
    if (dayTimeZone) setDay(todayInTimeZone(dayTimeZone));
  }, [dayTimeZone]);
  const sessions = useList<Session>(current ? sessionsOfDayPath(current, day, timeZone) : null);
  const queuesList = useList<Queue>(current ? `/v1/panel/units/${current}/queues` : null);
  const queues = queuesList.items;
  const roomsList = useList<Room>(current ? `/v1/panel/units/${current}/rooms` : null);
  const rooms = roomsList.items;

  const [creating, setCreating] = useState(false);
  // "Abrir a sessão": as sessões das últimas oito semanas (a última de cada fila) e as do dia escolhido nela.
  const [wizardDay, setWizardDay] = useState(day);
  const [created, setCreated] = useState<string | null>(null);
  // A janela é de quando a tela abre (o painel fica aberto dias seguidos).
  const [recentPath, setRecentPath] = useState("");
  // Só com a tela aberta (a escolha da fila espera esta lista chegar).
  const recent = useList<Session>(current && creating ? `/v1/panel/units/${current}/sessions${recentPath}` : null);
  const wizardSessions = useList<Session>(current && creating ? sessionsOfDayPath(current, wizardDay, timeZone) : null);
  const [editing, setEditing] = useState<Session | null>(null);
  // AD-087: o erro de cancelar pela tabela fica na linha da sessão (pelo painel, no painel).
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  // Trocou de unidade: fecha os painéis e limpa os erros da anterior.
  // biome-ignore lint/correctness/useExhaustiveDependencies: só ao trocar de unidade.
  useEffect(() => {
    setCreating(false);
    setEditing(null);
    setRowError(null);
  }, [current]);

  const name = (id: string, list: { id: string; name: string }[]) => list.find((x) => x.id === id)?.name ?? "?";
  const today = todayInTimeZone(timeZone);
  const time = (s: Session) => bandsText(s, timeZone).join(" e ");

  async function cancel(s: Session): Promise<string | false | null> {
    const yes = await confirm({
      title: "Cancelar esta sessão?",
      description: `${name(s.queueId, queues)}, ${time(s)}.`,
      action: "Cancelar sessão",
      danger: true,
    });
    if (!yes) return false;
    try {
      await api.post(`/v1/panel/sessions/${s.id}/cancel`, {});
      setRowError(null);
      notify.ok(`Sessão das ${time(s)} cancelada.`);
      sessions.reload();
      return null;
    } catch (err) {
      return errorMessage(err);
    }
  }

  if (creating && current)
    return (
      <SessionWizard
        queues={queues}
        rooms={rooms}
        recent={recent.items}
        daySessions={wizardSessions.items}
        // Uma lista que falhou conta como pronta: a tela mostra o erro e segue (sem a última sessão ou as ocupadas).
        ready={{
          recent:
            (recent.loaded || recent.error !== null) &&
            (roomsList.loaded || roomsList.error !== null) &&
            (queuesList.loaded || queuesList.error !== null),
          day: wizardSessions.loaded || wizardSessions.error !== null,
        }}
        loadError={recent.error ?? roomsList.error ?? queuesList.error ?? wizardSessions.error}
        day={wizardDay}
        timeZone={timeZone}
        hours={
          unit?.time
            ? { time: unit.time, alwaysOpen: unit.alwaysOpen ?? false, specialDates: unit.specialDates ?? [], timeZone }
            : null
        }
        onDay={setWizardDay}
        onClose={() => {
          setCreating(false);
          // Criou noutro dia: a lista mostra o dia dela, com o aviso.
          if (created) {
            setDay(created);
            notify.ok("Sessão criada.");
            setCreated(null);
          }
          sessions.reload();
        }}
        save={async (body) => {
          await api.post(`/v1/panel/units/${current}/sessions`, body);
          setCreated(wizardDay);
          recent.reload();
          wizardSessions.reload();
        }}
      />
    );

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Sessões"
        description="Os horários de atendimento de cada dia, com vagas e se aparecem na agenda do app."
      />
      <Notice text={sessions.error} />
      {current ? (
        <Card role="region" aria-label="Sessões do dia" className="gap-0 py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="iconCompact"
                icon={ChevronLeftIcon}
                aria-label="Dia anterior"
                onClick={() => setDay(addDays(day, -1))}
              />
              <Button
                variant="secondary"
                size="iconCompact"
                icon={ChevronRightIcon}
                aria-label="Próximo dia"
                onClick={() => setDay(addDays(day, 1))}
              />
              <h2 className="ml-1 text-base font-semibold">
                {dayTitle(day)}{" "}
                <span className="ds-num font-normal text-muted-foreground">{sessions.items.length}</span>
              </h2>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {day !== today ? (
                <Button variant="secondary" size="compact" onClick={() => setDay(today)}>
                  Hoje
                </Button>
              ) : null}
              <Text
                type="date"
                aria-label="Escolher o dia"
                value={day}
                onChange={(fresh) => validDay(fresh) && setDay(fresh)}
                className="w-40"
              />
              <Button
                size="compact"
                icon={PlusIcon}
                onClick={() => {
                  setWizardDay(day);
                  const now = Date.now();
                  const iso = (t: number) => encodeURIComponent(new Date(t).toISOString());
                  setRecentPath(`?from=${iso(now - 56 * 864e5)}&until=${iso(now + 864e5)}`);
                  setCreating(true);
                }}
              >
                Adicionar sessão
              </Button>
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50">
                <TableHead className="pl-5">Horário</TableHead>
                <TableHead>Serviço</TableHead>
                <TableHead>Vagas</TableHead>
                <TableHead>Quem vê</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="pr-5">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.items.map((s) => {
                const slots = slotsForList(s);
                const editable = s.state === "planned" || s.state === "open";
                return (
                  <Fragment key={s.id}>
                    <TableRow>
                      <TableCell className="ds-num py-3 pl-5 font-semibold text-foreground">
                        {bandsText(s, timeZone).map((b) => (
                          <span key={b} className="block">
                            {b}
                          </span>
                        ))}
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-col">
                          <span className="font-medium text-foreground">{name(s.queueId, queues)}</span>
                          {s.professional ? (
                            <span className="text-sm text-muted-foreground">{s.professional}</span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <span className="ds-num text-foreground">{slots.text}</span>
                          {slots.full ? <Badge variant="warning">Lotada</Badge> : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-wrap gap-1.5">
                          <Badge variant={s.visibility === "public" ? "info" : "outline"}>
                            {VISIBILITIES[s.visibility].label}
                          </Badge>
                          {s.waivesPreRegistration ? <Badge variant="outline">Sem pré-cadastro</Badge> : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <SessionState state={s.state} />
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        {editable ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="text"
                                  size="iconCompact"
                                  icon={EllipsisVerticalIcon}
                                  aria-label={`Ações da sessão ${name(s.queueId, queues)}, ${time(s)}`}
                                />
                              }
                            />
                            <DropdownMenuContent align="end" className="min-w-48">
                              <DropdownMenuItem onClick={() => setEditing(s)}>
                                <SettingsIcon aria-hidden />
                                Editar sessão
                              </DropdownMenuItem>
                              {s.state === "planned" ? (
                                <DropdownMenuItem
                                  variant="danger"
                                  onClick={async () => {
                                    const why = await cancel(s);
                                    if (why) setRowError({ id: s.id, text: why });
                                  }}
                                >
                                  <XIcon aria-hidden />
                                  Cancelar sessão
                                </DropdownMenuItem>
                              ) : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </TableCell>
                    </TableRow>
                    <ErrorRow colSpan={6} text={rowError?.id === s.id ? rowError.text : null} />
                  </Fragment>
                );
              })}
              {sessions.items.length === 0 && !sessions.error ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    Nenhuma sessão neste dia. Use "Adicionar sessão".
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </Card>
      ) : null}
      <PanelEditSession
        session={editing}
        onClose={() => setEditing(null)}
        title={editing ? `${name(editing.queueId, queues)}, ${time(editing)}.` : ""}
        queues={queues}
        cancel={cancel}
        timeZone={timeZone}
        onSave={() => {
          notify.ok("Sessão salva.");
          sessions.reload();
        }}
      />
    </div>
  );
}
