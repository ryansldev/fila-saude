import { Bubble, DrLino, Logo } from "@fila-saude/ui/components/brand";
import { buttonVariants } from "@fila-saude/ui/components/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@fila-saude/ui/components/table";
import { Ticket } from "@fila-saude/ui/components/ticket";
import { cn } from "@fila-saude/ui/lib/utils";
import type { CSSProperties } from "react";
import "./home.css";
import { DeadlinePicker, Lanes, MorningTrack } from "@/components/home/morning";
import { Reveal } from "@/components/home/reveal";
import { WaitlistForm } from "@/components/home/waitlist-form";
import { ORIGINS } from "@/lib/api-origin";
import { REPOSITORY_URL } from "@/lib/constants";

// AD-094: a página inicial é para quem decide pela saúde do município; o paciente tem a sua seção.
// Tudo o que ela afirma vem das specs (TV: RN-TV-05; aviso: RN-ETA-03/06; balcão: RN-FILA-03;
// sem internet: RN-CONT-01). A manhã da Maria é um exemplo, com horários inventados.

const NAV = [
  ["#manha", "A manhã"],
  ["#balcao", "Sem celular"],
  ["#perguntas", "Perguntas"],
  ["#paciente", "Sou paciente"],
] as const;

const SAME = [
  ["Entra na fila", "De casa, pelo app", "Na recepção, com a senha em papel"],
  ["Espera", "Em casa, até o aviso", "Na unidade"],
  ["É chamado", "Pela TV e pelo celular", "Pela TV"],
] as const;

const PRINTED = [
  ["C-012", "Consulta médica"],
  ["A-025", "Acolhimento"],
  ["K-004", "Curativo"],
  ["C-013", "Consulta médica"],
] as const;

const PLAN = [
  ["Entra na lista de espera", "Leva um minuto. A gente chama as cidades por ordem de chegada."],
  ["Uma conversa de 30 minutos", "Você conta quais unidades têm mais espera. A gente mostra o sistema rodando."],
  [
    "A gente implanta e fica no primeiro dia",
    "Cadastro feito por nós, em cada unidade, com a equipe começando ao nosso lado.",
  ],
] as const;

const QUESTIONS = [
  [
    "Quanto custa a fila para o paciente?",
    "Nada. O app é grátis para o paciente. Quem traz a fila para a cidade é a secretaria de saúde.",
  ],
  [
    "E quem não tem celular?",
    "Entra pelo balcão: a recepção inclui a pessoa na fila e entrega a senha em papel. Ela é chamada pela TV como os outros.",
  ],
  [
    "Urgência passa na frente?",
    "Passa, depois que a equipe confirma a urgência. A fila também respeita as prioridades da lei.",
  ],
  ["E se a internet cair?", "A fila não para: a recepção segue chamando pela lista do dia, impressa na abertura."],
  ["Precisa comprar uma TV?", "Não, se a unidade já tem uma: a tela da sala de espera roda na TV que ela já tem."],
] as const;

const order = (i: number) => ({ "--i": i }) as CSSProperties;

const WRAP = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const H2 = "text-3xl font-semibold tracking-tight text-balance sm:text-4xl";

