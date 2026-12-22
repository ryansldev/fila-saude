"use client";

import type { ScopedPermission } from "@fila-saude/domain";
import { buttonVariants } from "@fila-saude/ui/components/button";
import { PageHeader } from "@fila-saude/ui/components/shell";
import Link from "next/link";
import type { ReactNode } from "react";
import { canAccess, panelMenu } from "@/lib/navigation";

/** Só mostra a página para quem pode acessá-la; os outros veem o aviso e o caminho para o que podem usar. */
export function ProtectedContent({
  path,
  access,
  children,
}: {
  path: string;
  access: ScopedPermission[];
  children: ReactNode;
}) {
  if (canAccess(path, access)) return children;
  const destination = panelMenu(access)[0];
  return (
    <PageHeader
      title="Sem acesso"
      description="Esta página não faz parte das suas permissões no painel."
      actions={
        destination ? (
          <Link href={destination.href} className={buttonVariants({ variant: "secondary" })}>
            Ir para {destination.label}
          </Link>
        ) : null
      }
    />
  );
}
