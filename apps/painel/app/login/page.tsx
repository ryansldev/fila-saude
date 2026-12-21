"use client";

import { Logo } from "@fila-saude/ui/components/brand";
import { Card } from "@fila-saude/ui/components/card";
import { TicketText } from "@fila-saude/ui/components/ticket";
import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/login-form";

/** Uma chamada como a TV da sala de espera mostra: o momento que o sistema existe para organizar. */
function ExampleCall() {
  const last = [
    { password: "C-011", destination: "consultório 1" },
    { password: "V-004", destination: "sala de procedimentos" },
    { password: "C-010", destination: "triagem" },
  ];
  return (
    <div aria-hidden className="w-full max-w-md select-none">
      <Card className="gap-0 p-8">
        <p className="text-sm font-semibold text-brand-600">chamando agora</p>
        <p className="mt-2 ds-num text-7xl font-semibold tracking-tight">
          <TicketText>C-012</TicketText>
        </p>
        <p className="mt-1 text-2xl font-semibold text-neutral-600">consultório 3</p>
      </Card>
      <ul className="mt-5 flex flex-col gap-2 px-2">
        {last.map((c) => (
          <li key={c.password} className="flex items-baseline justify-between text-white/80">
            <span className="ds-num text-xl font-bold text-white">{c.password}</span>
            <span className="text-base">{c.destination}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Login() {
  const router = useRouter();
  return (
    <main className="grid min-h-screen flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col justify-between gap-10 bg-card px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center gap-2.5">
          <Logo className="size-9 text-primary" />
          <span className="text-lg font-semibold tracking-tight text-foreground">fila saúde</span>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="text-4xl font-semibold tracking-tight text-foreground">Entrar no painel</h1>
            <p className="text-muted-foreground">Para a equipe das unidades e da secretaria de saúde.</p>
          </div>
          <LoginForm navigate={(href) => router.push(href)} />
          <p className="text-sm text-muted-foreground">
            Esqueceu a senha ou o login? Peça a quem cadastra a equipe da sua unidade.
          </p>
        </div>
        <p className="text-xs text-neutral-500">Fila Saúde · espera em casa, atendimento na hora certa.</p>
      </section>
      <section className="relative hidden flex-col items-center justify-center gap-10 overflow-hidden bg-primary px-12 lg:flex">
        <div className="relative flex w-full max-w-md flex-col gap-3">
          <p className="text-3xl leading-tight font-semibold text-white">
            A fila da unidade, organizada do balcão à TV da sala de espera.
          </p>
          <p className="text-lg text-white/80">
            Quem espera em casa sabe a hora de sair. Quem chega lê o QR. A recepção vê quem precisa de ajuda.
          </p>
        </div>
        <div className="relative w-full max-w-md">
          <ExampleCall />
        </div>
      </section>
    </main>
  );
}
