"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@fila-saude/ui/components/alert-dialog";
import { ArrowLeftIcon, CheckIcon, type LucideIcon } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from "react";

// Confirmação em diálogo do kit, no lugar de window.confirm.
// Uso: `if (!(await confirm({ title: "Encerrar a sessão?" }))) return;`

type Confirmation = { title: string; description?: string; action?: string; icon?: LucideIcon; danger?: boolean };
type Request = Confirmation & { resolve: (ok: boolean) => void };

const Context = createContext<((c: Confirmation) => Promise<boolean>) | null>(null);

export function DialogsProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const current = useRef<Request | null>(null);
  const back = useRef<HTMLButtonElement>(null);

  const confirm = useCallback(
    (c: Confirmation) =>
      new Promise<boolean>((resolve) => {
        // Um diálogo novo por cima do outro (duplo clique): o anterior responde "cancelar", senão quem
        // esperava por ele ficaria esperando para sempre.
        current.current?.resolve(false);
        current.current = { ...c, resolve };
        setRequest(current.current);
      }),
    [],
  );
  const close = (answer: boolean) => {
    current.current?.resolve(answer);
    current.current = null;
    setRequest(null);
  };

  return (
    <Context.Provider value={confirm}>
      {children}
      <AlertDialog open={request !== null} onOpenChange={(open) => !open && close(false)}>
        {/* AD-109: a saída segura fica à direita e com o foco; um Enter apressado não confirma nada. */}
        <AlertDialogContent initialFocus={back}>
          <AlertDialogHeader>
            <AlertDialogTitle>{request?.title}</AlertDialogTitle>
            {request?.description ? <AlertDialogDescription>{request.description}</AlertDialogDescription> : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction
              icon={request?.icon ?? CheckIcon}
              variant={request?.danger ? "outlineDanger" : "primary"}
              onClick={() => close(true)}
            >
              {request?.action ?? "Confirmar"}
            </AlertDialogAction>
            <AlertDialogCancel ref={back}>
              <ArrowLeftIcon aria-hidden />
              Voltar
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Context.Provider>
  );
}

/** Diálogo "tem certeza?"; resolve true só no botão de ação. */
export function useConfirm() {
  const c = useContext(Context);
  if (!c) throw new Error("ProvedorDeDialogos ausente");
  return c;
}
