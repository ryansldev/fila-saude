import { buttonVariants } from "@fila-saude/ui/components/button";
import { cn } from "@fila-saude/ui/lib/utils";
import "./home.css";
import { LINO_SVG } from "@fila-saude/design";
import { Logo } from "@fila-saude/ui/components/brand";
import { HeroWindow, Mornings, PhoneSteps } from "@/components/home/demo";
import { MobileBar } from "@/components/home/mobile-bar";
import { Reveal } from "@/components/home/reveal";
import { Tv } from "@/components/home/tv";
import { WaitlistForm } from "@/components/home/waitlist-form";
import { ORIGINS } from "@/lib/api-origin";
import { REPOSITORY_URL } from "@/lib/constants";

// AD-094: a página inicial é para quem decide pela saúde do município; o paciente tem a sua seção.
// Tudo o que ela afirma vem das specs (TV: RN-TV-05; aviso: RN-ETA-03; balcão: RN-FILA-03; sem internet: RN-CONT-01).
// Protótipo 8 aprovado: o formato de seções da AbacatePay, com a identidade da Fila Saúde.
const CARDS = [
  {
    text: "roda na TV que a unidade já tem",
    d: "M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 21h8M12 17v4",
  },
  { text: "quem não tem celular entra pelo balcão", d: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" },
  { text: "código aberto: dá para conferir como a fila decide", d: "M8 9l-4 3 4 3M16 9l4 3-4 3M13 6l-2 12" },
  {
    text: "a gente implanta junto com a equipe",
    d: "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.8-3.5 3.5-5 6.5-5s5.7 1.5 6.5 5M17 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17 14.5c2.4.2 4 1.6 4.5 4.5",
  },
];

const PLAN = [
  ["entra na lista de espera", "Leva um minuto. A gente chama as cidades por ordem de chegada."],
  ["uma conversa de 30 minutos", "Você conta quais unidades têm mais espera. A gente mostra o sistema rodando."],
  [
    "a gente implanta e fica no primeiro dia",
    "Cadastro feito por nós, em cada unidade, com a equipe começando ao nosso lado.",
  ],
];

const QUESTIONS = [
  [
    "quanto custa a fila para o paciente?",
    "Nada. O app é grátis para o paciente. Quem traz a fila para a cidade é a secretaria de saúde.",
  ],
  [
    "e quem não tem celular?",
    "Entra pelo balcão: a recepção inclui a pessoa na fila e entrega a senha em papel. Ela é chamada pela TV como os outros.",
  ],
  [
    "urgência passa na frente?",
    "Passa, depois que a equipe confirma a urgência. A fila também respeita as prioridades da lei.",
  ],
  ["e se a internet cair?", "A fila não para: a recepção segue chamando pela lista do dia, impressa na abertura."],
];

export default function Home() {
  return (
    <div className="home">
      <a className="skip" href="#lista">
        pular para a lista de espera
      </a>

      <header className="top">
        <div className="wrap">
          <div className="pill">
            <a className="brand" href="/">
              <Logo />
              fila saúde
            </a>
            <nav aria-label="principal">
              <a href="#como">como funciona</a>
              <a href="#manha">a manhã</a>
              <a href="#perguntas">perguntas</a>
              <a href="#paciente">sou paciente</a>
            </nav>
            <a className={cn(buttonVariants(), "btn")} href="#lista">
              entrar na lista de espera
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="wrap">
            <p className="kick in">para secretarias de saúde e direções de unidade</p>
            <h1 className="in">
              o paciente espera <span className="hl">em casa.</span> a unidade chama na hora certa.
            </h1>
            <p className="lead in">
              A fila de atendimento da unidade de saúde pelo celular. O paciente pega a senha de casa, recebe o aviso
              para vir e a TV da sala chama pela senha.
            </p>
            <div className="in">
              <div className="cta" id="hero-cta">
                <a className={cn(buttonVariants({ size: "large" }), "btn")} href="#lista">
                  entrar na lista de espera <span aria-hidden="true">→</span>
                </a>
                <a className={cn(buttonVariants({ variant: "secondary", size: "large" }), "btn")} href="#como">
                  ver como funciona
                </a>
              </div>
              <p className="micro">
                <b>Sem compromisso de contratar.</b> Leva um minuto.
              </p>
            </div>
            <div className="in win-in">
              <HeroWindow />
            </div>
          </div>
        </section>

        <section className="sec" aria-labelledby="gratis-h">
          <div className="wrap">
            <Reveal className="center">
              <h2 className="big" id="gratis-h">
                <span className="hl">grátis</span> para o paciente.
              </h2>
              <p>
                Quem traz a fila para a cidade é a secretaria de saúde. O paciente baixa o app e entra na fila da
                unidade sem pagar nada.
              </p>
            </Reveal>
            <div className="cards">
              {CARDS.map((c) => (
                <Reveal key={c.text} className="card">
                  <span className="tile">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d={c.d} />
                    </svg>
                  </span>
                  <h3>{c.text}</h3>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="sec flush" id="como" aria-labelledby="casa-h">
          <div className="wrap">
            <PhoneSteps />
          </div>
        </section>

        <section className="sec flush" aria-labelledby="tv-h">
          <div className="wrap split rev">
            <div className="art art-tv" aria-hidden="true">
              <Tv />
            </div>
            <div>
              <h2 id="tv-h">
                na unidade, <span className="hl">a TV chama</span> pela senha.
              </h2>
              <p className="say">
                A equipe atende como já atende. A estação chama a próxima senha, e a TV e o celular do paciente avisam
                juntos.
              </p>
              <ul className="ticks">
                <li>
                  <Check />
                  só a senha e a sala, nunca o nome
                </li>
                <li>
                  <Check />
                  urgência confirmada pela equipe passa na frente, e a fila respeita as prioridades da lei
                </li>
                <li>
                  <Check />
                  sem internet, a recepção segue pela lista do dia, impressa na abertura
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="band" id="manha" aria-labelledby="manha-h">
          <div className="wrap">
            <div className="center">
              <h2 className="big" id="manha-h">
                a mesma consulta. outra manhã.
              </h2>
              <p>A vez da Maria chega às 9h50 nos dois casos. Veja onde ela passa a espera.</p>
            </div>
            <Mornings />
            <p className="note">
              Horários de exemplo, para mostrar o caminho. O aviso sai quando a vez fica mais perto que o prazo de
              chegada da unidade (30 minutos, se ela não mudar).
            </p>
            <div className="cta">
              <a className={cn(buttonVariants({ variant: "secondary", size: "large" }), "btn")} href="#lista">
                levar para a minha cidade <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </section>

        <section className="sec" aria-labelledby="comeca-h">
          <div className="wrap">
            <Reveal className="center">
              <h2 className="big" id="comeca-h">
                a sua cidade começa em <span className="hl">três passos.</span>
              </h2>
            </Reveal>
            <ol className="plan3">
              {PLAN.map(([title, text], i) => (
                <Reveal as="li" key={title}>
                  <span className="n">{i + 1}</span>
                  <b>{title}</b>
                  <span>{text}</span>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section className="sec flush" id="perguntas" aria-labelledby="perguntas-h">
          <div className="wrap faq">
            <div>
              <h2 id="perguntas-h">
                <span className="hl">tem dúvida?</span> a gente responde.
              </h2>
              <p className="say">As perguntas que secretarias e direções de unidade mais fazem.</p>
              <a className={cn(buttonVariants({ size: "large" }), "btn")} href="#lista">
                entrar na lista de espera
              </a>
              <p className="micro">
                <b>Sem compromisso de contratar.</b> Leva um minuto.
              </p>
            </div>
            <div className="qs">
              {QUESTIONS.map(([q, a], i) => (
                <details key={q} open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
              <details>
                <summary>dá para conferir como a fila decide?</summary>
                <p>
                  Dá. O código é aberto e está no <a href={REPOSITORY_URL}>GitHub</a>.
                </p>
              </details>
            </div>
          </div>
        </section>

        <section className="close" id="lista" aria-labelledby="lista-h">
          <div className="wrap close-grid">
            <div>
              <h2 id="lista-h">
                chegou até aqui? <span className="hl">a sua cidade pode ser a próxima.</span>
              </h2>
              <p className="say">
                Para quem decide pela saúde do município: secretaria de saúde, coordenação da atenção básica ou direção
                de unidade.
              </p>
              <div className="lino">
                {/* O Dr. Lino só sobre fundo branco (o jaleco é transparente). */}
                <div
                  aria-hidden="true"
                  // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG fixo do pacote de design.
                  dangerouslySetInnerHTML={{ __html: LINO_SVG }}
                />
                <p className="bubble">eu vou junto no primeiro dia.</p>
              </div>
            </div>
            <WaitlistForm action={`${ORIGINS.api}/v1/site-waitlist`} />
          </div>
        </section>

        <section className="patient" id="paciente" aria-labelledby="paciente-h">
          <div className="wrap">
            <div>
              <h2 id="paciente-h">é paciente?</h2>
              <p>
                O app é grátis e funciona nas unidades das cidades que usam a Fila Saúde. Se a sua ainda não usa, conte
                para a secretaria de saúde: é ela quem traz a fila para a cidade.
              </p>
            </div>
            <a className={cn(buttonVariants({ variant: "secondary", size: "large" }), "btn")} href="#perguntas">
              ver as perguntas
            </a>
          </div>
        </section>
      </main>

      <MobileBar />

      <footer>
        <div className="wrap">
          <div className="cols">
            <div>
              <a className="brand" href="/">
                <Logo />
                fila saúde
              </a>
              <p>Código aberto e feito para o SUS.</p>
            </div>
            <nav aria-label="produto">
              <h3>produto</h3>
              <a href="#como">como funciona</a>
              <a href="#manha">a manhã</a>
              <a href="#perguntas">perguntas</a>
            </nav>
            <nav aria-label="cidade">
              <h3>cidade</h3>
              <a href="#lista">lista de espera</a>
              <a href="#paciente">sou paciente</a>
            </nav>
            <nav aria-label="projeto">
              <h3>projeto</h3>
              <a href="/docs">docs</a>
              <a href={REPOSITORY_URL}>GitHub</a>
            </nav>
          </div>
          <p className="legal">© 2026 Fila Saúde</p>
        </div>
      </footer>
    </div>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}
