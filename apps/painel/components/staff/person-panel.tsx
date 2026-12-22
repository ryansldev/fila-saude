"use client";

import type { ScopedPermission } from "@fila-saude/domain";
import { assignmentsSchema, staffUserInputSchema } from "@fila-saude/schemas/user";
import { Button } from "@fila-saude/ui/components/button";
import { Item } from "@fila-saude/ui/components/item";
import { notify } from "@fila-saude/ui/components/sonner";
import { CheckIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { Box, FormField, Notice, Password, Section, Selection, SidePanel, Text } from "@/components/form";
import { useApi } from "@/lib/api-context";
import { type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
import {
  type AccessDraft,
  type AccessPlace,
  ALL_OCCUPATIONS,
  abilities,
  accessPlaces,
  callWarning,
  draftProblem,
  OCCUPATIONS,
  type Occupation,
  reach,
  type StaffPerson,
  type StaffRole,
  toAssignments,
} from "@/lib/forms/user";

const WITHOUT_ERRORS: SendingErrors = { general: null, fields: {} };
const NONE = "none";
const OCCUPATION_OPTIONS = [
  { value: NONE, label: "Nenhuma" },
  ...ALL_OCCUPATIONS.map((o) => ({ value: o, label: OCCUPATIONS[o].label })),
];
/** Com mais lugares do que isto, os botões viram uma lista. */
const MAX_BUTTONS = 4;
// Só o que o login aceita (sem acento, espaço ou hífen): a pessoa vê na hora.
const loginMask = (t: string) => t.toLowerCase().replace(/[^a-z0-9_.]/g, "");

/** Cadastrar alguém ou mudar o acesso: quem a pessoa é e as funções dela em cada lugar. Monte com `key` por pessoa. */
export function PersonPanel({
  open,
  onClose,
  person,
  actor,
  roles,
  units,
  unitName,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  /** `null`: cadastro novo. */
  person: StaffPerson | null;
  actor: ScopedPermission[];
  roles: StaffRole[];
  units: { id: string }[];
  unitName: (id: string | null) => string;
  onSaved: () => void;
}) {
  const api = useApi();
  const confirm = useConfirm();
  const can = reach(actor, person, roles);
  const unitIds = units.map((u) => u.id);
  const [v, setV] = useState({ login: "", name: "", password: "" });
  const [draft, setDraft] = useState<AccessDraft>(() => {
    if (person) return { occupation: person.occupation, places: accessPlaces(person.roles) };
    // Com um lugar só (o gerente de uma unidade), ele já vem escolhido.
    const free = can.free(unitIds, []);
    return { occupation: null, places: free.length === 1 ? [{ unitId: free[0] as string | null, roleIds: [] }] : [] };
  });
  const [errors, setErrors] = useState(WITHOUT_ERRORS);
  const [sending, setSending] = useState(false);
  const free = can.free(unitIds, draft.places);

  const change = (d: Partial<AccessDraft>) => {
    setErrors(WITHOUT_ERRORS);
    setDraft({ ...draft, ...d });
  };
  const add = (unitId: string | null) => change({ places: [...draft.places, { unitId, roleIds: [] }] });
  // O erro de uma função ou unidade não tem campo próprio na tela: vai para o aviso geral.
  const general = errors.general ?? Object.entries(errors.fields).find(([k]) => k.startsWith("roles"))?.[1] ?? null;

  async function save() {
    const target = toAssignments(draft);
    const invalid = person
      ? validateClient(assignmentsSchema, target)
      : validateClient(staffUserInputSchema, { ...v, ...target });
    const problem = draftProblem(draft);
    if (invalid || problem) return setErrors({ general: problem, fields: invalid?.fields ?? {} });
    setSending(true);
    try {
      if (person) await api.put(`/v1/panel/users/${person.id}/assignments`, target);
      else await api.post("/v1/panel/users", { ...v, ...target });
      notify.ok(
        person
          ? `Acesso de ${person.name} salvo.`
          : `${v.name} entrou na equipe. Passe o login e a senha para a pessoa.`,
      );
      onSaved();
    } catch (err) {
      setErrors(sendingErrors(err));
    } finally {
      setSending(false);
    }
  }

  async function remove(p: StaffPerson) {
    const ok = await confirm({
      title: `Excluir ${p.name} da equipe?`,
      description: "A pessoa não consegue mais entrar no painel.",
      action: "Excluir",
      icon: Trash2Icon,
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/v1/panel/users/${p.id}`);
      notify.ok(`${p.name} saiu da equipe.`);
      onSaved();
    } catch (err) {
      setErrors(sendingErrors(err));
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={person?.name ?? "Adicionar pessoa"}
      description="A profissão diz o que a pessoa é. A função diz o que ela pode fazer no painel."
      onSend={save}
      action={person ? "Salvar" : "Cadastrar"}
      sending={sending}
      {...(person && can.remove ? { danger: { label: "Excluir da equipe", onClick: () => remove(person) } } : {})}
    >
      <Section title="Quem é">
        <div className="grid gap-5 sm:grid-cols-2">
          {person ? null : (
            <>
              <FormField label="Nome" error={errors.fields.name}>
                <Text required value={v.name} onChange={(name) => setV({ ...v, name })} />
              </FormField>
              <FormField label="Login" error={errors.fields.login} hint="Letras, números, ponto ou _.">
                <Text
                  required
                  autoCapitalize="none"
                  maxLength={30}
                  value={v.login}
                  mask={loginMask}
                  onChange={(login) => setV({ ...v, login })}
                />
              </FormField>
              <FormField label="Senha inicial" error={errors.fields.password} hint="Mínimo de 8 caracteres.">
                <Password
                  required
                  autoComplete="new-password"
                  value={v.password}
                  onChange={(password) => setV({ ...v, password })}
                />
              </FormField>
            </>
          )}
          <FormField
            label="Profissão de saúde"
            hint={
              can.occupation
                ? "Decide quais filas a pessoa pode chamar."
                : "Trabalha em outra unidade: só a gestão municipal muda."
            }
          >
            <Selection
              value={draft.occupation ?? NONE}
              disabled={!can.occupation}
              options={OCCUPATION_OPTIONS}
              onChange={(o) => change({ occupation: o === NONE ? null : (o as Occupation) })}
            />
          </FormField>
        </div>
      </Section>
      {draft.places.map((p) => (
        <PlaceSection
          key={p.unitId}
          title={unitName(p.unitId)}
          place={p}
          occupation={draft.occupation}
          roles={roles}
          options={can.place(p.unitId) ? can.options(p.unitId) : null}
          onChange={(roleIds) =>
            change({ places: draft.places.map((x) => (x.unitId === p.unitId ? { ...x, roleIds } : x)) })
          }
          onRemove={
            draft.places.length > 1
              ? () => change({ places: draft.places.filter((x) => x.unitId !== p.unitId) })
              : undefined
          }
        />
      ))}
      <Notice text={general} />
      {free.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm font-semibold">
            {draft.places.length > 0 ? "Dar acesso também em" : "Dar acesso em"}
          </p>
          {free.length > MAX_BUTTONS ? (
            <Selection
              label="Dar acesso em"
              value=""
              placeholder="Escolha o lugar"
              options={free.map((u) => ({ value: u ?? NONE, label: unitName(u) }))}
              onChange={(u) => add(u === NONE ? null : u)}
            />
          ) : (
            free.map((u) => (
              <Button key={u} type="button" variant="secondary" size="compact" icon={PlusIcon} onClick={() => add(u)}>
                {u ? unitName(u) : "Função no município"}
              </Button>
            ))
          )}
        </div>
      ) : null}
    </SidePanel>
  );
}

/** As funções num lugar e, ao lado, o que elas deixam fazer. `options: null` = só para ver. */
function PlaceSection({
  title,
  place,
  occupation,
  roles,
  options,
  onChange,
  onRemove,
}: {
  title: string;
  place: AccessPlace;
  occupation: Occupation | null;
  roles: StaffRole[];
  options: StaffRole[] | null;
  onChange: (roleIds: string[]) => void;
  onRemove: (() => void) | undefined;
}) {
  const list = abilities(place.roleIds, occupation, roles);
  const warning = callWarning(place.roleIds, occupation, roles);
  return (
    <Section title={title} {...(options ? {} : { description: "Só para ver: você não cuida desta parte do acesso." })}>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold">Funções</p>
          {options
            ? options.map((r) => (
                <Box
                  key={r.id}
                  label={r.name}
                  checked={place.roleIds.includes(r.id)}
                  onChange={(on) => onChange(on ? [...place.roleIds, r.id] : place.roleIds.filter((id) => id !== r.id))}
                />
              ))
            : roles.filter((r) => place.roleIds.includes(r.id)).map((r) => <p key={r.id}>{r.name}</p>)}
        </div>
        <Item variant="outline" className="flex-col flex-nowrap items-start gap-2 self-start p-4" aria-live="polite">
          <p className="text-sm font-semibold">Com isso, pode</p>
          {list.length === 0 ? <p className="text-sm text-muted-foreground">Nada ainda. Marque uma função.</p> : null}
          {list.map((t) => (
            <p key={t} className="flex items-start gap-2 text-sm">
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden />
              {t}
            </p>
          ))}
          {warning ? <p className="text-sm font-medium text-danger-ink">{warning}</p> : null}
        </Item>
      </div>
      {options && onRemove ? (
        <Button
          type="button"
          variant="dangerText"
          size="compact"
          icon={Trash2Icon}
          className="-ml-2.5 self-start"
          onClick={onRemove}
        >
          {place.unitId ? "Tirar desta unidade" : "Tirar do município"}
        </Button>
      ) : null}
    </Section>
  );
}
