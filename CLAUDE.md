# Fila Saúde — guia para a IA

Central de filas para o atendimento público (UBS, policlínicas): o paciente espera em casa e a unidade chama na hora certa. Leia este arquivo primeiro; depois `.specs/STATE.md` (onde estamos) e `.specs/constitution.md` (princípios).

## Mapa

- `apps/api` — Fastify + Drizzle, Postgres multi-tenant (um banco por município). Rotas em `routes/v1/...`, regras de infra em `infra/`.
- `apps/painel` — Next 16 (equipe, estação, TV em `/tv`, QR do paciente em `/qr-paciente`). **Leia `node_modules/next/dist/docs/` antes de criar rota ou layout** (ver `apps/painel/AGENTS.md`).
- `apps/mobile` — app do paciente, Expo + Expo Router. **Não confie na memória sobre o Expo** (ver `apps/mobile/AGENTS.md`).
- `packages/domain` — regras puras (fila, chamada, triagem, contratos de estado).
- `packages/schemas` — zod compartilhado entre API, painel e app.
- `packages/design` — tokens (app e web, com o `web.css` gerado), o botão do app e o Dr. Lino (mascote).
- `packages/ui` — o kit da web (shadcn customizado, AD-103): painel, TV, site, docs e vitrine.

## Comandos

- `npm run dev` (API :3333 e painel em `http://exemplo.localhost:3000`, senha `exemplo123`); `npm run dev:seed` recria os dados de exemplo; `npm run dev:mobile` (Metro para o build de desenvolvimento, `eas build --profile development --platform android`; `dev:mobile:go` para o Expo Go, que no Android não recebe push remoto). O `apps/mobile/google-services.json` fica fora do git: cada um usa o do seu Firebase; sem ele o app roda sem push.
- Testes: `npm test` (API; **pede o Docker Desktop**: `systemctl --user start docker-desktop`), `npm run test:domain`, `test:painel`, `test:mobile`, `test:design`, `test:web`, `test:ui`, e `npm -w @fila-saude/schemas run test`.
- `npm run lint`; `npm run specs:check` (IDs, decisões, tabelas geradas); `npm run specs:gen` (tabelas das specs a partir de `packages/domain`); `npm run design:gen` (o `web.css`, tema do kit da web); `npm run docs:openapi` (um `apps/api/openapi/v{n}.json` por versão da API, a referência; rode ao mudar uma rota).

## Regras

