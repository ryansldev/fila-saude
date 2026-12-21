"use client";

import { buttonVariants } from "@fila-saude/ui/components/button";
import { PageHeader } from "@fila-saude/ui/components/shell";
import Link from "next/link";
import type { ReactNode } from "react";
import { canAccess, panelMenu, type UserProfile } from "@/lib/navigation";

/** Só mostra a página para quem pode acessá-la; os outros veem o aviso e o caminho para o que podem usar. */
export function ProtectedContent({
  path,
  profiles,
  children,
}: {
  path: string;
  profiles: UserProfile[];
  children: ReactNode;
}) {
  if (canAccess(path, profiles)) return children;
  const destination = panelMenu(profiles)[0];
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
