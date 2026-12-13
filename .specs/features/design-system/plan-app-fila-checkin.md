# App: a tela da fila (A + C) e o "cheguei na unidade" — plano de execução

**Goal:** construir o desenho aprovado em 2026-11-26: na tela da fila, o caminho do dia com o bilhete da aba "hoje" no meio; no check-in, a câmera com cantos de mira e três resultados com o Dr. Lino que mostram o bilhete ou o que falta. **Spec:** [app-fila-checkin.md](app-fila-checkin.md). **Protótipo:** [artifact](https://claude.ai/artifact/DZCRuxcb8XaDhfBPojUs4V). **Branch:** `feat/app-ui-review` (revisão de UI do app, item 3 do STATE).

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

- [ ] Teste vermelho (integração, `tests/integration/v1/municipalities/app.test.ts`): `/mine` traz `unitId` da unidade do serviço.
- [ ] `packages/schemas/queue.ts`: `unitId: z.uuid()`; `infra/queue/app.ts` (`mine`): `unitId: u.id`. `npm run docs:openapi`.

### Task 2: app — a lógica pura (`src/lib/queue.ts`, `src/lib/check-in.ts`)

**Interfaces:**
- `dayPath(en, sit): { done: string[]; next: { title: string; detail: string }[] }` — no lugar de `queueSteps`: as etapas feitas ("inscrição feita", "triagem feita") e as próximas ("atendimento: quando chamarem a senha na TV"; com triagem, "consulta: depois da triagem").
- `ticketBand(en, sit): { text: string; tone: "blue" | "green" | "yellow" | "red" | "gray"; icon: "home" | "unit" | … }` — a faixa do bilhete na tela da fila ("na fila da triagem" na triagem em casa; verde na unidade).
- `queueFooter(en, sit): "qr" | "qr_again" | null`.
- `checkInView(results, mine, qrUnit)` — o que a tela mostra depois de ler o QR: `arrived` (as entradas presentes), `reception` (quem passa na recepção e o que levar), `other_unit` (a senha de hoje em outra unidade) ou `none`.

- [ ] Testes vermelhos; implementar; apagar o que ficou sem uso (`queueSteps`, `checkInText`).

### Task 3: app — a tela da fila (`src/app/fila/[entryId].tsx`, `src/components/care.tsx`)

- [ ] Topo: título e uma linha ("UBS Centro, para Ana Souza"). O caminho: ✓ das feitas, o bilhete ligado pelo trilho azul (faixa com "⋯", "SUA SENHA", a senha, os quadros de posição e tempo), as próximas com círculo tracejado. O Dr. Lino com `nextStep`. A linha curta dos avisos desligados. O "⋯" abre `TicketCardOptions` sem "ver o caminho do dia". Rodapé de `queueFooter`.
- [ ] `tsc`, `biome`, `npm run test:mobile`; olhar no navegador.

### Task 4: app — o check-in (`src/app/check-in.tsx`)

- [ ] Lendo o QR: barra do topo escura com "cheguei na unidade", título, subtítulo, moldura com cantos de mira, "não consigo ler o QR" abre a ajuda.
- [ ] Resultados no cinza-claro com o Dr. Lino: chegou (bilhete verde e pílula de posição), passe na recepção ("leve para mostrar"), senha de outra unidade (a linha leva à página da unidade certa), nenhuma senha, erro.
- [ ] `tsc`, `biome`, `npm run test:mobile`; olhar no navegador.

### Task 5: arremate

- [ ] `app-fila-checkin.md` com o que mudou na execução; `STATE.md`; `specs:check`; arquivar este plano em `.specs/arquivo/planos/design-system/`.

## Decidido na execução

(preenchido durante a execução)
