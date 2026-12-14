import "@fila-saude/design/tokens.css";
import "./home.css";
import { LINO_SVG } from "@fila-saude/design";
import { MobileBar } from "@/components/home/mobile-bar";
import { Tv } from "@/components/home/tv";
import { WaitlistForm } from "@/components/home/waitlist-form";
import { Logo } from "@/components/logo";
import { ORIGINS } from "@/lib/api-origin";
import { REPOSITORY_URL } from "@/lib/constants";

// AD-094: a página inicial é para quem decide pela saúde do município; o paciente tem a sua seção.
// Tudo o que ela afirma vem das specs (TV: RN-TV-05; aviso: RN-ETA-03; balcão: RN-FILA-03; sem internet: RN-CONT-01).
export default function Home() {
  return (
    <div className="home">
      <a className="skip" href="#lista">
        pular para a lista de espera
      </a>

      <div className="wrap">
        <header className="bar">
          <a className="brand" href="/">
            <span aria-hidden="true">
              <Logo />
            </span>
            fila saúde
          </a>
          <nav aria-label="principal">
            <a href="#como">como funciona</a>
            <a href="#unidade">na unidade</a>
            <a href="#paciente">sou paciente</a>
          </nav>
          <a className="ds-btn ds-btn-primary ds-btn-compact" href="#lista">
            entrar na lista de espera
          </a>
        </header>
      </div>

      <main className="wrap hero">
        <p className="for kick">Para secretarias municipais de saúde e direções de unidade.</p>
        <h1>
          o paciente espera em casa.
          <br /> a unidade chama na hora certa.
        </h1>
        <p className="say">
          Ele pega a senha pelo celular e recebe o aviso para vir quando a vez chega perto. Na unidade, a TV da sala
          chama pela senha.
        </p>
        <div className="cta-row" id="hero-cta">
          <a className="ds-btn ds-btn-primary ds-btn-default" href="#lista">
            entrar na lista de espera
          </a>
          <a className="ds-btn ds-btn-secondary ds-btn-default" href="#como">
            ver o antes e depois
          </a>
        </div>
        <div className="pills hero-pills">
          <span>
            <Check />
            app grátis para o paciente
          </span>
          <span>
            <Check />
            código aberto
          </span>
          <span>
            <Check />
            roda na TV que a unidade já tem
          </span>
        </div>
        <p className="for pat">
          <a href="#paciente">é paciente? veja o que muda para você</a>
        </p>
        <Tv />
      </main>

      <section className="page" id="como" aria-labelledby="como-h">
        <div className="wrap">
          <h2 className="h2" id="como-h">
            a mesma manhã, com e sem a fila
          </h2>
          <p className="lede">
            A Maria precisa de consulta médica. A vez dela chega na mesma hora nos dois casos; muda onde ela passa a
            espera.
          </p>
          <div className="days">
            <div className="day">
              <h3>sem a fila saúde</h3>
              <ol className="num">
                <li>
                  <b>7h00</b>
                  <span>chega quando a unidade abre e pega a senha no balcão</span>
                </li>
                <li>
                  <b>7h05</b>
                  <span>espera na sala, sem saber quanto falta</span>
                </li>
                <li>
                  <b>9h50</b>
                  <span>é chamada para o Consultório 2</span>
                </li>
              </ol>
              <p className="total">
                <b className="num">2h50</b>esperando na unidade
              </p>
            </div>
            <div className="day with">
              <h3>com a fila saúde</h3>
              <ol className="num">
                <li>
                  <b>7h05</b>
                  <span>
                    de casa, entra na fila pelo app e recebe a senha <span className="nw">C-012</span>
                  </span>
                </li>
                <li>
                  <b>9h20</b>
                  <span>
                    recebe o aviso <em>venha agora: chegue até 9h50</em>
                  </span>
                </li>
                <li>
                  <b>9h38</b>
                  <span>chega e lê o QR da entrada</span>
                </li>
                <li>
                  <b>9h50</b>
                  <span>
                    a TV e o celular chamam <span className="nw">C-012</span> para o Consultório 2
                  </span>
                </li>
              </ol>
              <p className="total">
                <b className="num">12 min</b>esperando na unidade
              </p>
            </div>
          </div>
          <p className="rule">
            Horários de exemplo, para mostrar o caminho. O aviso sai quando a vez fica mais perto que o prazo de chegada
            da unidade (30 minutos, se ela não mudar).
          </p>
        </div>
      </section>

      <section className="page bench" id="unidade" aria-labelledby="unidade-h">
        <div className="wrap">
          <h2 className="h2" id="unidade-h">
            o que muda na unidade
          </h2>
          <p className="lede">
            A equipe segue atendendo como atende. A fila anda pelo celular, e a sala de espera fica mais vazia.
          </p>
          <div className="strip">
            <div className="stub">
              <h3>a TV chama pela senha</h3>
              <p>Só a senha e a sala, nunca o nome. Roda no navegador da TV que a unidade já tem.</p>
            </div>
            <div className="stub">
              <h3>quem não tem celular entra pelo balcão</h3>
              <p>A recepção inclui a pessoa na fila e entrega a senha em papel.</p>
            </div>
            <div className="stub">
              <h3>urgência confirmada passa na frente</h3>
              <p>A equipe confirma a urgência, e a fila respeita as prioridades da lei.</p>
            </div>
            <div className="stub">
              <h3>sem internet, a fila não para</h3>
              <p>A recepção segue chamando pela lista do dia, impressa na abertura.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="page" aria-labelledby="cidade-h">
        <div className="wrap plan">
          <div>
            <h2 className="h2" id="cidade-h">
              como a sua cidade entra
            </h2>
            <ol className="steps">
              <li>
                <span className="k">1º</span>
                <div>
                  <b>entra na lista de espera</b>
                  <span>Leva um minuto. A gente chama as cidades por ordem de chegada.</span>
                </div>
              </li>
              <li>
                <span className="k">2º</span>
                <div>
                  <b>uma conversa de 30 minutos</b>
                  <span>Você conta quais unidades têm mais espera. A gente mostra o sistema rodando.</span>
                </div>
              </li>
              <li>
                <span className="k">3º</span>
                <div>
                  <b>a gente implanta e fica no primeiro dia</b>
                  <span>Cadastro feito por nós, em cada unidade, com a equipe começando ao nosso lado.</span>
                </div>
              </li>
            </ol>
            <div className="pills">
              <span>
                <Check />
                app grátis para o paciente
              </span>
              <span>
                <Check />
                código aberto: dá para conferir como a fila decide
              </span>
            </div>
          </div>
          <div className="lino">
            <p className="bubble">eu vou junto no primeiro dia.</p>
            {/* O Dr. Lino só sobre fundo branco (o jaleco é transparente). */}
            <div
              aria-hidden="true"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG fixo do pacote de design.
              dangerouslySetInnerHTML={{ __html: LINO_SVG }}
            />
          </div>
        </div>
      </section>

      <section className="join" id="lista" aria-labelledby="lista-h">
        <div className="wrap join-grid">
          <div>
            <h2 id="lista-h">entre na lista de espera</h2>
            <p className="say">
              Para quem decide pela saúde do município: secretaria de saúde, coordenação da atenção básica ou direção de
              unidade.
            </p>
            <ul>
              <li>
                <Check />
                sem compromisso de contratar
              </li>
              <li>
                <Check />a gente responde pelo e-mail que você deixar
              </li>
            </ul>
          </div>
          <WaitlistForm action={`${ORIGINS.api}/v1/site-waitlist`} />
        </div>
      </section>

      <section className="patient" id="paciente" aria-labelledby="paciente-h">
        <div className="wrap">
          <div>
            <h2 className="h2" id="paciente-h">
              é paciente?
            </h2>
            <p>
              O app é grátis e funciona nas unidades das cidades que usam a Fila Saúde. Se a sua ainda não usa, conte
              para a secretaria de saúde: é ela quem traz a fila para a cidade.
            </p>
            <p className="more-note">O app fica disponível quando a sua cidade começa a usar.</p>
          </div>
          <div className="push-wrap" aria-hidden="true">
            <div className="push">
              <div className="push-top">
                <span className="push-app">
                  <Logo />
                  fila saúde
                </span>
                <span>agora</span>
              </div>
              <b>venha agora</b>
              <p>Faltam cerca de 20 min. Chegue até 9h50 e leia o QR da entrada.</p>
            </div>
          </div>
        </div>
      </section>

      <MobileBar />

      <footer>
        <div className="wrap">
          <span>Fila Saúde, código aberto e feito para o SUS.</span>
          <nav aria-label="rodapé">
            <a href="#como">como funciona</a>
            <a href="#lista">lista de espera</a>
            <a href="/docs">docs</a>
            <a href={REPOSITORY_URL}>GitHub</a>
          </nav>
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
