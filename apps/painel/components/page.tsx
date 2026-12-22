import { Badge } from "@fila-saude/ui/components/badge";
import { Button } from "@fila-saude/ui/components/button";
import { SettingsIcon, Trash2Icon } from "lucide-react";

const STATES: Record<string, { label: string; variant: "neutral" | "success" | "outline" | "danger" }> = {
  planned: { label: "Planejada", variant: "neutral" },
  open: { label: "Aberta", variant: "success" },
  closed: { label: "Encerrada", variant: "outline" },
  cancelled: { label: "Cancelada", variant: "danger" },
};

/** Estado da sessão como pílula: verde só quando a fila está andando. */
export function SessionState({ state }: { state: string }) {
  const e = STATES[state] ?? { label: state, variant: "neutral" };
  return <Badge variant={e.variant}>{e.label}</Badge>;
}

/**
 * Ações de cada linha de tabela: lixeira em vermelho à esquerda e engrenagem na ponta direita.
 * `label` vira o nome acessível ("Editar UBS Centro") e a dica ao passar o mouse.
 */
export function RowActions({
  edit,
  exclude,
}: {
  edit?: { label: string; onClick: () => void };
  exclude?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex justify-end gap-1">
      {exclude ? (
        <Button
          variant="dangerText"
          size="icon"
          icon={Trash2Icon}
          aria-label={exclude.label}
          title={exclude.label}
          onClick={exclude.onClick}
        />
      ) : null}
      {edit ? (
        <Button
          variant="text"
          size="icon"
          icon={SettingsIcon}
          aria-label={edit.label}
          title={edit.label}
          onClick={edit.onClick}
        />
      ) : null}
    </div>
  );
}
