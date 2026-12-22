"use client";

import { defaultHours, type SpecialDate } from "@fila-saude/domain";
import { maskPostalCode, onlyDigits } from "@fila-saude/schemas/masks";
import { type UnitKind, unitEditSchema, unitInputSchema } from "@fila-saude/schemas/unit";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@fila-saude/ui/components/dialog";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { notify } from "@fila-saude/ui/components/sonner";
import { TableCell, TableRow } from "@fila-saude/ui/components/table";
import { PlusIcon } from "lucide-react";
import { type ComponentProps, Fragment, useEffect, useMemo, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import {
  Box,
  Choice,
  DataTable,
  ErrorRow,
  FormField,
  Notice,
  NumberField,
  Section,
  Selection,
  SidePanel,
  SwitchField,
  Text,
} from "@/components/form";
import { RowActions } from "@/components/page";
import { OpenPill, SpecialDates } from "@/components/special-dates";
import { TimeEditor } from "@/components/time-editor";
import { useApi } from "@/lib/api-context";
import { usePanelUnit } from "@/lib/current-unit";
import { errorMessage, type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
import {
  type Hours,
  hoursForKind,
  hoursForSending,
  hoursView,
  setAlwaysOpen,
  specialDatesCount,
  type Time,
  timeProblems,
  timeSummary,
} from "@/lib/forms/time";
import { timeZoneName, timeZoneOptions } from "@/lib/forms/time-zones";
import { CONFIG_FIELDS, configForSending, type EffectiveConfig, inheritedField } from "@/lib/forms/unit";
import { useList } from "@/lib/use-list";

type Unit = {
  id: string;
  name: string;
  kind: string;
  cnes: string | null;
  address: Address;
  timeZone: string;
  time: Time;
  alwaysOpen: boolean;
  specialDates: SpecialDate[];
  config: Record<string, unknown>;
};

type Address = { postalCode: string; street: string; number: string; complement: string | null; neighborhood: string };

const EMPTY = {
  name: "",
  kind: "ubs",
  cnes: "",
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  timeZone: "America/Sao_Paulo",
};

function textAddress(e: Address) {
  const postalCode = e.postalCode.replace(/^(\d{5})(\d{3})$/, "$1-$2");
  return `${e.street}, ${e.number}${e.complement ? ` (${e.complement})` : ""} · ${e.neighborhood} · ${postalCode}`;
}

const WITHOUT_ERRORS: SendingErrors = { general: null, fields: {} };
// Tela 3: os 4 tipos, com a descrição curta aprovada.
const KINDS: { value: UnitKind; label: string; description: string }[] = [
  { value: "ubs", label: "UBS", description: "Atenção básica" },
  { value: "polyclinic", label: "Policlínica", description: "Especialidades e exames" },
  { value: "mixed", label: "Unidade mista", description: "Atenção básica e porta aberta" },
  { value: "upa", label: "UPA", description: "Urgência e emergência" },
];
const KIND_LABEL: Record<string, string> = Object.fromEntries(KINDS.map((t) => [t.value, t.label]));

/** Rótulo sem a unidade entre parênteses: ela vai como sufixo do campo. */
const PRE_REGISTRATION_RULES = [
  {
    field: "requiresPreRegistration",
    label: "Pedir pré-cadastro",
    description:
      "A pessoa envia o endereço e a foto do documento antes de entrar na fila. A recepção confere na primeira ida.",
  },
  {
    field: "onlyLinked",
    label: "Só quem já foi conferido",
    description: "A pessoa precisa levar o documento à recepção antes da primeira inscrição.",
  },
];

const RULES: Record<(typeof CONFIG_FIELDS)[number]["field"], { label: string; suffix: string }> = {
  windowK: { label: "Janela de chamada (K)", suffix: "pessoas" },
  toleranceMin: { label: "Tolerância", suffix: "min" },
  arrivalDeadlineMin: { label: 'Aviso "venha agora" e prazo de chegada', suffix: "min" },
  confirmationDeadlineHours: { label: "Prazo de confirmação", suffix: "h" },
};
const SPECIAL_DATES_TEXT = "Dias e períodos fora da semana: feriado, plantão, campanha, recesso.";
const withUppercase = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Tela 3: "Aberta 24 horas" e a grade. Marcar esconde a grade; desmarcar devolve a grade como estava, porque ela
 * fica guardada (B4-a, 2026-12-10: depois de uma alteração humana, nenhum padrão entra).
 */
function HoursFields({
  hours,
  change,
  errors,
}: {
  hours: Hours;
  change: (h: Hours) => void;
  errors: Record<string, string>;
}) {
  return (
    <>
      <Box
        label="Aberta 24 horas"
        checked={hours.alwaysOpen}
        onChange={(alwaysOpen) => change(setAlwaysOpen(hours, alwaysOpen))}
      />
      {hours.alwaysOpen ? null : (
        <TimeEditor value={hours.time} change={(time) => change({ ...hours, time })} errors={errors} />
      )}
    </>
  );
}

/** Cadastro de unidade num painel lateral: identificação, endereço, fuso e horário. */
function NewUnit({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}) {
  const api = useApi();
  const [v, setV] = useState(EMPTY);
  const [hours, setHours] = useState<Hours>(defaultHours("ubs"));
  // 9a: alguém mexeu no horário neste formulário (aí a troca de tipo não muda mais nada).
  const [touched, setTouched] = useState(false);
  // B5-a: a unidade nova nasce sem datas especiais.
  const [specialDates, setSpecialDates] = useState<SpecialDate[]>([]);
  const timeZones = useMemo(() => timeZoneOptions(), []);
  const [errors, setErrors] = useState(WITHOUT_ERRORS);
  const [sending, setSending] = useState(false);
  // Reabriu: sem erros antigos.
  useEffect(() => {
    if (open) setErrors(WITHOUT_ERRORS);
  }, [open]);

  async function send() {
    const problems = hours.alwaysOpen ? {} : timeProblems(hours.time);
    if (Object.keys(problems).length > 0) return setErrors({ general: null, fields: problems });
    const body = {
      name: v.name,
      kind: v.kind,
      cnes: v.cnes.trim() || null,
      address: {
        postalCode: v.postalCode,
        street: v.street,
        number: v.number,
        complement: v.complement.trim() || null,
        neighborhood: v.neighborhood,
      },
      timeZone: v.timeZone,
      ...hoursForSending(hours),
      specialDates,
    };
    const invalid = validateClient(unitInputSchema, body);
    if (invalid) return setErrors(invalid);
    setSending(true);
    try {
      await api.post("/v1/panel/units", body);
      setErrors(WITHOUT_ERRORS);
      setV({ ...EMPTY, kind: v.kind, timeZone: v.timeZone });
      setHours(defaultHours(v.kind as UnitKind));
      setTouched(false);
      setSpecialDates([]);
      onCreate(v.name);
    } catch (err) {
      setErrors(sendingErrors(err));
    } finally {
      setSending(false);
    }
  }

  // Máscara por campo: CEP com traço e CNES só com dígitos, enquanto digita.
  const MASK: Partial<Record<keyof typeof EMPTY, (t: string) => string>> = {
    postalCode: maskPostalCode,
    cnes: (t) => onlyDigits(t).slice(0, 7),
  };
  const text = (k: keyof typeof EMPTY, extra: Omit<ComponentProps<typeof Text>, "value" | "onChange"> = {}) => (
    <Text value={v[k]} mask={MASK[k]} onChange={(t) => setV({ ...v, [k]: t })} {...extra} />
  );

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="Adicionar unidade"
      description="As regras da fila vêm do município; dá para ajustar depois, em Configurar."
      onSend={send}
      action="Criar unidade"
      sending={sending}
    >
      <Section title="Identificação" description="Como a unidade aparece no app e no painel.">
        <FormField label="Nome" error={errors.fields.name}>
          {text("name", { required: true, placeholder: "UBS Centro" })}
        </FormField>
        <FormField label="Tipo" error={errors.fields.kind}>
          <Choice
            columns={4}
            value={v.kind}
            options={KINDS}
            onChange={(kind) => {
              setHours(hoursForKind(hours, kind as UnitKind, { saved: false, touched }));
              setV({ ...v, kind });
            }}
          />
        </FormField>
        <FormField
          label="Código CNES (opcional)"
          error={errors.fields.cnes}
          hint="7 dígitos, do cadastro nacional de estabelecimentos."
          className="sm:w-60"
        >
          {text("cnes", { inputMode: "numeric", maxLength: 7, placeholder: "0000000" })}
        </FormField>
      </Section>
      <Section title="Endereço" description="Cidade e estado vêm do município.">
        <div className="grid gap-x-5 gap-y-5 sm:grid-cols-[10rem_1fr]">
          <FormField label="CEP" error={errors.fields["address.postalCode"]}>
            {text("postalCode", { inputMode: "numeric", required: true, maxLength: 9, placeholder: "00000-000" })}
          </FormField>
          <FormField label="Logradouro" error={errors.fields["address.street"]}>
            {text("street", { required: true, placeholder: "Rua, avenida…" })}
          </FormField>
          <FormField label="Número" error={errors.fields["address.number"]}>
            {text("number", { required: true, placeholder: "ou s/n" })}
          </FormField>
          <FormField label="Complemento" error={errors.fields["address.complement"]}>
            {text("complement", { placeholder: "Opcional" })}
          </FormField>
        </div>
        <FormField label="Bairro" error={errors.fields["address.neighborhood"]}>
          {text("neighborhood", { required: true })}
        </FormField>
      </Section>
      <Section title="Fuso e horário" description="Dias sem intervalo ficam fechados.">
        <FormField label="Fuso horário" error={errors.fields.timeZone} className="sm:w-80">
          <Selection
            value={v.timeZone}
            options={timeZones.map((f) => ({ value: f.timeZone, label: f.label }))}
            onChange={(timeZone) => setV({ ...v, timeZone })}
          />
        </FormField>
        <HoursFields
          hours={hours}
          change={(h) => {
            setHours(h);
            setTouched(true);
          }}
          errors={errors.fields}
        />
      </Section>
      <Section
        title="Datas especiais"
        description={SPECIAL_DATES_TEXT}
        aside={specialDatesCount(specialDates, Date.now(), v.timeZone).text}
      >
        <SpecialDates dates={specialDates} change={setSpecialDates} timeZone={v.timeZone} />
      </Section>
      <Notice text={errors.general} />
    </SidePanel>
  );
}

/**
 * Horário e regras da fila de uma unidade, num só envio (o PATCH aceita os dois juntos).
 * Regra vazia = herda do município ou do padrão.
 */
function ConfigureUnit({ unit, onClose, onSave }: { unit: Unit; onClose: () => void; onSave: (name: string) => void }) {
  const api = useApi();
  const [kind, setKind] = useState(unit.kind as UnitKind);
  // 9a: o horário salvo nunca vira o padrão de outro tipo (a regra fica em hoursForKind, com teste).
  const [hours, setHours] = useState<Hours>({ alwaysOpen: unit.alwaysOpen, time: unit.time });
  const [specialDates, setSpecialDates] = useState(unit.specialDates);
  const [effective, setEffective] = useState<EffectiveConfig | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [rules, setRules] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState(WITHOUT_ERRORS);
  const [readError, setReadError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get<EffectiveConfig>(`/v1/panel/units/${unit.id}/config`)
      .then((c) => {
        if (!active) return;
        setEffective(c);
        setReadError(null);
        setValues(
          Object.fromEntries(
            CONFIG_FIELDS.map(({ field }) => [field, c.origin[field] === "unit" ? String(c.values[field]) : ""]),
          ),
        );
      })
      .catch((e) => active && setReadError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [api, unit.id]);

  async function save() {
    const problems = hours.alwaysOpen ? {} : timeProblems(hours.time);
    if (Object.keys(problems).length > 0) return setErrors({ general: null, fields: problems });
    // Só inteiros (ou vazio = herdar): "1,5" ou "dez" viraria NaN no envio.
    const notIntegers = Object.fromEntries(
      Object.entries(values)
        .filter(([, t]) => t.trim() !== "" && !/^\d+$/.test(t.trim()))
        .map(([c]) => [`config.${c}`, "Use um número inteiro, ou deixe vazio para herdar."]),
    );
    if (Object.keys(notIntegers).length > 0) return setErrors({ general: null, fields: notIntegers });
    // Sem a config lida, só o horário vai (não dá para saber o que é próprio da unidade).
    const own = effective ? CONFIG_FIELDS.map((c) => c.field).filter((c) => inheritedField(effective, c).own) : [];
    const config = effective ? { ...configForSending(values, own), ...rules } : {};
    const edit = { kind, ...hoursForSending(hours), specialDates };
    const body = Object.keys(config).length > 0 ? { ...edit, config } : edit;
    const invalid = validateClient(unitEditSchema, body);
    if (invalid) return setErrors(invalid);
    setSending(true);
    try {
      await api.patch(`/v1/panel/units/${unit.id}`, body);
      setErrors(WITHOUT_ERRORS);
      onSave(unit.name);
    } catch (err) {
      setErrors(sendingErrors(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <SidePanel
      open
      onClose={onClose}
      title={`Configurar ${unit.name}`}
      description={textAddress(unit.address)}
      onSend={save}
      action="Salvar"
      sending={sending}
    >
      <Section title="Tipo">
        <Choice
          columns={4}
          value={kind}
          options={KINDS}
          onChange={(k) => {
            setHours(hoursForKind(hours, k as UnitKind, { saved: true, touched: false }));
            setKind(k as UnitKind);
          }}
        />
      </Section>
      <Section
        title="Horário"
        description="Dias sem intervalo ficam fechados. As datas especiais, como feriado, plantão e campanha, ficam logo abaixo."
      >
        <HoursFields hours={hours} change={setHours} errors={errors.fields} />
      </Section>
      <Section
        title="Datas especiais"
        description={SPECIAL_DATES_TEXT}
        aside={specialDatesCount(specialDates, Date.now(), unit.timeZone).text}
      >
        <SpecialDates dates={specialDates} change={setSpecialDates} timeZone={unit.timeZone} />
        <Notice text={errors.fields.specialDates ?? null} />
      </Section>
      <Section title="Regras da fila" description="Deixe vazio para seguir o valor do município ou do padrão.">
        {readError ? <Notice text={readError} /> : null}
        {effective ? (
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
            {CONFIG_FIELDS.map(({ field }) => {
              const h = inheritedField(effective, field);
              const rule = RULES[field];
              return (
                <FormField
                  key={field}
                  label={rule.label}
                  error={errors.fields[`config.${field}`]}
                  hint={values[field] ? "Valor da unidade. Apague para herdar." : `${withUppercase(h.text)}.`}
                >
                  <NumberField
                    suffix={rule.suffix}
                    placeholder={String(h.value)}
                    value={values[field] ?? ""}
                    onChange={(t) => setValues({ ...values, [field]: t })}
                  />
                </FormField>
              );
            })}
          </div>
        ) : null}
      </Section>
      {effective ? (
        <Section
          title="Pré-cadastro"
          description="Vale para quem entra pelo app. Uma sessão aberta ao público pode dispensar."
        >
          {PRE_REGISTRATION_RULES.map(({ field, label, description }) => (
            <SwitchField
              key={field}
              label={label}
              description={description}
              checked={rules[field] ?? effective.values[field] === true}
              onChange={(on) => setRules({ ...rules, [field]: on })}
            />
          ))}
        </Section>
      ) : null}
      <Notice text={errors.general} />
    </SidePanel>
  );
}

/** Tela 2 (P5-a): a semana e as datas especiais da unidade, só para ler. */
function UnitHours({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const { week, dates, empty } = hoursView(unit, Date.now());
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Horários da {unit.name}</DialogTitle>
          <DialogDescription>{timeZoneName(unit.timeZone)}</DialogDescription>
        </DialogHeader>
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold text-foreground">Semana</h3>
          {week.map((r) => (
            <p key={r.days} className="text-neutral-700">
              <b className="text-foreground">{r.days}</b> {r.hours}
            </p>
          ))}
        </section>
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold text-foreground">Datas especiais</h3>
          {empty ? (
            <p className="text-muted-foreground">{empty}</p>
          ) : (
            <Card className="gap-0 py-0">
              <ul className="divide-y">
                {dates.map((d) => (
                  <li key={d.index} className="flex items-center gap-3 px-3.5 py-2.5">
                    <div className="flex flex-1 flex-col">
                      <b className="text-foreground">{d.name}</b>
                      <span className="text-neutral-600">{d.line}</span>
                    </div>
                    <OpenPill open={d.open} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}

export default function Units() {
  const api = useApi();
  const { items, error, reload: reloadList } = useList<Unit>("/v1/panel/units");
  // A lista da tela e a do menu (cartão da unidade e a troca) mudam juntas.
  const { reload: reloadMenu } = usePanelUnit();
  const reload = () => {
    reloadList();
    reloadMenu();
  };
  const [open, setOpen] = useState<string | null>(null);
  const selected = items.find((u) => u.id === open) ?? null;
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const viewed = items.find((u) => u.id === viewing) ?? null;
  // AD-087: o erro de remover fica na linha da unidade.
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const confirm = useConfirm();

  async function remove(u: Unit) {
    const ok = await confirm({
      title: `Remover a unidade ${u.name}?`,
      description: "A equipe perde o acesso a ela. O histórico fica guardado.",
      action: "Remover",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/v1/panel/units/${u.id}`);
      setRowError(null);
      if (open === u.id) setOpen(null);
      notify.ok(`Unidade ${u.name} removida.`);
      reload();
    } catch (err) {
      setRowError({ id: u.id, text: errorMessage(err) });
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Unidades"
        description="As unidades de saúde do município, com endereço, horário e regras da fila."
        actions={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon data-icon="inline-start" strokeWidth={2.75} />
            Adicionar unidade
          </Button>
        }
      />
      <Notice text={error} />
      <DataTable header={["Nome", "Tipo", "CNES", "Endereço", "Horário", ""]}>
        {items.map((u) => (
          <Fragment key={u.id}>
            <TableRow>
              <TableCell className="font-semibold text-foreground">{u.name}</TableCell>
              <TableCell>{KIND_LABEL[u.kind] ?? u.kind}</TableCell>
              <TableCell>{u.cnes ?? "—"}</TableCell>
              <TableCell className="whitespace-normal">{textAddress(u.address)}</TableCell>
              <TableCell className="whitespace-normal">{timeSummary(u.time, u.alwaysOpen)}</TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-2">
                  <Button variant="secondary" size="compact" onClick={() => setViewing(u.id)}>
                    Ver horários
                  </Button>
                  <RowActions
                    exclude={{ label: `Remover ${u.name}`, onClick: () => remove(u) }}
                    edit={{ label: `Configurar ${u.name}`, onClick: () => setOpen(u.id) }}
                  />
                </div>
              </TableCell>
            </TableRow>
            <ErrorRow colSpan={6} text={rowError?.id === u.id ? rowError.text : null} />
          </Fragment>
        ))}
        {items.length === 0 && !error ? (
          <TableRow>
            <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
              Nenhuma unidade ainda. Use "Adicionar unidade".
            </TableCell>
          </TableRow>
        ) : null}
      </DataTable>
      {viewed ? <UnitHours unit={viewed} onClose={() => setViewing(null)} /> : null}
      {selected ? (
        <ConfigureUnit
          key={selected.id}
          unit={selected}
          onClose={() => setOpen(null)}
          onSave={(name) => {
            setOpen(null);
            notify.ok(`Unidade ${name} salva.`);
            reload();
          }}
        />
      ) : null}
      <NewUnit
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={(name) => {
          setCreating(false);
          notify.ok(`Unidade ${name} criada.`);
          reload();
        }}
      />
    </div>
  );
}
