# Plano: salas genéricas (AD-085, AD-086)

> Combinado na conversa de 2026-12-03 e 2026-12-04, na branch `feat/rooms` (uma branch só, uma PR para a `main` no fim). Telas aprovadas: [criar a fila](../design-system/painel-fila.md), [abrir a sessão](../design-system/painel-sessao.md), [escolher a sala](../design-system/estacao-sala.md) e [finalizar encaminhando](../design-system/estacao-encaminhar.md). Sem produção, não há dado real para migrar: o modelo troca de uma vez e o `npm run dev:seed` é refeito.

## Por quê

Hoje a fila tem duas etapas fixas no código, **triagem** e **atendimento**. A estação nasce presa a uma etapa e a serviços, e o serviço diz se "pede triagem". Curativo, vacina, coleta, acolhimento do técnico e triagem sem classificação não cabem sem mexer no código. Com as salas genéricas (AD-085), tudo isso vira configuração. E hoje qualquer perfil que chama na unidade opera qualquer estação dela (AD-086).

## O que você decidiu

O detalhe está na [AD-085](../../decisions.md) e na [AD-086](../../decisions.md). Em resumo:

- **Fila** (da unidade):
  - nome, descrição, letra da senha e tempo médio;
  - **por onde se entra** (app, app com requisição, balcão, regulação, encaminhamento), com o prazo de cada canal. Só encaminhamento faz uma fila interna; só regulação faz uma fila só por regulação;
  - **classificação de risco** (só enfermeiro) ou **quem atende** (as ocupações);
  - **para onde manda** (os destinos e o mais comum), ou o atendimento termina ali.
- **Sala:** só o nome. O que ela chama vem da sessão daquela hora.
- **Sessão:**
  - abre o caminho inteiro de uma fila de entrada (a Triagem abre junto a Consulta clínica), com as salas de cada fila e as faixas de horário;
  - as vagas são por canal, em números;
  - a vaga pelo app é por **inscrição direta** ou **lista de espera**;
  - cada fila tem no máximo uma abertura por vez na unidade, e uma sala chama de uma fila só por vez.
- **Estação:**
  - escolhe a sala (lista por disponibilidade, busca, no máximo 12 por grupo, confirmação no 1º acesso do dia);
  - **só quem está na sala opera a sala**;
  - assumir só a sala livre, fora de pausa e parada há 30 min, no máximo 3 por hora.
- **Finalizar:**
  - na fila que encaminha, escolhe o destino (a mais comum marcada) ou **não encaminha**;
  - o destino pode ser do mesmo caminho ou de outra sessão aberta (transferência: a senha fica, ocupa uma vaga, lotado vai para a reserva, a que ainda vai abrir deixa a pessoa marcada).
- **Risco:**
  - toda fila ordena pela cor e pela prioridade legal;
  - quem chega com cor numa fila que classifica entra ordenado por ela, e a enfermeira confirma ou muda;
  - sai o estado "acolhida" (AD-061).
- **Senha:**
  - o prefixo é da fila de entrada;
  - o número continua no dia (a sessão da tarde segue a da manhã).

## O modelo novo

Os nomes no código (você, 2026-12-04), a entrar na [tabela](../../specs/nomes-no-codigo.md) na fatia que faz a troca. **A fila é para entrar numa sala; o dia de atendimento não é uma fila, é a sessão.**

| No produto | Hoje | Proposta |
| --- | --- | --- |
| fila (para entrar na Triagem, no consultório…) | `service` | `queue` |
| o dia da sessão (quem espera, quem foi chamado) | `sessionDay` e `dayQueue` ("fila do dia") | só `sessionDay`; sai `dayQueue` |
| a pessoa esperando numa fila | `queueItem` | `queueItem` (fica), com a fila em que está |
| tela "Fila do dia" do painel | "Fila do dia" | **"Atendimentos do dia"** |
| sala | `station` (com `stage` e serviços) | `room` (só o nome); a tela continua "Estação" |
| quem está na sala | não existe | `roomOccupant` (pessoa, desde, última ação) |
| canal de entrada | `mode` (`direct`, `referral`, `regulated`) | `channel` (`app`, `app_referral`, `desk`, `regulation`, `forward`) |
| caminho da sessão | `requiresTriage` | `path`: as filas da sessão, com as salas de cada uma |
| em que fila do caminho a pessoa está | `stage` (`triage`, `care`) | `queueId` no item |
| fila que classifica | `stage === "triage"` | `classifiesRisk` |
| sessão pública / privada | `visibility` (`public`, `private`) | `appAccess` (`direct_signup`, `waiting_list`) |
| transferência | não existe | `transfer` (o item sai de um dia de sessão e entra em outro, com a senha) |

## Fatias (TDD em cada uma, ponta a ponta)

1. **O caminho no domínio, sem mudar o comportamento.**
   - `stage` vira a fila do caminho em que o item está.
   - A triagem de hoje vira um caminho de duas filas: Triagem, que classifica, e Consulta clínica.
   - Ordem, chamada, estimativa, pausa, encerramento e queda passam a olhar a fila, não a etapa.
   - Os testes do domínio de hoje continuam passando, reescritos com os nomes novos.
   - Sai o "acolhida".
   - **Feita:**
     - o dia da sessão tem o caminho (`path`): cada fila diz se classifica, para onde manda e o tempo inicial;
     - o item, a chamada, o "venha agora" e a estação dizem a fila (`queueId`);
     - fechar a última sala da fila de entrada fecha a entrada, e a das outras encerra a sessão;
     - até a fatia 2, a API traduz o banco de hoje: serviço com triagem vira as filas `triage` → `care`. As respostas ainda dizem a etapa;
     - **provisório até a fatia 2:** sem o acolhimento, o técnico não chama em nenhuma estação. Volta a chamar nas filas que o aceitarem.
