"use client";

import { BrandMark } from "@fila-saude/ui/components/brand";
import { Card } from "@fila-saude/ui/components/card";
import { Meter } from "@fila-saude/ui/components/chart";
import { TvBoard } from "@fila-saude/ui/components/tv-board";
import { styledQr } from "@fila-saude/ui/lib/qr";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { LoginForm } from "@/components/login-form";

/**
 * O login: o formulário num cartão à esquerda e, à direita, um painel azul com a frase e uma prévia do produto (a TV
 * da sala de espera e a espera média), com dados de exemplo. No celular, só o formulário.
 */
export default function Login() {
  const router = useRouter();
  return (
    <main className="grid min-h-screen flex-1 gap-4 bg-background p-4 lg:grid-cols-2">
      <section className="flex flex-col items-center justify-center gap-6 px-2 py-8">
        <BrandMark />
        <Card className="w-full max-w-md gap-6 px-6 py-8 sm:px-8">
          <div className="flex flex-col gap-1 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Entrar no painel</h1>
            <p className="text-muted-foreground">Para a equipe das unidades e da secretaria de saúde.</p>
          </div>
          <LoginForm navigate={(href) => router.push(href)} />
          <p className="text-center text-sm text-muted-foreground">
            Esqueceu a senha ou o login? Peça a quem cadastra a equipe da sua unidade.
          </p>
        </Card>
      </section>
      <Card className="hidden items-center justify-center gap-10 overflow-hidden border-transparent bg-primary px-12 py-12 text-center text-white lg:flex">
        <div className="flex max-w-lg flex-col gap-4">
          <p className="text-4xl leading-tight font-semibold tracking-tight">
            Que bom te ver! Entre para organizar a fila da unidade.
          </p>
          <p className="text-lg text-white/85">
            Quem espera em casa sabe a hora de sair, e a TV da sala chama pela senha, nunca pelo nome.
          </p>
        </div>
        <Preview />
        <p className="text-sm text-white/70">Dados de exemplo.</p>
      </Card>
    </main>
  );
}

/** A prévia: a TV de verdade do kit (`TvBoard`) e, por cima, um cartão com a espera média. Só ilustra. */
function Preview() {
  const qr = useMemo(() => styledQr("filasaude://check-in?u=exemplo&t=login"), []);
  return (
    <div aria-hidden className="pointer-events-none relative mt-8 w-full max-w-xl select-none">
      <Card className="aspect-video w-full gap-0 overflow-hidden p-0 text-left text-foreground">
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
      <Card className="absolute -top-16 -right-8 w-44 gap-2 p-4 text-left text-foreground">
        <span className="text-sm text-neutral-600">Espera média</span>
        <span className="ds-num text-2xl leading-none font-semibold">
          17<span className="ml-1 text-sm font-medium text-neutral-600">min</span>
        </span>
        <Meter value={0.45} tone="primary" />
      </Card>
    </div>
  );
}
