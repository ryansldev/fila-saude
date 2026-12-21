"use client";

import { BrandMark, Bubble, DrLino } from "@fila-saude/ui/components/brand";
import { Card } from "@fila-saude/ui/components/card";
import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/login-form";

/**
 * O login: um cartão no meio da página, com o Dr. Lino recebendo quem começa o turno (o mesmo jeito dos assistentes
 * do painel). O Dr. Lino fica sobre o branco do cartão.
 */
export default function Login() {
  const router = useRouter();
  return (
    <main className="flex min-h-screen flex-1 flex-col items-center bg-background px-4 py-8 sm:py-10">
      <BrandMark />
      <div className="flex w-full max-w-md flex-1 flex-col justify-center gap-5 py-10">
        <Card className="gap-6 px-6 py-7 sm:px-8">
          <div className="flex items-end gap-3">
            <DrLino className="w-20 shrink-0" />
            <Bubble className="mb-4 text-base">Oi! Entre para começar o turno.</Bubble>
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Entrar no painel</h1>
            <p className="text-muted-foreground">Para a equipe das unidades e da secretaria de saúde.</p>
          </div>
          <LoginForm navigate={(href) => router.push(href)} />
        </Card>
        <p className="px-2 text-center text-sm text-muted-foreground">
          Esqueceu a senha ou o login? Peça a quem cadastra a equipe da sua unidade.
        </p>
      </div>
    </main>
  );
}
