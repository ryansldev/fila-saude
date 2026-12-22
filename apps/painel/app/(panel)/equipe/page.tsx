"use client";

import { Button } from "@fila-saude/ui/components/button";
import { PageHeader } from "@fila-saude/ui/components/shell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@fila-saude/ui/components/tabs";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { Notice } from "@/components/form";
import { PeopleTable } from "@/components/staff/people-table";
import { PersonPanel } from "@/components/staff/person-panel";
import { RolePanel } from "@/components/staff/role-panel";
import { RolesTable } from "@/components/staff/roles-table";
import type { StaffPerson, StaffRole } from "@/lib/forms/user";
import { useMe } from "@/lib/session";
import { useList } from "@/lib/use-list";

type Tab = "people" | "roles";
/** O painel lateral aberto. `n` muda a cada abertura: o formulário começa do zero, e o conteúdo fica ao fechar. */
type Editing = { n: number; open: boolean } & (
  | { kind: "person"; person: StaffPerson | null }
  | { kind: "role"; role: StaffRole | null }
);

export default function Staff() {
  const me = useMe();
  const users = useList<StaffPerson>("/v1/panel/users");
  const roles = useList<StaffRole>("/v1/panel/roles");
  const { items: units } = useList<{ id: string; name: string }>("/v1/panel/units");
  const [tab, setTab] = useState<Tab>("people");
  const [editing, setEditing] = useState<Editing | null>(null);

  if (me.state !== "authenticated") return null;
  const actor = me.me.permissions;
  // RN-PERF-06: só a gestão municipal cria, ajusta e exclui funções.
  const managesRoles = actor.some((p) => p.permission === "manage_municipality");
  const unitName = (id: string | null) =>
    id === null ? "Todo o município" : (units.find((u) => u.id === id)?.name ?? "Outra unidade");

  const n = (editing?.n ?? 0) + 1;
  const editPerson = (person: StaffPerson | null) => setEditing({ n, open: true, kind: "person", person });
  const editRole = (role: StaffRole | null) => setEditing({ n, open: true, kind: "role", role });
  const close = () => setEditing((e) => e && { ...e, open: false });
  const saved = () => {
    close();
    users.reload();
    roles.reload();
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Equipe"
        description={
          tab === "people"
            ? "Quem entra no painel e a função de cada pessoa em cada unidade."
            : "O que cada função pode fazer. Mudar uma função muda o acesso de todos que a têm."
        }
        actions={
          tab === "people" ? (
            <Button icon={PlusIcon} onClick={() => editPerson(null)}>
              Adicionar pessoa
            </Button>
          ) : managesRoles ? (
            <Button icon={PlusIcon} onClick={() => editRole(null)}>
              Criar função
            </Button>
          ) : null
        }
      />
      <Notice text={users.error ?? roles.error} />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-4">
        <TabsList>
          <TabsTrigger value="people">Pessoas</TabsTrigger>
          <TabsTrigger value="roles">Funções</TabsTrigger>
        </TabsList>
        <TabsContent value="people">
          <PeopleTable
            users={users.items}
            loaded={users.loaded && !users.error}
            roles={roles.items}
            units={units}
            unitName={unitName}
            actor={actor}
            meId={me.me.id}
            onEdit={editPerson}
          />
        </TabsContent>
        <TabsContent value="roles" className="flex flex-col gap-3">
          {managesRoles ? null : (
            <p className="text-muted-foreground">
              Quem cria e muda funções é a gestão municipal. Você dá as funções à sua equipe, na aba Pessoas.
            </p>
          )}
          <RolesTable roles={roles.items} users={users.items} onEdit={managesRoles ? editRole : null} />
        </TabsContent>
      </Tabs>

      {editing?.kind === "person" ? (
        <PersonPanel
          key={editing.n}
          open={editing.open}
          onClose={close}
          person={editing.person}
          actor={actor}
          roles={roles.items}
          units={units}
          unitName={unitName}
          onSaved={saved}
        />
      ) : null}
      {editing?.kind === "role" ? (
        <RolePanel
          key={editing.n}
          open={editing.open}
          onClose={close}
          role={editing.role}
          users={users.items}
          onSaved={saved}
        />
      ) : null}
    </div>
  );
}
