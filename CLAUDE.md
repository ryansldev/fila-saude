# Fila Saúde — guia para a IA

Central de filas para o atendimento público (UBS, policlínicas): o paciente espera em casa e a unidade chama na hora certa. Leia este arquivo primeiro; depois `.specs/STATE.md` (onde estamos) e `.specs/constitution.md` (princípios).

## Mapa

- `apps/api` — Fastify + Drizzle, Postgres multi-tenant (um banco por município). Rotas em `routes/v1/...`, regras de infra em `infra/`.
- `apps/painel` — Next 16 (equipe, estação, TV em `/tv`, QR do paciente em `/qr-paciente`). **Leia `node_modules/next/dist/docs/` antes de criar rota ou layout** (ver `apps/painel/AGENTS.md`).
- `apps/mobile` — app do paciente, Expo + Expo Router. **Não confie na memória sobre o Expo** (ver `apps/mobile/AGENTS.md`).
- `packages/domain` — regras puras (fila, chamada, triagem, contratos de estado).
- `packages/schemas` — zod compartilhado entre API, painel e app.
- `packages/design` — tokens, botões e o Dr. Lino (mascote) para painel e app.

## Comandos

- `npm run dev` (API :3333 e painel em `http://exemplo.localhost:3000`, senha `exemplo123`); `npm run dev:seed` recria os dados de exemplo; `npm run dev:mobile` (Metro para o build de desenvolvimento, `eas build --profile development --platform android`; `dev:mobile:go` para o Expo Go, que no Android não recebe push remoto). O `apps/mobile/google-services.json` fica fora do git: cada um usa o do seu Firebase; sem ele o app roda sem push.
- Testes: `npm test` (API; **pede o Docker Desktop**: `systemctl --user start docker-desktop`), `npm run test:domain`, `test:painel`, `test:mobile`, `test:design`, `test:web`, e `npm -w @fila-saude/schemas run test`.
- `npm run lint`; `npm run specs:check` (IDs, decisões, tabelas geradas); `npm run specs:gen` (tabelas das specs a partir de `packages/domain`); `npm run specs:proofs -- <RN, grupo, capacidade ou plano>` (qual teste prova cada regra); `npm run design:gen` (o `tokens.css` do painel); `npm run docs:openapi` (um `apps/api/openapi/v{n}.json` por versão da API, a referência; rode ao mudar uma rota).

## Regras

- **TDD sempre**: o teste falha antes do código. No app, só funções puras têm teste (`src/lib`). Por isso, **regra visível** (filtrar, ordenar, contar, decidir estado) fica onde os testes alcançam (`packages/domain`, API, `lib/`), nunca só num componente.
- **Antes de pedir a aprovação de um desenho ou plano**: a skill `fechar-desenho` (requisitos implícitos, cada frase do pedido com destino, estados e botões de cada tela, protótipo aprovado como contrato, tasks com "pronto quando", testes e portão). Plano com mais de ~8 tasks: ofereça a skill `executar-em-lotes` (um subagente novo por lote de ~7 tasks, em sequência); só com o seu sim.
- **Sem code review por task**: cada task fecha com a skill `fechar-task` (portão de testes e lint verde e a revisão própria pela lista) e vira **um commit só dela** (o código e os testes da task, mais a marca de feita no plano; nunca duas tasks num commit, nada fora da task). Nenhum teste é enfraquecido ou pulado; teste que parece errado, pare e pergunte.
- **Verificar contra a spec ao fim de cada fatia ou feature**: a skill `verificar-spec` (um verificador novo, que não escreveu o código, confere item por item o que o plano, as RN e o design pediram e se os testes provam isso; uma rodada de correção só, o resto vai para o usuário). O teste que prova uma regra leva o ID no título (`it("RN-EST-01: …")`).
- **Ao retomar, a evidência manda**: o `STATE.md` e o plano são o que se esperava; confira com `git status` e `git log` antes de seguir. Mudança local que nenhum dos dois explica: pare e pergunte, nunca descarte.
- **Design system**: todo botão vem do kit. Painel: `components/ui/` (nenhum `<button>` fora dele, sem `variant=`/`size=`). App: `src/components/ui.tsx` (nenhum `<Pressable` fora dele). Os testes `design-system.test.ts` travam isso. Protótipos também usam as classes reais (`.ds-btn-*`).
- **Evite "Info · Info · Info"**: em geral, várias informações viram pílulas, ícones ou cartões. Há exceções, quando o "·" é o melhor (ex.: Agendamento, "Odontologia · 3", "Ana Souza · 68 anos"); o que o design aprovado da tela decidiu vale, e o review não aponta isso como erro.
- O painel é estilo iFood (relevo leve); o app, estilo Duolingo (minúsculas, relevo). O **Dr. Lino** fica sobre fundo branco ou o cinza-claro da aba "hoje" (o jaleco é transparente), sem caixa branca visível em volta; nunca em fundo colorido ou escuro. **Nomes de pessoas** sempre com a primeira letra maiúscula (`properName`/`firstName` em `packages/domain/src/names.ts`, usados no app, no painel e na API), mesmo no app em minúsculas.
- Textos para o usuário em português do Brasil; código (nomes, campos da API e do banco) em inglês pela tabela de [nomes no código](.specs/specs/nomes-no-codigo.md); commits em inglês (Conventional Commits, título até 100 caracteres, minúsculas) e **sempre com um corpo detalhado**: o que mudou, por quê e o que fica de fora, em itens curtos. O hook `commit-msg` (commitlint) recusa o que foge disso; nunca `--no-verify`.
- **Perguntas só no desenho, nunca depois** (como a fase de discussão da tlc-spec-driven): antes de executar, toda decisão de produto em aberto (regra de negócio, texto, limite, escopo) vai ao usuário: junte todas e pergunte **uma por vez**, cada uma com uma cena de cada caminho, o desenho das opções e uma recomendação. Só depois das respostas o plano é aprovado e executado. As respostas entram no plano em "O que você decidiu", com as palavras dele; "você decide" só vale dito por ele, e fica escrito assim.
  - **Não é pergunta:** comportamento com padrão conhecido (formulário de cadastro x edição, campo que preenche o outro, cores de aberto e fechado…). Siga o padrão.
  - **Depois de começar a implementar, não se pergunta.** O que aparecer na execução se resolve pelo padrão de mercado ou pelo espírito do que ele já decidiu, fica escrito no plano em "Decidido na execução" e vai no relatório do fim, para ele revisar se quiser. Só pare se for impossível seguir sem ele (contradiz uma decisão aprovada ou muda o escopo).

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
7. Antes de dizer que terminou: cada task fechada pelo `fechar-task`, a fatia verificada contra a spec e `git status` sem arquivo solto.
