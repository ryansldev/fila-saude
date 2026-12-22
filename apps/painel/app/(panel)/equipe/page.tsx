"use client";

import { assignmentUnitKey } from "@fila-saude/domain";
import { assignmentsSchema, staffUserInputSchema } from "@fila-saude/schemas/user";
import { Avatar, AvatarFallback } from "@fila-saude/ui/components/avatar";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fila-saude/ui/components/dropdown-menu";
import { SearchField } from "@fila-saude/ui/components/input-group";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { notify } from "@fila-saude/ui/components/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisVerticalIcon,
  ListIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { Fragment, type ReactNode, useState } from "react";
import { useConfirm } from "@/components/dialogs";
import {
  ButtonAddRow,
  ErrorRow,
  FormField,
  Notice,
  Password,
  Section,
  Selection,
  SidePanel,
  Text,
} from "@/components/form";
import { useApi } from "@/lib/api-context";
import { errorMessage, type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
import {
  ALL_OCCUPATIONS,
  type Assignments,
  accessLines,
  accessOptions,
  assignableUnits,
  canRegister,
  filterStaff,
  grantableRoles,
  initials,
  OCCUPATIONS,
  type Occupation,
  ROLES,
  type Role,
  registrationProblems,
  type StaffFilter,
  staffPage,
  unitsText,
} from "@/lib/forms/user";
import { useMe } from "@/lib/session";
import { useList } from "@/lib/use-list";

type User = Assignments & { id: string; login: string; name: string };
type Unit = { id: string; name: string };

const WITHOUT_ERRORS: SendingErrors = { general: null, fields: {} };
const EMPTY: Assignments = { unitLinks: [], roles: [] };
const NO_FILTER: StaffFilter = { term: "", unit: "", access: "" };
/** O valor de "todas" nos filtros: o Select não marca uma opção de valor vazio. */
const ALL = "all";
const OCCUPATION_OPTIONS = ALL_OCCUPATIONS.map((o) => ({ value: o, label: OCCUPATIONS[o].label }));
// Só o que o login aceita (sem acento, espaço ou hífen): a pessoa vê na hora.
const loginMask = (t: string) => t.toLowerCase().replace(/[^a-z0-9_.]/g, "");

/** Botão neutro de tirar uma linha da lista (só o ícone; o nome vai no aria-label). */
function ButtonRemove({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="text"
      size="icon"
      className="mb-0.5"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <XIcon />
    </Button>
  );
}

/** Subtítulo de um grupo dentro da seção, com a linha de explicação. */
function Group({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

/** Ocupações por unidade e funções, com só o que o ator pode conceder. */
function AssignmentsEditor({
  value,
  change,
  actor,
  units,
  errors,
}: {
  value: Assignments;
  change: (a: Assignments) => void;
  actor: Assignments;
  units: Unit[];
  errors: Record<string, string>;
}) {
  const allowed = assignableUnits(actor, units);
  const roles = grantableRoles(actor);
  const first = allowed.length === 1 ? (allowed[0]?.id ?? "") : "";
  const unitOptions = allowed.map((u) => ({ value: u.id, label: u.name }));
  const roleOptions = roles.map((fn) => ({ value: fn, label: ROLES[fn].label }));
  const row = "grid items-end gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-[1fr_1fr_auto]";

  const unitSelector = (current: string | null, onChange: (id: string) => void, error?: string) => (
    <FormField label="Unidade" error={error}>
      <Selection value={current ?? ""} options={unitOptions} placeholder="Escolha a unidade" onChange={onChange} />
    </FormField>
  );

  return (
    <div className="flex flex-col gap-6">
      <Group title="Ocupação na unidade" description="O que a pessoa é na unidade, igual ao vínculo no CNES.">
        {value.unitLinks.map((v, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: linhas editáveis sem id próprio
          <div key={i} className={row}>
            {unitSelector(
              v.unitId,
              (id) =>
                change({ ...value, unitLinks: value.unitLinks.map((x, j) => (j === i ? { ...x, unitId: id } : x)) }),
              errors[assignmentUnitKey("unitLinks", i)],
            )}
            <FormField label="Ocupação">
              <Selection
                value={v.occupation}
                options={OCCUPATION_OPTIONS}
                onChange={(occupation) =>
                  change({
                    ...value,
                    unitLinks: value.unitLinks.map((x, j) =>
                      j === i ? { ...x, occupation: occupation as Occupation } : x,
                    ),
                  })
                }
              />
            </FormField>
            <ButtonRemove
              label={`Remover ocupação ${i + 1}`}
              onClick={() => change({ ...value, unitLinks: value.unitLinks.filter((_, j) => j !== i) })}
            />
          </div>
        ))}
        <ButtonAddRow
          label={value.unitLinks.length === 0 ? "Adicionar ocupação" : "Adicionar outra ocupação"}
          disabled={allowed.length === 0}
          onClick={() =>
            change({ ...value, unitLinks: [...value.unitLinks, { unitId: first, occupation: "reception" }] })
          }
        />
      </Group>

      {roles.length > 0 ? (
        <Group
          title="Funções e permissões"
          description="Gestão e permissões extras. Só aparece o que você pode conceder."
        >
          {value.roles.map((f, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: linhas editáveis sem id próprio
            <div key={i} className={row}>
              <FormField label="Função">
                <Selection
                  value={f.role}
                  options={roleOptions}
                  onChange={(chosen) => {
                    if (!chosen) return;
                    const role = chosen as Role;
                    const fromMunicipality = ROLES[role].scope === "municipality";
                    change({
                      ...value,
                      roles: value.roles.map((x, j) =>
                        j === i ? { role, unitId: fromMunicipality ? null : (x.unitId ?? (first || null)) } : x,
                      ),
                    });
                  }}
                />
              </FormField>
              {ROLES[f.role].scope === "unit" ? (
                unitSelector(
                  f.unitId,
                  (id) =>
                    change({
                      ...value,
                      roles: value.roles.map((x, j) => (j === i ? { ...x, unitId: id || null } : x)),
                    }),
                  errors[assignmentUnitKey("roles", i)],
                )
              ) : (
                <span className="pb-2 text-sm text-muted-foreground">Vale para todo o município</span>
              )}
              <ButtonRemove
                label={`Remover função ${i + 1}`}
                onClick={() => change({ ...value, roles: value.roles.filter((_, j) => j !== i) })}
              />
            </div>
          ))}
          <ButtonAddRow
            label={value.roles.length === 0 ? "Adicionar função" : "Adicionar outra função"}
            onClick={() => {
              const role = roles.includes("scheduler") ? "scheduler" : (roles[0] as Role);
              const unitId = ROLES[role].scope === "municipality" ? null : first || null;
              change({ ...value, roles: [...value.roles, { role, unitId }] });
            }}
          />
        </Group>
      ) : null}
      {errors._ ? <span className="text-sm text-destructive">{errors._}</span> : null}
    </div>
  );
}

const clear = (a: Assignments): Assignments => ({
  unitLinks: a.unitLinks.map((v) => ({ ...v, unitId: v.unitId })),
  roles: a.roles.map((f) => ({ ...f, unitId: f.unitId || null })),
});

export default function Staff() {
  const api = useApi();
  const me = useMe();
  const users = useList<User>("/v1/panel/users");
  const { items: units } = useList<Unit>("/v1/panel/units");
  const [v, setV] = useState({ login: "", name: "", password: "" });
  const [assignments, setAssignments] = useState<Assignments>(EMPTY);
  const [errors, setErrors] = useState(WITHOUT_ERRORS);
  const [editing, setEditing] = useState<{ id: string; value: Assignments; errors: SendingErrors } | null>(null);
  // AD-087: o erro de excluir fica na linha da pessoa.
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<StaffFilter>(NO_FILTER);
  const [pageIndex, setPageIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const confirm = useConfirm();

  if (me.state !== "authenticated") return null;
  const actor: Assignments = { unitLinks: me.me.unitLinks, roles: me.me.roles };
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? "?";

  async function create() {
    const target = clear(assignments);
    const problems = registrationProblems(actor, target);
    if (Object.keys(problems).length > 0) return setErrors({ general: null, fields: problems });
    const body = { ...v, ...target };
    const invalid = validateClient(staffUserInputSchema, body);
    if (invalid) return setErrors(invalid);
    setSending(true);
    try {
      await api.post("/v1/panel/users", body);
      setErrors(WITHOUT_ERRORS);
      setCreating(false);
      notify.ok(`${v.name} cadastrado(a). Passe o login e a senha para a pessoa.`);
      setV({ login: "", name: "", password: "" });
      setAssignments(EMPTY);
      users.reload();
    } catch (err) {
      setErrors(sendingErrors(err));
    } finally {
      setSending(false);
    }
  }

  async function remove(u: User) {
    const ok = await confirm({
      title: `Excluir ${u.name} da equipe?`,
      description: "A pessoa não consegue mais entrar no painel.",
      action: "Excluir",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/v1/panel/users/${u.id}`);
      setRowError(null);
      if (editing?.id === u.id) setEditing(null);
      notify.ok(`${u.name} saiu da equipe.`);
      users.reload();
    } catch (err) {
      setRowError({ id: u.id, text: errorMessage(err) });
    }
  }

  async function save() {
    if (!editing) return;
    const target = clear(editing.value);
    const problems = registrationProblems(actor, target);
    if (Object.keys(problems).length > 0)
      return setEditing({ ...editing, errors: { general: null, fields: problems } });
    const invalid = validateClient(assignmentsSchema, target);
    if (invalid) return setEditing({ ...editing, errors: invalid });
    setSending(true);
    try {
      await api.put(`/v1/panel/users/${editing.id}/assignments`, target);
      notify.ok(`${nameOf(editing.id)}: ocupações e funções salvas.`);
      setEditing(null);
      users.reload();
    } catch (err) {
      const e = sendingErrors(err);
      setEditing({ ...editing, errors: e.general ? e : { general: errorMessage(err), fields: e.fields } });
    } finally {
      setSending(false);
    }
  }

  const nameOf = (id: string) => users.items.find((u) => u.id === id)?.name ?? "";
  const filtering = Boolean(filter.term.trim() || filter.unit || filter.access);
  const shown = filterStaff(users.items, filter);
  const page = staffPage(shown, pageIndex);
  const change = (f: Partial<StaffFilter>) => {
    setFilter({ ...filter, ...f });
    setPageIndex(0);
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Equipe"
        description="Quem entra no painel e o que cada pessoa faz em cada unidade."
        actions={
          <Button
            icon={PlusIcon}
            onClick={() => {
              setErrors(WITHOUT_ERRORS);
              setCreating(true);
            }}
          >
            Adicionar usuário
          </Button>
        }
      />
      <Notice text={users.error} />
      <Card role="region" aria-label="Usuários" className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-base font-semibold">
            Usuários{" "}
            <span role="status" className="ds-num font-normal text-muted-foreground">
              {filtering ? `${shown.length} de ${users.items.length}` : users.items.length}
            </span>
          </h2>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {units.length > 1 ? (
              <Selection
                label="Filtrar por unidade"
                className="w-full sm:w-52"
                value={filter.unit || ALL}
                options={[
                  { value: ALL, label: "Todas as unidades" },
                  ...units.map((u) => ({ value: u.id, label: u.name })),
                ]}
                onChange={(unit) => change({ unit: unit === ALL ? "" : unit })}
              />
            ) : null}
            <Selection
              label="Filtrar por função"
              className="w-full sm:w-52"
              value={filter.access || ALL}
              options={[{ value: ALL, label: "Todas as funções" }, ...accessOptions(users.items)]}
              onChange={(access) => change({ access: access === ALL ? "" : access })}
            />
            <SearchField
              label="Buscar na equipe"
              placeholder="Nome ou login"
              value={filter.term}
              onChange={(term) => change({ term })}
              className="w-full sm:w-52"
            />
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-t bg-neutral-50">
              <TableHead className="pl-5">Nome</TableHead>
              <TableHead className="max-xl:hidden">Login</TableHead>
              <TableHead>Função</TableHead>
              {units.length > 1 ? <TableHead className="max-xl:hidden">Unidade</TableHead> : null}
              <TableHead className="pr-5">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.rows.map((u) => {
              const lines = accessLines(u, unitName);
              return (
                <Fragment key={u.id}>
                  <TableRow className="bg-card">
                    <TableCell className="py-3 pl-5">
                      <span className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback className="bg-brand-50 font-medium text-brand-700">
                            {initials(u.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="flex flex-col">
                          <span className="flex items-center gap-2 font-medium text-foreground">
                            {u.name}
                            {u.id === me.me.id ? <Badge variant="neutral">Você</Badge> : null}
                          </span>
                          <span className="text-sm text-muted-foreground xl:hidden">{u.login}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground max-xl:hidden">{u.login}</TableCell>
                    <TableCell className="whitespace-normal">
                      {/* Cada função e a unidade dela na mesma altura, nas duas colunas; em tela estreita, a unidade embaixo. */}
                      {lines.map((l) => (
                        <span
                          key={l.key}
                          className="flex flex-col items-start justify-center py-0.5 text-foreground xl:h-7 xl:py-0"
                        >
                          {l.management ? <Badge variant="info">{l.label}</Badge> : l.label}
                          {units.length > 1 ? (
                            <span className="text-sm text-muted-foreground xl:hidden">{unitsText(l.units)}</span>
                          ) : null}
                        </span>
                      ))}
                    </TableCell>
                    {units.length > 1 ? (
                      <TableCell className="max-xl:hidden">
                        {lines.map((l) => (
                          <span key={l.key} className="flex h-7 items-center text-muted-foreground">
                            <span className="sr-only">{l.label}: </span>
                            {unitsText(l.units)}
                          </span>
                        ))}
                      </TableCell>
                    ) : null}
                    <TableCell className="sticky right-0 w-0 bg-inherit pr-5">
                      {/* RN-PERF-04: nos outros, a API recusa editar e excluir. */}
                      {canRegister(actor, u) ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="text"
                                size="iconCompact"
                                icon={EllipsisVerticalIcon}
                                aria-label={`Ações de ${u.name}`}
                              />
                            }
                          />
                          <DropdownMenuContent align="end" className="min-w-60">
                            <DropdownMenuItem
                              onClick={() =>
                                setEditing({
                                  id: u.id,
                                  value: { unitLinks: u.unitLinks, roles: u.roles },
                                  errors: WITHOUT_ERRORS,
                                })
                              }
                            >
                              <SettingsIcon aria-hidden />
                              Editar ocupações e funções
                            </DropdownMenuItem>
                            {u.id !== me.me.id ? (
                              <DropdownMenuItem variant="danger" onClick={() => remove(u)}>
                                <Trash2Icon aria-hidden />
                                Excluir da equipe
                              </DropdownMenuItem>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </TableCell>
                  </TableRow>
                  <ErrorRow colSpan={5} text={rowError?.id === u.id ? rowError.text : null} />
                </Fragment>
              );
            })}
            {!users.error && users.loaded && shown.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-10 text-center whitespace-normal text-muted-foreground">
                  {filtering ? (
                    <>
                      <p>Ninguém na equipe com essa busca e esses filtros.</p>
                      <Button
                        variant="secondary"
                        size="compact"
                        icon={ListIcon}
                        className="mt-3"
                        onClick={() => change(NO_FILTER)}
                      >
                        Ver toda a equipe
                      </Button>
                    </>
                  ) : (
                    'Ninguém na equipe ainda. Use "Adicionar usuário".'
                  )}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        {page.last > 0 ? (
          <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
            <p className="ds-num text-sm text-muted-foreground">{page.text}</p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="compact"
                icon={ChevronLeftIcon}
                disabled={page.current === 0}
                onClick={() => setPageIndex(page.current - 1)}
              >
                Anterior
              </Button>
              <Button
                variant="secondary"
                size="compact"
                icon={ChevronRightIcon}
                disabled={page.current === page.last}
                onClick={() => setPageIndex(page.current + 1)}
              >
                Próxima
              </Button>
            </div>
          </nav>
        ) : null}
      </Card>

      <SidePanel
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={`Editar ${editing ? nameOf(editing.id) : "usuário"}`}
        description="Ocupações e funções desta pessoa em cada unidade."
        onSend={save}
        action="Salvar"
        sending={sending}
      >
        {editing ? (
          <>
            <Section title="O que a pessoa faz" description="Define as telas e as ações que ela vê no painel.">
              <AssignmentsEditor
                value={editing.value}
                change={(value) => setEditing({ ...editing, value })}
                actor={actor}
                units={units}
                errors={editing.errors.fields}
              />
            </Section>
            <Notice text={editing.errors.general} />
          </>
        ) : null}
      </SidePanel>

      <SidePanel
        open={creating}
        onClose={() => setCreating(false)}
        title="Adicionar usuário"
        description="Login e senha inicial para o painel, e o que a pessoa faz em cada unidade."
        onSend={create}
        action="Cadastrar"
        sending={sending}
      >
        <Section title="Acesso ao painel" description="Passe o login e a senha para a pessoa; ela entra com eles.">
          <FormField label="Nome" error={errors.fields.name}>
            <Text required value={v.name} onChange={(name) => setV({ ...v, name })} />
          </FormField>
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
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
          </div>
        </Section>
        <Section title="O que a pessoa faz" description="Define as telas e as ações que ela vê no painel.">
          <AssignmentsEditor
            value={assignments}
            change={setAssignments}
            actor={actor}
            units={units}
            errors={errors.fields}
          />
        </Section>
        <Notice text={errors.general} />
      </SidePanel>
    </div>
  );
}