- **TDD no back** (AD-098): no domínio (`packages/domain`, `packages/schemas`) e na API, o teste falha antes do código. **No front (painel, app, site), sem TDD**: a **regra visível** (filtrar, ordenar, contar, decidir estado) continua fora dos componentes, em `lib/` (no app, `src/lib`), com teste escrito junto do código; tela e componente não precisam de teste próprio.
- **Fluxo do gstack** (AD-099): uma branch por feature, saída da `main`, até a feature ficar pronta; no fim `/review`, `/qa` e `/gstack-ship`, numa PR só (squash, CI obrigatório; o título da PR vira o commit, em inglês). O plano pode dividir a feature em partes, mas elas não viram PRs separadas. Sem feature flag por enquanto: o que não está pronto fica na branch.
- Nenhum teste é enfraquecido ou pulado; teste que parece errado, pare e pergunte.
- **Design system**: todo componente de UI vem do kit. Painel, TV, site, docs e vitrine: o pacote `packages/ui` (`@fila-saude/ui`, AD-103), vitrine em `/design-system` do `apps/web` (só em dev); nenhum `<button>` nem `components/ui/` nos apps. App: `src/components/ui.tsx` (nenhum `<Pressable` fora dele). Os testes `design-system.test.ts` travam isso. Protótipos também usam o kit.
- **Evite "Info · Info · Info"**: em geral, várias informações viram pílulas, ícones ou cartões. Há exceções, quando o "·" é o melhor (ex.: Agendamento, "Odontologia · 3", "Ana Souza · 68 anos"); o que o design aprovado da tela decidiu vale, e o review não aponta isso como erro.
- O painel, a TV e o site seguem a direção sóbria do kit da web (AD-104: borda fina, cor forte só na ação); o app, estilo Duolingo (minúsculas, relevo). O **Dr. Lino** fica sobre fundo branco ou o cinza-claro da aba "hoje" (o jaleco é transparente), sem caixa branca visível em volta; nunca em fundo colorido ou escuro. **Nomes de pessoas** sempre com a primeira letra maiúscula (`properName`/`firstName` em `packages/domain/src/names.ts`, usados no app, no painel e na API), mesmo no app em minúsculas.
- Textos para o usuário em português do Brasil; código (nomes, campos da API e do banco) em inglês pela tabela de [nomes no código](.specs/specs/nomes-no-codigo.md); commits em inglês (Conventional Commits, título até 100 caracteres, minúsculas) e **sempre com um corpo detalhado**: o que mudou, por quê e o que fica de fora, em itens curtos. O hook `commit-msg` (commitlint) recusa o que foge disso; nunca `--no-verify`.
- **A IA decide com critério e conta no fim** (AD-092): pergunte só o que define o produto (regra de negócio, texto importante, escopo), **tudo de uma vez, no começo**, cada item com a cena de cada caminho e a recomendação; protótipo só quando a pergunta é visual. Em feature que muda o modelo, a conversa do desenho pode seguir uma pergunta por vez. As respostas entram no plano em "O que você decidiu", com as palavras dele.
  - **Não é pergunta:** comportamento com padrão conhecido (formulário de cadastro x edição, campo que preenche o outro, cores de aberto e fechado…). Siga o padrão.
  - **Depois de começar a implementar, não se pergunta.** Decida pelo padrão de mercado ou pelo espírito do que ele já decidiu e siga. Cada decisão entra numa lista curta, "Decidi sem perguntar", no relatório da entrega (e no plano, em "Decidido na execução"), para ele revisar ali mesmo; nada vai para arquivo à parte. Só pare se for impossível seguir (contradiz uma decisão aprovada ou muda o escopo).

## Onde fica cada coisa nas specs

- `.specs/specs/<capacidade>/spec.md` — as regras de hoje (RN-…), uma fonte por fato.
- `.specs/decisions.md` — decisões aprovadas (AD-…) e o porquê.
- `.specs/features/<feature>/` — o que está vivo: spec, design de cada tela, `roteiro-v01.md` (o que clicar), o plano em curso (com "O que você decidiu"). O `decisoes-para-revisar.md` da mvp-filas está congelado: só histórico.
- `.specs/arquivo/` — planos já executados. Só para consulta; não é guia.

## Limpeza: sempre deixar o repositório sem lixo

Faz parte de terminar qualquer tarefa, no mesmo commit:

1. **Plano executado vai para `.specs/arquivo/planos/<feature>/`**, com os links acertados e o `npm run specs:check` limpo.
2. **`.specs/STATE.md` é curto** (até ~30 linhas): onde estamos, o que espera o usuário e o próximo passo. Nada de diário; o histórico está no `git log`. Ao terminar algo, **troque** a linha, não acrescente um parágrafo.
3. **Código sem uso sai**: componente, função, import ou arquivo que ficou órfão é apagado junto com a mudança.
4. **Temporários nunca no repositório**: prints, scripts de teste e rascunhos ficam no scratchpad da sessão.
5. **`.superpowers/`** (fora do git): ao terminar um plano, apague `.superpowers/sdd/<plano>/`; protótipos de `brainstorm/` de telas já construídas são apagados.
6. **Decisão do usuário que vale além do plano** (muda uma regra ou um padrão) entra em `decisions.md` como AD.
7. Antes de dizer que terminou: `git status` sem arquivo solto.
