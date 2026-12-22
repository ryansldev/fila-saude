"use client";

import type { ScopedPermission } from "@fila-saude/domain";
import { Avatar, AvatarFallback } from "@fila-saude/ui/components/avatar";
import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { SearchField } from "@fila-saude/ui/components/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { ChevronLeftIcon, ChevronRightIcon, ListIcon } from "lucide-react";
import { useState } from "react";
import { Selection } from "@/components/form";
import {
  accessPlaces,
  filterStaff,
  initials,
  OCCUPATIONS,
  reach,
  type StaffFilter,
  type StaffPerson,
  type StaffRole,
  staffPage,
} from "@/lib/forms/user";

const NO_FILTER: StaffFilter = { term: "", unit: "", role: "" };
/** O valor de "todas" nos filtros: o Select não marca uma opção de valor vazio. */
const ALL = "all";
/** Cada lugar: as funções e a unidade delas, lado a lado; em tela estreita, a unidade embaixo. */
const LINE = "grid gap-x-4 lg:grid-cols-[minmax(0,1fr)_11rem]";

/** Quem entra no painel: busca, filtros, páginas e o acesso de cada pessoa. */
export function PeopleTable({
  users,
  loaded,
  roles,
  units,
  unitName,
  actor,
  meId,
  onEdit,
}: {
  users: StaffPerson[];
  loaded: boolean;
  roles: StaffRole[];
  units: { id: string; name: string }[];
  unitName: (id: string | null) => string;
  actor: ScopedPermission[];
  meId: string;
  onEdit: (p: StaffPerson) => void;
}) {
  const [filter, setFilter] = useState(NO_FILTER);
  const [pageIndex, setPageIndex] = useState(0);
  // Uma função excluída com o filtro nela: volta a "todas".
  const current = { ...filter, role: roles.some((r) => r.id === filter.role) ? filter.role : "" };
  const filtering = Boolean(current.term.trim() || current.unit || current.role);
  const shown = filterStaff(users, current);
  const page = staffPage(shown, pageIndex);
  const change = (f: Partial<StaffFilter>) => {
    setFilter({ ...current, ...f });
    setPageIndex(0);
  };
  const roleNames = (ids: string[]) => roles.filter((r) => ids.includes(r.id)).map((r) => r.name);

  return (
    <Card role="region" aria-label="Pessoas" className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <h2 className="text-base font-semibold">
          Pessoas{" "}
          <span role="status" className="ds-num font-normal text-muted-foreground">
            {filtering ? `${shown.length} de ${users.length}` : users.length}
          </span>
        </h2>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {units.length > 1 ? (
            <Selection
              label="Filtrar por unidade"
              className="w-full sm:w-48"
              value={current.unit || ALL}
              options={[
                { value: ALL, label: "Todas as unidades" },
                ...units.map((u) => ({ value: u.id, label: u.name })),
              ]}
              onChange={(unit) => change({ unit: unit === ALL ? "" : unit })}
            />
          ) : null}
          <Selection
            label="Filtrar por função"
            className="w-full sm:w-48"
            value={current.role || ALL}
            options={[{ value: ALL, label: "Todas as funções" }, ...roles.map((r) => ({ value: r.id, label: r.name }))]}
            onChange={(role) => change({ role: role === ALL ? "" : role })}
          />
          <SearchField
            label="Buscar na equipe"
            placeholder="Nome ou login"
            value={filter.term}
            onChange={(term) => change({ term })}
            className="w-full sm:w-44"
          />
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="border-t bg-neutral-50">
            <TableHead className="pl-5">Pessoa</TableHead>
            <TableHead className="max-lg:hidden">Profissão</TableHead>
            <TableHead>
              <span className={LINE}>
                <span>Funções</span>
                <span className="max-lg:hidden">Unidade</span>
              </span>
            </TableHead>
            <TableHead className="pr-5">
              <span className="sr-only">Ações</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {page.rows.map((u) => {
            const occupation = u.occupation ? OCCUPATIONS[u.occupation].label : null;
            return (
              <TableRow key={u.id} className="bg-card">
                <TableCell className="py-3 pl-5 whitespace-normal">
                  <span className="flex items-center gap-3">
                    <Avatar className="max-sm:hidden">
                      <AvatarFallback className="bg-brand-50 font-medium text-brand-700">
                        {initials(u.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="flex flex-col">
                      <span className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                        {u.name}
                        {u.id === meId ? <Badge variant="neutral">Você</Badge> : null}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {u.login}
                        {occupation ? <span className="lg:hidden">, {occupation}</span> : null}
                      </span>
                    </span>
                  </span>
                </TableCell>
                <TableCell className="whitespace-normal text-muted-foreground max-lg:hidden">
                  {occupation ?? "—"}
                </TableCell>
                <TableCell className="py-3 whitespace-normal">
                  <span className="flex flex-col gap-2">
                    {u.roles.length === 0 ? (
                      <span className="font-medium text-danger-ink">Sem função: não usa o painel</span>
                    ) : null}
                    {accessPlaces(u.roles).map((p) => (
                      <span key={p.unitId} className={LINE}>
                        <span>{roleNames(p.roleIds).join(", ")}</span>
                        <span className="text-muted-foreground max-lg:text-sm">{unitName(p.unitId)}</span>
                      </span>
                    ))}
                  </span>
                </TableCell>
                <TableCell className="sticky right-0 w-0 bg-inherit pr-5">
                  {/* RN-PERF-04: ninguém muda o próprio acesso; nos outros casos sem botão, a API também recusa. */}
                  {u.id !== meId && reach(actor, u, roles).any ? (
                    <Button variant="text" size="compact" aria-label={`Editar ${u.name}`} onClick={() => onEdit(u)}>
                      Editar
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            );
          })}
          {loaded && shown.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={4} className="py-10 text-center whitespace-normal text-muted-foreground">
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
                  'Ninguém na equipe ainda. Use "Adicionar pessoa".'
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
  );
}
