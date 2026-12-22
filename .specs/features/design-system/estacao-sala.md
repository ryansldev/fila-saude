# Estação: em qual sala você está?

> Desenho combinado na conversa de 2026-12-04 (salas genéricas, AD-085 e AD-086), em rodadas de teste A/B. Protótipo em `.superpowers/brainstorm/filas/estacao-sala.html` (fora do git), publicado como "Estação: escolher a sala". Base: [estacao.md](estacao.md) e [design.md](design.md).

## Por quê

Com as salas genéricas, a sala não tem etapa nem ocupação: o que ela chama depende da sessão daquela hora (a Sala de curativo faz Curativo de manhã e Coleta à tarde), e quem pode chamar depende da fila. Hoje a estação entra sozinha na primeira da lista; com sala física isso põe a pessoa no lugar errado. E hoje nada impede duas pessoas na mesma estação, nem uma pessoa de operar a estação de outra.

## O desenho

### A primeira vez (rodada 7: na própria página)

Sem sala guardada no computador, a Estação abre, na própria página (não no painel lateral, que cobriria uma página vazia e criaria o estado "painel fechado sem sala"), a lista **em qual sala você está?** ("escolha a sala onde está este computador. aparecem primeiro as que chamam agora uma fila que você atende. ela fica guardada aqui."). Depois, a sala fica no cartão de uma linha do topo (ícone de porta, nome, seta), que abre a mesma lista num painel lateral, "trocar de sala".

### Lembrar a sala (rodada 5: confirma no 1º acesso do dia)

O computador guarda a sala. No primeiro acesso do dia, a Estação pergunta **você está na Triagem 1?** com de onde veio a sugestão ("é a sala guardada neste computador."; se outra pessoa a usou por último: "(ontem a Marta usou ele lá). se você levou o computador para outra sala, toque em “estou em outra sala”."), com **sim, estou aqui** (`principal`) e **estou em outra sala** (`secundario`, abre a lista). No resto do dia entra direto. **Por quê:** o notebook levado para outra sala entraria direto na sala de ontem e a TV mandaria a pessoa para a porta errada, sem ninguém perceber; e entrar numa sala a ocupa (AD-086), então é uma escolha, não algo que o computador faz sozinho. Descartado: entrar direto sempre.

### A lista (rodada 1: por disponibilidade)

- **Busca** no topo, com a lupa: "buscar sala ou fila", ex.: "consultório 12, cardiologia". Acha pelo nome da sala ou da fila que ela chama agora ou mais tarde; sem acento e sem maiúscula. Esc apaga. Sem resultado: "nenhuma sala ou fila com “xyz”. confira o nome ou apague a busca."
- **você pode chamar agora** (com o número): cartões com o nome da sala, a pílula da fila e "até 11:00". Sem quantos aguardam (rodada 6): o número é da fila, igual em todas as salas dela, e aparece na estação depois de entrar.
- **mais tarde hoje**: a pílula da fila e "a partir das 13:00"; embaixo, o que a sala faz agora ("agora: Curativo, de técnico(a)...") ou "nada nesta sala agora".
- **No máximo 12 cartões por grupo**: "mostrar mais 12" e "mostrando 12 de 22. busque pelo nome para achar mais rápido". Só os cartões que aparecem são montados.
- A rodada B (um bloco por fila, o cartão só com o nome) ficou de fora: a A é mais bonita e simples.

### As salas que você não atende (rodada 3: não aparecem; 2026-12-07: nem na busca)

As salas de filas que a pessoa não atende hoje não aparecem, nem na busca, e não há aviso sobre elas. A busca que só acharia uma delas mostra "nenhuma sala ou fila sua com “xyz”. confira o nome ou apague a busca."

### O nome da sala

Sempre inteiro, sem "…": no cartão, no topo da estação e no cartão do destino; o nome longo quebra a linha.

### A sala em uso (rodadas 2 e 4)

O cartão da sala que outra pessoa ocupa fica apagado, com o cadeado, a pílula e o motivo. Regras na [AD-086](../../decisions.md):

- **Com alguém chamado ou na sala:** "atendendo C-014: Paulo", "em atendimento há 40 min. não dá para assumir até Paulo finalizar." Sem botão.
- **Em pausa:** "em pausa: Rita", "em pausa até 09:00. não dá para assumir uma sala em pausa." Sem botão.
- **Livre, com ação há menos de 30 min:** "em uso: Lia", "sala livre, última ação há 18 min. libera para assumir com 30 min parada; antes, peça para Lia sair." Sem botão.
- **Livre e parada há 30 min ou mais:** "em uso: Marta", "tela parada há 40 min. se Marta já saiu, você pode assumir." e **assumir mesmo assim** (`secundario`, compacto). Confirma: "assumir a Triagem 2?", "a tela de Marta está parada há 40 min. ela sai da sala e vê quem assumiu, com “não fui eu que saí” para avisar a coordenação." (**cancelar** e **assumir a sala**).
- Depois de assumir, o aviso "você assumiu a Triagem 2, a 1ª de 3 na última hora. na tela de Marta aparece: “Bia assumiu esta sala”, com “não fui eu que saí”."
- **Passou de 3 na hora:** "você já assumiu 3 salas na última hora. para outra, fale com a coordenação." Sem botão.

### A estação depois de escolher

- O topo mostra a pílula da fila e "até 11:00".
- A sala muda de fila no dia: segue sozinha e avisa "desde 13:00 a Sala de curativo chama da Coleta, no lugar da Curativo. a sala continua a mesma."
- Nada nesta sala agora: "às 13:00 a Sala de curativo chama da Coleta; a fila aparece aqui sozinha."
- A fila da sala é de outra ocupação: "a Consulta clínica é atendida por médico(a)", com **trocar de sala**.
- Nenhuma sessão no resto do dia: "quando a recepção abrir uma, a fila aparece aqui.", com **trocar de sala**.
- **computador novo** (`texto`) esquece a sala guardada.
- **Liberaram a sala** (a gestão em Salas, ou a pessoa saiu dela em outra aba): a pessoa sai da sala e volta para "em qual sala você está?", sem a sala guardada, com o aviso "você não está mais nesta sala. escolha a sala em que você está."
- **Sair do painel** tira a pessoa da sala e apaga o que o painel guardou no navegador (a sala, a unidade, os filtros, o som; o pareamento da TV fica). Com alguém chamado, não sai: "finalize o atendimento de C-014 antes de sair da sala." embaixo do nome, no menu.

Finalizar encaminhando está em [estacao-encaminhar.md](estacao-encaminhar.md).