2. **Fila configurável.** `service` vira `queue` em tudo: banco, rotas (`/services` vira `/queues`), documentação pública da API, painel e app; sai `dayQueue`; a tela "Fila do dia" vira "Atendimentos do dia".
   - A fila ganha:
     - os canais com prazo;
     - `classifiesRisk`;
     - as ocupações que atendem (fila que classifica: só enfermeiro, RN-PERF-05);
     - os destinos e o mais comum;
     - o tempo médio.
   - Saem `requiresTriage`, `mode` e os dois tempos médios.
   - Rotas e validação no `packages/schemas`; no painel, a tela [criar a fila](../design-system/painel-fila.md), com editar e duplicar; o seed com Triagem, Consulta clínica, Curativo e Vacina.
3. **Salas.**
   - `station` vira `room`: só o nome, sem etapa nem serviços.
   - No painel, a lista de salas (criar, renomear, arquivar).
4. **Sessão com caminho.**
   - A sessão abre a fila de entrada e as internas do caminho, com as salas de cada uma e as vagas por canal, em números.
   - A vaga pelo app é por inscrição direta ou lista de espera.
   - Recusas: a fila já aberta no horário; a sala em duas filas.
   - No painel, a tela [abrir a sessão](../design-system/painel-sessao.md): passo a passo na primeira vez, resumo pronto depois.
   - A senha numerada no dia por fila de entrada.
5. **Estação: escolher a sala e quem a ocupa.**
   - A tela [escolher a sala](../design-system/estacao-sala.md).
   - `roomOccupant` com a última ação.
   - Todo comando (chamar, rechamar, pausar, fechar, finalizar) confere o ocupante.
   - Assumir com a trava da AD-086, com auditoria e o "não fui eu que saí".
   - A estação segue a sala quando a fila dela muda no dia.
6. **Finalizar encaminhando, no mesmo caminho.**
   - A tela [finalizar encaminhando](../design-system/estacao-encaminhar.md).
   - O destino é do mesmo caminho, ou "não encaminhar".
   - A cor herdada e a confirmação na fila que classifica, com auditoria.
   - No app, a previsão da fila atual e, encaminhada, a do destino; a pessoa entra presente, com o "vou sair".
   - **Verificada (2026-12-08):** fatias 1 a 6, com os ajustes do teste (SL28 a SL34, AD-087), em duas rodadas de verificador novo (AD-089): 7 achados na 1ª e 4 na 2ª, todos fechados em commits próprios; os riscos baixos (erro do agendamento que some com a linha, erro de Atendimentos ao trocar de sessão, corrida rara no logout) ficaram de fora. Roteiro "Salas e encaminhar" clicado por você, tudo certo; as telas contra o protótipo, no mesmo clique.
7. **Transferência para outra sessão.**
   - O destino é outra sessão aberta da unidade, com a mesma senha.
   - Ocupa uma vaga de lá; lotada, a pessoa vai para a reserva de lá.
   - Destino que ainda vai abrir: a pessoa fica marcada, entra remota quando abrir e recebe o "venha agora".
   - Destino encerrado: aparece apagado.
   - No app, a sessão de destino.
8. **Canais de entrada.** **Fora deste plano (você, 2026-12-09):** espera a D6 (regulação), para não refazer o canal da regulação sem saber o que a central do piloto usa. A limpeza (fatia 9) acontece sem ela.
   - A sobra de cada canal passa aos outros no prazo da fila.
   - A regulação vira canal (sai o modo regulado, RN-ENC-05).
   - Balcão e encaminhamento com a sua fatia; fatia lotada vai para a reserva.
   - A lista de espera e "uma entrada ativa" passam a ser por fila de entrada.
9. **Limpeza.**
   - Specs atualizadas (chamada, triagem, encaminhamento, estimativa, perfis e o modelo), com o `npm run specs:check` limpo.
   - O roteiro da v0.1 com as telas novas.
   - O `npm run docs:openapi`.
   - Este plano vai para `.specs/arquivo/planos/mvp-filas/`.
   - Os protótipos de `filas/` saem do `.superpowers/`.

## O que você decidiu sobre o plano (2026-12-04)

- **Nomes:** `queue` para a fila, `session` e `sessionDay` para o dia de atendimento; sai `dayQueue`; a tela vira "Atendimentos do dia".
- **Ordem do que falta (você, 2026-12-09, pela matriz de Eisenhower):** horário da unidade, encaminhar para fora (AD-088), revisão de UI do app só nas telas da demo, duas chamadas, a fatia 7 com a limpeza (fatia 9) numa branch nova, segurança, pré-cadastro; a fatia 8 espera a D6.
- **Tamanho:** as 9 fatias nesta branch, uma PR só. **Depois da fatia 6, paro para você testar** as salas e a estação na própria branch, antes da transferência e dos canais.

## Fora deste plano

- A fatia 6 do backlog (segurança): pentest simulado, teste de stress e os outros achados da AD-086.
- Juntar duas filas numa sala (AD-085: quando aparecer um caso real).
- A urgência confirmada que não chega (PA5), a revisão de UI do app e a fatia 5 (pré-cadastro), que vêm depois.