export default function Home() {
  return (
    <div className="flex min-h-full flex-col bg-background text-foreground">
      <a
        href="#lista"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Pular para a lista de espera
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className={cn(WRAP, "flex h-16 items-center gap-6")}>
          <a href="/" className="flex items-center gap-2 font-brand text-lg font-black lowercase">
            <Logo className="size-6" />
            fila saúde
          </a>
          <nav aria-label="Principal" className="hidden gap-6 text-[15px] text-neutral-700 md:flex">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-foreground">
                {label}
              </a>
            ))}
          </nav>
          <a className={cn(buttonVariants({ size: "compact" }), "ml-auto")} href="#lista">
            Entrar na lista de espera
          </a>
        </div>
      </header>

      <main>
        {/* 1. A abertura: a promessa e a manhã da Maria, parada no aviso. */}
        <section className="pt-14 pb-20 sm:pt-20" aria-labelledby="abertura-h">
          <div className={WRAP}>
            <div className="max-w-3xl">
              <h1
                id="abertura-h"
                className="home-in text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl"
              >
                O paciente espera em casa. A unidade chama na hora certa.
              </h1>
              <p className="home-in mt-5 max-w-2xl text-lg text-neutral-700" style={order(1)}>
                A fila da unidade de saúde pelo celular, para secretarias de saúde e direções de unidade. O paciente
                pega a senha de casa, recebe o aviso para vir e a TV da sala chama pela senha.
              </p>
              <div className="home-in mt-8 flex flex-wrap items-center gap-3" style={order(2)}>
                <a className={buttonVariants({ size: "large" })} href="#lista">
                  Entrar na lista de espera
                </a>
                <a className={buttonVariants({ size: "large", variant: "secondary" })} href="#manha">
                  Ver a manhã
                </a>
                <span className="text-sm text-muted-foreground">Sem compromisso de contratar. Leva um minuto.</span>
              </div>
            </div>
            <div className="home-in mt-12" style={order(3)}>
              <MorningTrack />
            </div>
          </div>
        </section>

        {/* 2. O problema: a mesma consulta, outra manhã. */}
        <section id="manha" className="border-y border-border bg-neutral-50 py-20" aria-labelledby="manha-h">
          <div className={WRAP}>
            <div className="max-w-2xl">
              <h2 id="manha-h" className={H2}>
                A mesma consulta. Outra manhã.
              </h2>
              <p className="mt-3 text-lg text-neutral-700">
                A vez da Maria chega às 9h50 nos dois casos. O que muda é onde ela passa a espera.
              </p>
            </div>
            <div className="mt-12">
              <Lanes />
            </div>
            <p className="mt-8 text-sm text-muted-foreground">Horários de exemplo, para mostrar o caminho.</p>
          </div>
        </section>

        {/* 3. O ajuste: o prazo de chegada é da unidade. */}
        <section className="py-20" aria-labelledby="prazo-h">
          <div className={cn(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center")}>
            <div>
              <h2 id="prazo-h" className={H2}>
                A unidade decide com quanto tempo avisar.
              </h2>
              <p className="mt-3 text-lg text-neutral-700">
                O aviso para vir sai quando a vez fica mais perto que o prazo de chegada da unidade, e já diz até que
                horas chegar. Se a unidade não mudar, o prazo é de 30 minutos.
              </p>
              <p className="mt-3 text-neutral-700">
                Depois do aviso o lugar fica guardado, mesmo que a fila ande mais devagar.
              </p>
            </div>
            <DeadlinePicker />
          </div>
        </section>

        {/* 4. O detalhe: o que a TV mostra. */}
        <section className="border-y border-border py-20" aria-labelledby="tv-h">
          <div className={cn(WRAP, "grid gap-10 lg:grid-cols-2 lg:items-center")}>
            <Reveal
              className="rounded-xl border border-border bg-card p-8 text-center shadow-xs sm:p-12"
              role="img"
              aria-label="Exemplo da chamada na TV: C-012, Consultório 2. Sem nome."
            >
              <p className="reveal-up text-sm text-muted-foreground">Chamando agora</p>
              <p
                className="reveal-pop ds-num mt-2 text-7xl font-semibold tracking-tight text-primary sm:text-8xl"
                style={order(2)}
              >
                C-012
              </p>
              <p className="reveal-up mt-3 text-2xl font-semibold" style={order(4)}>
                Consultório 2
              </p>
            </Reveal>
            <div>
              <h2 id="tv-h" className={H2}>
                Na TV, só a senha e a sala. Nunca o nome.
              </h2>
              <p className="mt-3 text-lg text-neutral-700">
                A equipe atende como já atende. A estação chama a próxima senha, e a TV e o celular do paciente avisam
                juntos. A tela roda na TV que a unidade já tem.
              </p>
            </div>
          </div>
        </section>

        {/* 5. Quem fica de fora: ninguém. */}
        <section id="balcao" className="py-20" aria-labelledby="balcao-h">
          <div className={WRAP}>
            <div className="max-w-2xl">
              <h2 id="balcao-h" className={H2}>
                Quem não tem celular entra pelo balcão.
              </h2>
              <p className="mt-3 text-lg text-neutral-700">
                É a mesma fila. A urgência confirmada pela equipe passa na frente, e a fila respeita as prioridades da
                lei.
              </p>
            </div>
            <div className="mt-10 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-1/4">
                      <span className="sr-only">Etapa</span>
                    </TableHead>
                    <TableHead>Com celular</TableHead>
                    <TableHead>Sem celular</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {SAME.map(([step, app, desk]) => (
                    <TableRow key={step}>
                      <TableCell className="font-semibold">{step}</TableCell>
                      <TableCell className="whitespace-normal">{app}</TableCell>
                      <TableCell className="whitespace-normal">{desk}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </section>

        {/* 6. O caso difícil: a internet cai. */}
        <section className="border-y border-border bg-neutral-50 py-20" aria-labelledby="internet-h">
          <div className={cn(WRAP, "grid gap-10 lg:grid-cols-2 lg:items-center")}>
            <div>
              <h2 id="internet-h" className={H2}>
                Se a internet cair, a fila não para.
              </h2>
              <p className="mt-3 text-lg text-neutral-700">
                A recepção segue chamando pela lista do dia, impressa na abertura. Para quem está em casa, o relógio do
                prazo de chegada fica parado durante a queda.
              </p>
            </div>
            <Reveal
              className="mx-auto w-full max-w-sm rounded-md border border-border bg-card p-6 shadow-xs"
              role="img"
              aria-label="Exemplo da lista do dia impressa, com senhas e serviços"
            >
              <p className="text-sm font-semibold">Lista do dia, UBS Centro</p>
              <ul className="mt-4 divide-y divide-dashed divide-border">
                {PRINTED.map(([ticket, service], i) => (
                  <li key={ticket} className="reveal-up flex items-center gap-4 py-2.5" style={order(i + 1)}>
                    <Ticket>{ticket}</Ticket>
                    <span className="text-neutral-700">{service}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>

        {/* 7. Começar: três passos. */}
        <section className="py-20" aria-labelledby="comeca-h">
          <div className={WRAP}>
            <h2 id="comeca-h" className={cn(H2, "max-w-2xl")}>
              A sua cidade começa em três passos.
            </h2>
            <Reveal>
              <ol className="mt-10 grid gap-8 md:grid-cols-3">
                {PLAN.map(([title, text], i) => (
                  <li key={title} className="reveal-up border-t-2 border-neutral-900 pt-4" style={order(i)}>
                    <b className="text-lg font-semibold">{title}</b>
                    <p className="mt-2 text-neutral-700">{text}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
            <p className="mt-10 text-neutral-700">
              O código é aberto: dá para conferir como a fila decide, no{" "}
              <a className="font-medium text-primary underline underline-offset-4" href={REPOSITORY_URL}>
                GitHub
              </a>
              .
            </p>
          </div>
        </section>

        {/* 8. A lista de espera: o pedido, com o Dr. Lino sobre o branco. */}
        <section id="lista" className="border-t border-border py-20" aria-labelledby="lista-h">
          <div className={cn(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
            <div>
              <h2 id="lista-h" className={H2}>
                A sua cidade pode ser a próxima.
              </h2>
              <p className="mt-3 text-lg text-neutral-700">
                Para quem decide pela saúde do município: secretaria de saúde, coordenação da atenção básica ou direção
                de unidade.
              </p>
              <div className="mt-8 flex items-start gap-3">
                <DrLino className="w-24 shrink-0" />
                <Bubble className="mt-3">Eu vou junto no primeiro dia.</Bubble>
              </div>
            </div>
            <WaitlistForm action={`${ORIGINS.api}/v1/site-waitlist`} />
          </div>
        </section>

        {/* 9. Perguntas. */}
        <section id="perguntas" className="border-t border-border bg-neutral-50 py-20" aria-labelledby="perguntas-h">
          <div className={WRAP}>
            <h2 id="perguntas-h" className={H2}>
              Perguntas que secretarias e direções fazem
            </h2>
            <dl className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2">
              {QUESTIONS.map(([q, a]) => (
                <div key={q}>
                  <dt className="text-lg font-semibold">{q}</dt>
                  <dd className="mt-2 text-neutral-700">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* O paciente: a seção dele, fora da lista. */}
        <section id="paciente" className="border-t border-border py-16" aria-labelledby="paciente-h">
          <div className={WRAP}>
            <h2 id="paciente-h" className="text-2xl font-semibold tracking-tight">
              É paciente?
            </h2>
            <p className="mt-3 max-w-3xl text-lg text-neutral-700">
              O app é grátis e funciona nas unidades das cidades que usam a Fila Saúde. Se a sua ainda não usa, conte
              para a secretaria de saúde: é ela quem traz a fila para a cidade.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-10 text-sm text-muted-foreground">
        <div className={cn(WRAP, "flex flex-wrap items-center gap-x-8 gap-y-4")}>
          <a href="/" className="flex items-center gap-2 font-brand text-base font-black text-foreground lowercase">
            <Logo className="size-5" />
            fila saúde
          </a>
          <span>Código aberto e feito para o SUS.</span>
          <nav aria-label="Projeto" className="flex gap-6 sm:ml-auto">
            <a href="/docs" className="hover:text-foreground">
              Docs
            </a>
            <a href={REPOSITORY_URL} className="hover:text-foreground">
              GitHub
            </a>
          </nav>
          <span className="w-full">© 2026 Fila Saúde</span>
        </div>
      </footer>
    </div>
  );
}
