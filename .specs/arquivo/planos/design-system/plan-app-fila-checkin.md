# App: a tela da fila (A + C) e o "cheguei na unidade" — plano de execução

**Goal:** construir o desenho aprovado em 2026-11-26: na tela da fila, o caminho do dia com o bilhete da aba "hoje" no meio; no check-in, a câmera com cantos de mira e três resultados com o Dr. Lino que mostram o bilhete ou o que falta. **Spec:** [app-fila-checkin.md](../../../features/design-system/app-fila-checkin.md). **Protótipo:** [artifact](https://claude.ai/artifact/DZCRuxcb8XaDhfBPojUs4V). **Branch:** `feat/app-ui-review` (revisão de UI do app, item 3 do STATE).

## O que você decidiu

- 2026-11-26: "A + C" para a fila; no check-in, a proposta única com a revisão 3 (fundo cinza-claro, cartões com borda e relevo, títulos curtos).
- 2026-12-13: "pode seguir" (construir o desenho aprovado).

## Global Constraints

- TDD na lógica nova, em `apps/mobile/src/lib` (teste em `apps/mobile/test`); na API, teste de integração.
- Botões só do kit (`src/components/ui.tsx`); nenhum `<Pressable` fora dele. Dr. Lino só sobre branco ou o cinza-claro da aba "hoje".
- Nomes com `properName`/`firstName`; textos em minúsculas; sem supor o gênero ("para Ana Souza", "foto de Ana Souza").

## Review Focus

1. **O caminho do dia** em todas as situações (antes da fila, em casa, na unidade, triagem, consulta depois da triagem, vez, perdeu a vez, concluído, cancelado). → Task 2, testes de `dayPath`.
2. **O botão do rodapé**: em casa "cheguei: ler o QR"; na recepção "ler o QR de novo"; na unidade, nenhum ("vou sair um pouco" vai para o "⋯"). → Task 2, `queueFooter`.
3. **Check-in com várias pessoas da conta** (uma presente, outra com pendência): a tela da recepção lista só quem tem pendência. → Task 2, `checkInView`.
4. **Senha de outra unidade**: só quando a conta tem senha hoje em outra unidade; sem nenhuma, a tela diz "nenhuma senha aqui agora". → Task 2.

---

### Task 1: API — a unidade de cada inscrição (`unitId` em `myEntrySchema`)

- [x] Teste vermelho (integração, `tests/integration/v1/municipalities/app.test.ts`): `/mine` traz `unitId` da unidade do serviço.
- [x] `packages/schemas/queue.ts`: `unitId: z.uuid()`; `infra/queue/app.ts` (`mine`): `unitId: u.id`. `npm run docs:openapi`.

### Task 2: app — a lógica pura (`src/lib/queue.ts`, `src/lib/check-in.ts`)

**Interfaces:**
- `dayPath(en, sit): { done: string[]; next: { title: string; detail: string }[] }` — no lugar de `queueSteps`: as etapas feitas ("inscrição feita", "triagem feita") e as próximas ("atendimento: quando chamarem a senha na TV"; com triagem, "consulta: depois da triagem").
- `ticketBand(en, sit): { text: string; tone: "blue" | "green" | "yellow" | "red" | "gray"; icon: "home" | "unit" | … }` — a faixa do bilhete na tela da fila ("na fila da triagem" na triagem em casa; verde na unidade).
- `queueFooter(en, sit): "qr" | "qr_again" | null`.
- `checkInView(results, mine, qrUnit)` — o que a tela mostra depois de ler o QR: `arrived` (as entradas presentes), `reception` (quem passa na recepção e o que levar), `other_unit` (a senha de hoje em outra unidade) ou `none`.

- [x] Testes vermelhos; implementar; apagar o que ficou sem uso (`queueSteps`, `checkInText`).

### Task 3: app — a tela da fila (`src/app/fila/[entryId].tsx`, `src/components/care.tsx`)

- [x] Topo: título e uma linha ("UBS Centro, para Ana Souza"). O caminho: ✓ das feitas, o bilhete ligado pelo trilho azul (faixa com "⋯", "SUA SENHA", a senha, os quadros de posição e tempo), as próximas com círculo tracejado. O Dr. Lino com `nextStep`. A linha curta dos avisos desligados. O "⋯" abre `TicketCardOptions` sem "ver o caminho do dia". Rodapé de `queueFooter`.
- [x] `tsc`, `biome`, `npm run test:mobile`; olhar no navegador.

### Task 4: app — o check-in (`src/app/check-in.tsx`)

- [x] Lendo o QR: barra do topo escura com "cheguei na unidade", título, subtítulo, moldura com cantos de mira, "não consigo ler o QR" abre a ajuda.
- [x] Resultados no cinza-claro com o Dr. Lino: chegou (bilhete verde e pílula de posição), passe na recepção ("leve para mostrar"), senha de outra unidade (a linha leva à página da unidade certa), nenhuma senha, erro.
- [x] `tsc`, `biome`, `npm run test:mobile`; olhar no navegador.

### Task 5: arremate

- [x] `app-fila-checkin.md` com o que mudou na execução; `STATE.md`; `specs:check`; arquivar este plano em `.specs/arquivo/planos/design-system/`.

## Decidido na execução

- **A unidade de cada inscrição na API** (`unitId` em `/mine`): sem ela, "sua senha não é desta unidade" não sabe levar até a unidade certa; comparar pelo nome seria frágil.
- **A faixa verde usa o verde da chamada** (`COLOR.call`), um tom mais escuro que o do protótipo: o branco sobre o verde do protótipo não tem contraste suficiente.
- **Depois da triagem, "consulta: depois da triagem"**, sem o "cerca de 1 h": a API não estima o tempo da etapa seguinte.
- **"não consigo ler o QR" é o botão branco do kit**: o botão de texto é azul-escuro e some no fundo escuro.
- **"na dúvida, fale com a recepção" é uma frase, não um botão**: não há nada para abrir.
- **Várias pessoas da conta:** na recepção, o cartão lista o documento de cada pessoa com pendência e as senhas, mais "os outros já entraram na fila."; no "chegou", um bilhete por pessoa. "ver minha fila" abre a fila quando é uma só, senão a aba "hoje".
- **QR lido depois de chamado:** "já é a sua vez!" e "vá para a sala que aparece na TV.". **Sem senha em lugar nenhum hoje:** "nenhuma senha aqui agora".
- **Com a data marcada à espera de resposta**, o rodapé da tela da fila é "vou, confirmar", como no bilhete da aba "hoje".
- **O `Screen` ganhou `seamless`** (topo e rodapé na cor da tela, sem as linhas), para a câmera escura e os resultados no cinza-claro; as outras telas não mudam.
- **As tasks 2 a 4 saíram num commit só**: a lógica nova trocou funções que as duas telas usavam, e cada commit precisa compilar.
- **Limite que já existia:** a API recusa o QR de uma unidade sem sessão aberta ("QR vencido"), então "sua senha não é desta unidade" só aparece quando a outra unidade tem sessão aberta.
