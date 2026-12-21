"use client";

import { BrandMark } from "@fila-saude/ui/components/brand";
import { Card } from "@fila-saude/ui/components/card";
import { TvBoard } from "@fila-saude/ui/components/tv-board";
import { styledQr } from "@fila-saude/ui/lib/qr";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { LoginForm } from "@/components/login-form";

/**
 * A TV da sala de espera, de exemplo: a mesma peça que a unidade liga na parede (`TvBoard`), com dados inventados.
 * É o que a equipe faz andar depois de entrar.
 */
function ExampleTv() {
  const qr = useMemo(() => styledQr("filasaude://check-in?u=exemplo&t=login"), []);
  return (
    <figure className="flex w-full max-w-2xl flex-col gap-4">
      <Card aria-hidden className="pointer-events-none aspect-video w-full gap-0 overflow-hidden p-0 select-none">
        <TvBoard
          className="h-full"
          unit="UBS Centro"
          hour="09:20"
          careStarted
          current={{ id: "c12", ticket: "C-012", destination: "Consultório 3" }}
          last={[
            { id: "c11", ticket: "C-011", destination: "Consultório 1" },
            { id: "v4", ticket: "V-004", destination: "Sala de vacina" },
            { id: "c10", ticket: "C-010", destination: "Triagem" },
          ]}
          queues={[
            { name: "Consulta médica", waiting: 4, onTheWay: 2 },
            { name: "Vacina", waiting: 1, onTheWay: 0 },
          ]}
          qrSvg={qr}
        />
      </Card>
      <figcaption className="text-sm text-muted-foreground">
        Exemplo da TV da sala de espera: a senha e a sala, nunca o nome.
      </figcaption>
    </figure>
  );
}

export default function Login() {
  const router = useRouter();
  return (
    <main className="grid min-h-screen flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <section className="flex flex-col justify-between gap-10 border-border bg-card px-6 py-8 sm:px-12 lg:border-r lg:px-16">
        <BrandMark />
        <div className="mx-auto flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Entrar no painel</h1>
            <p className="text-muted-foreground">Para a equipe das unidades e da secretaria de saúde.</p>
          </div>
          <LoginForm navigate={(href) => router.push(href)} />
          <p className="text-sm text-muted-foreground">
            Esqueceu a senha ou o login? Peça a quem cadastra a equipe da sua unidade.
          </p>
        </div>
        <span />
      </section>
      <section className="hidden items-center justify-center bg-background px-12 py-8 lg:flex">
        <ExampleTv />
      </section>
    </main>
  );
}
