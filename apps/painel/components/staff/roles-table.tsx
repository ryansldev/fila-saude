import { Button } from "@fila-saude/ui/components/button";
import { Card } from "@fila-saude/ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { CheckIcon, LockIcon } from "lucide-react";
import {
  abilities,
  GRANTABLE,
  holders,
  isFixedRole,
  PERMISSION_TEXT,
  type StaffPerson,
  type StaffRole,
} from "@/lib/forms/user";

const column = (p: string) => `px-2 text-center max-xl:hidden ${p === "manage_sessions" ? "border-l" : ""}`;

/** RN-PERF-06: as funções e o que cada uma pode. Em tela estreita, as permissões viram texto. `onEdit`: só a gestão. */
export function RolesTable({
  roles,
  users,
  onEdit,
}: {
  roles: StaffRole[];
  users: StaffPerson[];
  onEdit: ((r: StaffRole) => void) | null;
}) {
  return (
    <Card role="region" aria-label="Funções" className="gap-0 py-0">
      <Table>
        <TableHeader>
          <TableRow className="bg-neutral-50">
            <TableHead className="pl-5">Função</TableHead>
            {GRANTABLE.map((p) => (
              <TableHead key={p} title={PERMISSION_TEXT[p].label} className={column(p)}>
                {PERMISSION_TEXT[p].short}
              </TableHead>
            ))}
            <TableHead>
              <span className="sr-only">Ações</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {roles.map((r) => {
            const fixed = isFixedRole(r.id);
            const count = holders(users, r.id).length;
            const text = abilities([r.id], null, roles).join(", ");
            return (
              <TableRow key={r.id} className="bg-card">
                <TableCell className="py-3 pl-5 whitespace-normal">
                  <span className="flex flex-col">
                    <span className="font-medium">{r.name}</span>
                    {onEdit ? (
                      <span className="ds-num text-sm text-muted-foreground">
                        {count === 0 ? "Ninguém" : count === 1 ? "1 pessoa" : `${count} pessoas`}
                      </span>
                    ) : null}
                    <span className="mt-1 text-sm text-neutral-600 xl:hidden">{text}</span>
                  </span>
                </TableCell>
                {fixed ? (
                  <TableCell
                    colSpan={GRANTABLE.length}
                    className="px-2 text-center whitespace-normal text-neutral-600 max-xl:hidden"
                  >
                    {text}
                  </TableCell>
                ) : (
                  GRANTABLE.map((p) => (
                    <TableCell key={p} className={column(p)}>
                      {r.permissions.includes(p) ? (
                        <CheckIcon className="mx-auto size-5 text-brand-700" strokeWidth={2.4} aria-hidden />
                      ) : null}
                      <span className="sr-only">{r.permissions.includes(p) ? "Sim" : "Não"}</span>
                    </TableCell>
                  ))
                )}
                <TableCell className="w-0 pr-5 text-right">
                  {onEdit && fixed ? (
                    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <LockIcon className="size-4" aria-hidden />
                      Fixa
                    </span>
                  ) : null}
                  {onEdit && !fixed ? (
                    <Button variant="text" size="compact" aria-label={`Editar ${r.name}`} onClick={() => onEdit(r)}>
                      Editar
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
