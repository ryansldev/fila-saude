"use client";

import type { GrantablePermission } from "@fila-saude/domain";
import { staffRoleInputSchema } from "@fila-saude/schemas/user";
import { notify } from "@fila-saude/ui/components/sonner";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useConfirm } from "@/components/dialogs";
import { Box, FormField, Notice, Section, SidePanel, Text } from "@/components/form";
import { useApi } from "@/lib/api-context";
import { type SendingErrors, sendingErrors, validateClient } from "@/lib/forms/errors";
import {
  holders,
  PERMISSION_GROUPS,
  PERMISSION_TEXT,
  removalText,
  type StaffPerson,
  type StaffRole,
} from "@/lib/forms/user";

const WITHOUT_ERRORS: SendingErrors = { general: null, fields: {} };

/** RN-PERF-06: criar, ajustar ou excluir uma função. Monte com `key` por função. */
export function RolePanel({
  open,
  onClose,
  role,
  users,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  /** `null`: função nova. */
  role: StaffRole | null;
  users: StaffPerson[];
  onSaved: () => void;
}) {
  const api = useApi();
  const confirm = useConfirm();
  const [name, setName] = useState(role?.name ?? "");
  const [permissions, setPermissions] = useState<GrantablePermission[]>(role?.permissions ?? []);
  const [errors, setErrors] = useState(WITHOUT_ERRORS);
  const [sending, setSending] = useState(false);
  const count = role ? holders(users, role.id).length : 0;

  async function save() {
    if (!name.trim()) return setErrors({ general: null, fields: { name: "Dê um nome à função." } });
    if (permissions.length === 0) return setErrors({ general: "Marque ao menos uma permissão.", fields: {} });
    const body = { name, permissions };
    const invalid = validateClient(staffRoleInputSchema, body);
    if (invalid) return setErrors(invalid);
    setSending(true);
    try {
      if (role) await api.put(`/v1/panel/roles/${role.id}`, body);
      else await api.post("/v1/panel/roles", body);
      notify.ok(
        role
          ? `Função ${name.trim()} salva.`
          : `Função ${name.trim()} criada. Agora dê a função a alguém, na aba Pessoas.`,
      );
      onSaved();
    } catch (err) {
      setErrors(sendingErrors(err));
    } finally {
      setSending(false);
    }
  }

  async function remove(r: StaffRole) {
    const ok = await confirm({
      title: `Excluir a função ${r.name}?`,
      description: removalText(r, users),
      action: "Excluir função",
      icon: Trash2Icon,
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/v1/panel/roles/${r.id}`);
      notify.ok(`Função ${r.name} excluída.`);
      onSaved();
    } catch (err) {
      setErrors(sendingErrors(err));
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={role ? `Editar ${role.name}` : "Criar função"}
      description={
        role
          ? `Vale para quem já tem esta função: ${count} ${count === 1 ? "pessoa" : "pessoas"}.`
          : "Ela fica disponível em todas as unidades do município."
      }
      onSend={save}
      sending={sending}
      {...(role ? { danger: { label: "Excluir função", onClick: () => remove(role) } } : {})}
    >
      <FormField label="Nome da função" error={errors.fields.name}>
        <Text
          value={name}
          maxLength={60}
          placeholder="Ex.: Coordenação de enfermagem"
          onChange={(t) => {
            setErrors(WITHOUT_ERRORS);
            setName(t);
          }}
        />
      </FormField>
      <Section title="O que pode fazer">
        <div className="grid gap-6 sm:grid-cols-2">
          {PERMISSION_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-4">
              <p className="text-sm font-semibold">{group.title}</p>
              {group.items.map((p) => (
                <div key={p} className="flex flex-col gap-0.5">
                  <Box
                    label={PERMISSION_TEXT[p].label}
                    checked={permissions.includes(p)}
                    onChange={(on) => {
                      setErrors(WITHOUT_ERRORS);
                      setPermissions(on ? [...permissions, p] : permissions.filter((x) => x !== p));
                    }}
                  />
                  <p className="pl-6 text-sm text-muted-foreground">{PERMISSION_TEXT[p].description}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Classificar o risco e encaminhar para UPA ou hospital não aparecem aqui: dependem da profissão da pessoa.
        </p>
        <Notice text={errors.general} />
      </Section>
    </SidePanel>
  );
}
