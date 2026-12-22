"use client";

import { PageHeader } from "@fila-saude/ui/components/shell";
import { useMe } from "@/lib/session";

export default function ComingSoon() {
  const me = useMe();
  // RN-PERF-06: a função da pessoa foi excluída ou tirada; a conta continua.
  if (me.state === "authenticated" && me.me.permissions.length === 0)
    return (
      <PageHeader
        title="Você está sem função no painel"
        description="Peça à gestão municipal da saúde para lhe dar uma função. Depois, entre de novo."
      />
    );
  return <p className="text-neutral-700">Suas telas chegam nas próximas fases do Fila Saúde.</p>;
}
