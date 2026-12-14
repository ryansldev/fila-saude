"use client";

import type { Feature } from "@fila-saude/schemas/auth";
import Link from "next/link";
import type { ReactNode } from "react";
import { canAccess, hiddenByFlag, panelMenu, type UserProfile } from "@/lib/navigation";

/** Só mostra a página para quem pode acessá-la; os outros veem o aviso e o caminho para o que podem usar. */
export function ProtectedContent({
  path,
  profiles,
  features,
  children,
}: {
  path: string;
  profiles: UserProfile[];
  features: readonly Feature[];
  children: ReactNode;
}) {
  const hidden = hiddenByFlag(path, features);
  if (!hidden && canAccess(path, profiles)) return children;
  const destination = panelMenu(profiles, features)[0];
  return (
    <div className="flex max-w-lg flex-col gap-3">
      <h1 className="text-2xl font-bold text-gray-900">{hidden ? "Página não encontrada" : "Sem acesso"}</h1>
      <p className="text-gray-700">
        {hidden ? "Este endereço não existe no painel." : "Esta página não faz parte das suas permissões no painel."}
      </p>
      {destination ? (
        <Link
          href={destination.href}
          className="self-start rounded-lg px-3 py-2 font-medium text-primary hover:bg-gray-100"
        >
          Ir para {destination.label}
        </Link>
      ) : null}
    </div>
  );
}
