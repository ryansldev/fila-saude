<!-- /autoplan restore point: "/home/ryansldev/dev/fila-saude/.gstack/tmp/autoplan/feat-manager-summary-autoplan-restore-20261214-143849.md" -->
# Plano: Indicadores, o painel do gestor por período

Origem: o "Resumo do dia" (AD-095, PR #55) e a conversa de 2026-12-14 sobre levar o painel para qualquer período, com mais dados. Protótipo aprovado: https://claude.ai/artifact/BpuLLoUjw7vVx4VkSK3w2J. Começou no fluxo trunk-based (AD-096) e em Stories (AD-097); desde a AD-099 segue o fluxo do gstack: o resto da feature numa branch só, até o fim.

## O que você decidiu

- "Mais inteligência" é mais dados por período: "não só uma tela de resumo do dia mas do mês, ano, etc.", "o máximo de dados possível… de uma forma intuitiva", no modelo do vídeo de referência, "mas mantenha o DS".
- Premissas: "Valem todas": só dados já registrados na primeira versão (motivo da desistência e NPS depois, como fluxos novos no app); medicamento fora (dado clínico, do prontuário); um resumo guardado por unidade e dia (trocado na revisão, abaixo); meses de exemplo no `dev:seed`.
- Período: "um seletor de período… com presets como 'Hoje' 'Esta semana' 'Este mês' 'Últimos 90 dias' e etc."
- Mais dados: "A rede (SMS), Equipe e salas, Sistema funcionando, Vagas e agenda".
- Rede: "falta gráficos… pra analisarmos qual unidade tem mais atendimento, e suas respectivas estatísticas"; depois "vamos tirar a visão de mapa por enquanto pra nn ter custos com o google maps"; e "a tab de esta unidade vs toda rede nn faz sentido… mostrar a tela de toda rede só que vir pré-selecionada com a unidade que está sendo vista… se… nn ter permissão pra ver todas, só ver a que ele está agora".
- Dados do período (revisão de 2026-12-14): "seguimos com a A, por enquanto": calcular na hora, a partir dos dias de sessão já gravados, sem resumo guardado; cache só se ficar lento. Substitui a premissa do "resumo guardado por unidade e dia".
- Fluxo: "pequenas mudanças com FF e escopo controlado"; flag "Por município"; `main` com "CI obrigatório + squash"; PR #55 "Merge como está"; nome no menu "Indicadores".

## O desenho

- **Quem vê:** a gestão da SMS (todas as unidades e a rede somada) e o gerente da unidade (só a dele), pela ação `view_unit_metrics` que já existe.
- **Topo:** título "Indicadores", a linha "Mostrando: UBS Centro." e o seletor de período: um botão com o rótulo e as datas que abre os atalhos (Hoje, Ontem, Esta semana, Últimos 7 dias, Este mês, Mês passado, Últimos 90 dias, Este ano, Personalizado) e os campos De/Até. Toda a tela mostra o período, comparado com o período anterior de mesmo tamanho.
- **Rede (só SMS):** cartões "Toda a rede" e de cada unidade, da que mais atende para a que menos, com a barra de atendimentos, a média da rede como traço e pílulas de espera, faltas e app. Abre com a unidade do menu escolhida; escolher outra (ou a rede) muda a tela toda. Sem mapa.
- **Cartões de indicador:** espera média por pessoa, atendidos, % de desistência, % de faltas; número grande, variação em pílula, tendência (linha ou barras) e uma frase de leitura.
- **Coluna lateral:** "No período" (desfechos de quem entrou, somando o total, e % pelo app) e "Agora" (quem espera, a mais antiga, salas chamando; só com hoje no período e uma unidade escolhida).
- **Seções:** quando a procura aperta (mapa de calor dia × hora, com o pico em frase); procura por serviço (pessoas e espera); quem atendemos (risco, idade, prioridade legal, inscrição por familiar, encaminhados à urgência, recorrentes); com quanto tempo se inscrevem; tempo de atendimento na sala; equipe e salas (chegadas × salas chamando por hora, pausas, sala ociosa, sessões fora do horário); o sistema está funcionando ("venha agora" a tempo, QR × balcão, chamados em casa, rechamadas, pulos, modo manual, TV desligada); vagas e agenda (usadas, liberadas, ociosas; dias até a vaga, recusas, "ainda precisa?", remanejados); "por que desistem" e "satisfação" como cartões de próximo passo.
- **Fica de fora:** mapa; atendimentos por profissional; bairro; motivo da procura; medicamento; CSV (T8.8).

## Stories

Feature: **Indicadores do gestor**, o painel do gestor por período (AD-095, AD-096, AD-099). As Stories são o roteiro da feature: as IND-01 e IND-02 entraram na `main` em PRs próprias (antes da AD-099); da IND-03 em diante, tudo numa branch só, com uma PR no fim pelo `/gstack-ship`. A flag `indicators` saiu antes do fim (AD-099): os Indicadores entram para todos com esta PR.

**Já na `main`** (antes das Stories, como unidades técnicas): a flag por município (PR #57) e o cálculo por período no domínio (PR #58). As Stories abaixo os usam; nenhuma depende de Story ainda aberta, salvo onde está escrito.

**Ordem:** do que a SMS decide na demo de Areial (período, os números, a rede) para o detalhe ("Operação" no fim). As Stories IND-01 a IND-04 estão detalhadas; as seguintes ganham o detalhe completo (contexto, descrição, testes) quando chegarem à vez, com o que tiver sido aprendido nas anteriores.

### ✅ IND-01 · O gestor vê como a unidade foi num período

- **Contexto:** o Resumo do dia mostra um dia só; a gestão quer olhar uma semana, um mês, um ano.
- **Objetivo:** o gerente da unidade e a gestão da SMS escolhem um período pronto e veem os 4 números principais, comparados com o período anterior.
- **Descrição:** item "Indicadores" no grupo Gestão do menu, só no município com a flag ligada. A página mostra "Mostrando: UBS Centro." (a unidade do menu) e o seletor de período, um botão com o nome e as datas que abre os atalhos: Hoje, Ontem, Esta semana, Últimos 7 dias, Este mês, Mês passado, Últimos 90 dias, Este ano. O período fica no endereço da página. Quatro cartões: espera média por pessoa, atendidos, % de desistência e % de faltas, cada um com o número grande e a variação em relação ao período anterior numa pílula (subir é ruim na espera, desistência e falta; bom em atendidos).
- **Escopo:** rota da unidade por período (`GET /v1/panel/units/:unitId/indicators`, com a flag e as permissões), a página, o seletor com atalhos, os 4 cartões e os estados (carregando, erro com "Tentar de novo", período sem ninguém com "sem medida" na espera). **Fora:** De/Até (IND-02), gráfico e frase (IND-03), rede (IND-04), coluna lateral e seções.
- **Critérios de aceitação:**
  1. Com a flag desligada, o item "Indicadores" não aparece e o endereço da página mostra "página não encontrada".
  2. Entrando como `gerente` no exemplo, "Indicadores" aparece no grupo Gestão e abre em "Últimos 7 dias".
  3. Cada atalho muda as datas do botão e os 4 números; o endereço muda junto, e o voltar do navegador volta ao período anterior.
  4. Cada cartão mostra a variação com o sinal e a cor do sentido certo; sem dado no período anterior, sem pílula.
  5. Período sem ninguém: atendidos 0, e espera média "sem medida" (não 0).
  6. A recepção e a equipe não veem o item; o gerente de outra unidade recebe "sem permissão".
- **Dependências:** nenhuma aberta (usa as PRs #57 e #58).
- **Testes:** integração da rota (flag 404, permissões 403, período inválido 400, totais e o anterior); `lib/` do painel (atalho → datas, porcentagens, variação e cor); tela (menu com e sem a flag, cartões e estados).

### ✅ IND-02 · O gestor escolhe um período qualquer

- **Contexto:** os atalhos não cobrem tudo (a semana da campanha, o mês de um surto).
- **Objetivo:** escolher qualquer período de até 366 dias.
- **Descrição:** "Personalizado" no seletor abre os campos De e Até; datas inválidas, início depois do fim ou mais de 366 dias mostram o erro no campo, e a tela não muda.
- **Escopo:** os campos no seletor e as mensagens. **Fora:** comparar dois períodos escolhidos à mão.
- **Critérios de aceitação:** 1. De/Até válidos atualizam os números e o endereço. 2. Início depois do fim: "O início vem depois do fim" no campo Até. 3. Mais de 366 dias: "Escolha até 366 dias". 4. Um endereço com período inválido abre nos "Últimos 7 dias".
- **Dependências:** IND-01.
- **Testes:** `lib/` (validação das datas, endereço → período); tela (o erro no campo).

### ✅ IND-03 · O gestor vê a tendência de cada número

- **Contexto:** um número sozinho não diz se a unidade está melhorando ao longo do período.
- **Objetivo:** ver a evolução de cada número dentro do período e uma frase que a resume.
- **Descrição:** cada cartão ganha o gráfico do período: por hora num dia, por dia até 31 dias, por semana até 120 e por mês acima. Embaixo, a frase de leitura ("A espera caiu 6 min em relação à semana anterior"). O exemplo passa a ter uns 6 meses de dias atendidos, para a tela abrir com histórico.
- **Escopo:** a série na rota, o gráfico nos 4 cartões, a frase, os meses no `dev:seed`. **Fora:** mapa de calor (IND-07).
- **Critérios de aceitação:** 1. "Hoje" mostra 24 barras por hora; "Últimos 90 dias", semanas; "Este ano", meses. 2. Dias sem ninguém aparecem vazios, sem pular. 3. A frase segue o sentido da variação. 4. Depois do `dev:seed`, "Últimos 90 dias" tem números em todas as semanas.
- **Dependências:** IND-01.
- **Testes:** `lib/` (a frase, o rótulo das faixas); seed (integração: 6 meses gravados); tela (gráfico por tipo de faixa).

### ✅ IND-04 · A SMS compara as unidades da rede

- **Contexto:** quem decide na SMS quer saber qual unidade atende mais e como cada uma está.
- **Objetivo:** ver a rede inteira e cada unidade lado a lado, e trocar a tela toda para uma delas.
- **Descrição:** para a gestão da SMS, cartões "Toda a rede" e de cada unidade, da que mais atende para a que menos, com a barra de atendimentos, a média da rede como traço e pílulas de espera, faltas e app. Abre com a unidade do menu escolhida; escolher outra (ou a rede) muda os números. O gerente não vê os cartões, só a sua unidade.
- **Escopo:** a rota da rede (`GET /v1/panel/indicators`, só SMS), os cartões e a troca. **Fora:** mapa.
- **Critérios de aceitação:** 1. A gestão vê "Toda a rede" e as unidades ativas, as sem ninguém também, em ordem de atendimentos. 2. Escolher "Toda a rede" soma todas. 3. O gerente não vê os cartões, e a rota da rede responde "sem permissão" para ele. 4. Com a flag desligada, a rota não existe.
- **Dependências:** IND-01.
- **Testes:** integração da rota da rede (soma, unidades vazias, 403, 404); `lib/` (ordem, média da rede); tela.

### As próximas (detalhadas quando chegarem à vez)

| ID | Story | Critério principal | Depende de |
|---|---|---|---|
| ✅ IND-05 | O gestor vê o desfecho de quem entrou no período | A coluna "No período": atendidas, faltas, desistências, remanejadas, outras saídas e ainda na fila, somando o total, e % pelo app | IND-01 |
| ✅ IND-06 | O gestor vê o que acontece agora | A coluna "Agora" (quem espera, a mais antiga, salas chamando), só com hoje no período e uma unidade escolhida | IND-01 |
| ✅ IND-07 | O gestor vê quando a procura aperta | Mapa de calor dia × hora (barras por hora num dia) e a frase do pico | IND-03 |
| ✅ IND-08 | O gestor vê a procura por serviço | Pessoas e espera por serviço no período | IND-01 |
| ✅ IND-09 | O gestor vê quem a unidade atende | Risco, idade, prioridade legal, inscrição por familiar, encaminhados à urgência, recorrentes | IND-01 |
| ✅ IND-10 | O gestor vê a antecedência e o tempo de sala | Com quanto tempo se inscrevem e o tempo de atendimento na sala | IND-01 |
| ✅ IND-11 | O gestor vê a equipe e as salas | Chegadas × salas chamando por hora, pausas, sala ociosa, sessões fora do horário | IND-01 |
| ✅ IND-12 | O gestor vê se o sistema funcionou | "Venha agora" a tempo, QR × balcão, chamados em casa, rechamadas, pulos, modo manual, TV desligada | IND-01 |
| ✅ IND-13 | O gestor vê as vagas e a agenda | Usadas, liberadas, ociosas; dias até a vaga, recusas, "ainda precisa?", remanejados | IND-01 |
| ✅ IND-14 | Os Indicadores substituem o Resumo do dia | Sai o Resumo do dia; o login do gestor abre os Indicadores | todas as anteriores que entrarem na versão |

Indicador sem dado no período mostra "sem medida", nunca zero. "Por que desistem" e "satisfação" ficam como cartões de próximo passo, numa das Stories acima, quando o fluxo do app existir.

## Decidido na execução

- PR #57 (flag): o helper do 404 e o esconder no painel foram para a IND-01, a primeira rota e tela, para nenhum código entrar sem uso.
- PR #57 (flag): no modo single (a VPS de um município só, que não lê o central) nenhuma flag liga; fica anotado no código para ler de uma variável se um município single precisar.
- PR #57 (flag): a flag vale depois do cache do catálogo (60 s em dev; na hora nos testes).
- A flag por município saiu inteira (você, 2026-12-14: "tira a ff mesmo, por hora. depois implementamos isso melhor"; AD-099): coluna, comando, checagem na API e no menu. Os Indicadores aparecem para quem tem `view_unit_metrics` e só entram na `main` quando a feature estiver completa.
- PR #58 (cálculo): a semana começa na segunda-feira (a chave da faixa é a data da segunda).
- PR #58 (cálculo): no agrupamento por hora, cada pessoa conta na hora local em que se inscreveu (a criação da inscrição, que nunca muda; o check-in apaga a hora de casa no dia da sessão). Quem se inscreveu em outro dia (na véspera) conta só no total. Nos outros agrupamentos, pela data local em que a sessão começou.
- PR #58 (cálculo): qualquer período de um dia (Hoje, Ontem, um dia escolhido) compara com o mesmo dia da semana anterior, não só "Hoje".
- PR #58 (cálculo): o domínio devolve contagens e médias; as porcentagens (desistência, faltas, app) e a cor da variação ficam no `lib/` do painel, na IND-01, onde também têm teste.
- PR #58 (cálculo): a série traz todas as faixas do período, as vazias também (sem medida na espera), para o gráfico não pular dias.

- IND-01 (PR #60): o seletor é a lista de escolha do kit, com as datas em texto ao lado (não um botão único com nome e datas).
- IND-01: a variação da espera é em minutos, a de atendidos em %, a de desistência e faltas em pontos percentuais ("+3 p.p.").
- IND-01: com a flag desligada, a página diz "Página não encontrada", diferente do "Sem acesso" de quem não tem permissão.
- IND-01: as inscrições são lidas pelos ids que estão nos dias (quem foi remanejado conta no dia em que entrou), num parâmetro só.
- IND-02: "Personalizado" é a última opção da lista; ela abre De e Até já preenchidos com o período da tela, e "Ver período" só muda a tela com o período válido. As mensagens são as da API (o mesmo schema), e nada depois de hoje é aceito, nem nos campos nem no endereço.
- IND-02: no endereço, `?periodo=personalizado&de=…&ate=…`.

- IND-03: o gráfico é de barras finas numa cor só (uma série, sem legenda), com a dica ao passar o mouse e uma tabela escondida para o leitor de tela; a faixa sem medida fica sem barra. Embaixo, o nome da primeira e da última faixa.
- IND-03: a frase compara com "o período anterior" (ou "o mesmo dia da semana passada" num dia só), em minutos na espera, em % nos atendimentos e em pontos na desistência e nas faltas; sem base, sem frase.
- IND-03: o histórico do exemplo são uns 6 meses de manhãs (7h às 12h) no Acolhimento da UBS Centro, de segunda a sexta, montados direto no banco com sorteio de semente fixa (sai igual a cada `dev:seed`): 10 a 23 pessoas por dia, ~7% de desistência, ~8% de falta, ~40% pelo app e a espera caindo de ~35 para ~18 min.

- Igual ao protótipo: o seletor virou o botão com o nome e as datas que abre os atalhos e o De/Até (com "Comparado com"); os cartões ficam 2 × 2, espera e desistência em linha com área, atendidos e faltas em barras.
- IND-04: escolher uma unidade nos cartões da rede troca a unidade do menu; "Toda a rede" fica no endereço (`?escopo=rede`). A espera de uma unidade fica amarela acima da média da rede e vermelha 25% acima; faltas 50% acima da rede, vermelhas.
- IND-06: "Salas chamando" são as abertas sem pausa, das abertas; "Chamados hoje" conta cada chamada uma vez (rechamada não conta de novo).
- IND-07: a procura conta a 1ª chegada à unidade (não a inscrição), na média por dia daquele dia da semana; num dia só, vira barras hora a hora. A série por hora dos cartões continua pela hora da inscrição no próprio dia.
- IND-08: o serviço é a fila de entrada da sessão (Acolhimento, Vacina, Pronto atendimento…), não as filas internas do caminho.
- IND-09: "inscrição por familiar" ficou de fora (o dado não separa o familiar do próprio paciente); a idade é a do dia, de quem tem cadastro.
- IND-10: "Tempo de atendimento na sala" virou cartão de próximo passo: o sistema não guarda a hora do "Finalizar".
- IND-11: chegadas e salas chamando por hora em dois gráficos, cada um na sua escala (o protótipo multiplicava as salas por 5 num gráfico só). Sala ociosa e sessões fora do horário ficaram de fora (o histórico não guarda o estado das salas nem a hora marcada no dia).
- IND-12: "QR × balcão" e "TV desligada" ficaram de fora (o dia não guarda o canal do check-in nem o histórico da TV); entraram "perderam a vez" e os minutos em modo manual (contingência e quedas).
- IND-13: vagas ociosas pelas vagas e ocupadas de cada sessão; "liberadas e usadas de novo" ficou de fora (não é registrado). Da agenda: dias até a vaga por fila, recusas e o "ainda precisa?".
- IND-14: saíram a página, a rota `metrics`, o schema e o `unitDayMetrics`; os testes da regra de espera passaram para o acumulador (`tally`). O login do gestor abre os Indicadores.
- O exemplo do `dev:seed` ganhou Acolhimento, Vacina e o Pronto atendimento da Mista São José, com inscrição de dias antes, risco, prioridade e segundas mais cheias.

## Revisão

Revisão de 2026-12-14 (CEO, design, DX e engenharia), feita à mão sobre o plano e o código: o `/autoplan` não passou da proteção de fases do gstack (`foreign_install`, mesmo depois do `./setup`) e o Codex não está instalado, então não houve voz de fora.

### CEO: o que vale a pena e em que ordem

- **O prazo manda na ordem.** A demo de Areial é até 31/01/2027 (~7 semanas) e quem decide é a gestão da SMS. O que ela precisa ver primeiro: período, os 4 números e a rede. Por isso a **rede sobe para antes das seções detalhadas** (fatia 6), e "Operação" (equipe, sistema, vagas) vai para o fim: é a parte que mais cresce e a que menos pesa na decisão de compra.
- **Exemplo cedo.** Sem meses de dados, nenhuma tela por período pode ser vista nem mostrada. O `dev:seed` com meses sobe para logo depois da rota (fatia 3), não no fim.
- **Cada seção só entra se o dado existe hoje.** Conferido no `SessionDay`: chamadas, "venha agora" (`comeNow`, com `turnLostAt`), contingências e quedas (`outages`), pausas (`breaks`), salas, abertura real (`openedAt`) e o sinal da unidade estão lá; nos dias gravados antes desses campos, eles faltam. Indicador sem dado no período mostra "sem medida", nunca zero (como a Medicação no Resumo do dia).
- **Fora, sem mudança:** mapa, medicamento, por profissional, bairro, motivo, CSV. "Por que desistem" e "satisfação" ficam como cartões de próximo passo (o fluxo do app vem depois).

### Engenharia

- **O resumo guardado não precisa existir agora (achado principal).** O `session_day` já guarda o dia inteiro de cada sessão (JSON do domínio), e o `unitDayMetrics` já calcula o dia a partir dele. Gravar um resumo "ao encerrar a sessão" teria dois buracos reais:
  - a sessão só encerra por clique (`closeDaySession`), e a spec já trata da "sessão esquecida aberta": esse dia nunca seria gravado;
  - um resumo guardado fica velho quando a regra do cálculo muda, e teria que ser recalculado.

  Calcular na hora, a partir do `session_day` do período, numa consulta só (`storedDay` em lote, sem uma leitura por sessão), cobre tudo isso. Para Areial (6 unidades, ~2 sessões por dia), 90 dias dão ~1.000 dias de fila: cabe numa requisição. Uma tabela de cache entra só se a medição mostrar lentidão, e aí como cache recalculável, nunca como fonte. **Isso muda uma premissa que você aceitou: vai para a sua decisão.**
- **O cálculo é puro e por dia.** Uma função no domínio, `periodStats(days, …)`, soma os dias (o `unitDayMetrics` vira um caso dela, para não ter duas regras). Ela é testada com dias montados à mão: período vazio, dia sem os campos novos, sessão aberta hoje, unidade sem fila, desistência e falta no mesmo dia.
- **Datas:** o período é de datas locais da unidade (`dayWindow` em cada ponta). O agrupamento sai do domínio: hora (1 dia), dia (até 31), semana (até 120) e mês. O período anterior tem o mesmo número de dias, e para "Hoje" compara com o mesmo dia da semana anterior (segunda com segunda). O período tem limite de 366 dias (400 na API), para proteger o banco.
- **Quem vê o quê, testado na rota:** o gerente pede outra unidade e recebe 403; a gestão da SMS vê a rede.

### Design (contra o protótipo aprovado)

- **Hoje x período longo:** com um dia só, a "procura dia × hora" vira barras por hora (o mapa de calor de um dia é uma linha). O "Agora" aparece só com hoje no período e uma unidade escolhida (já no desenho).
- **Estados por seção, não só da tela:** carregando (esqueleto de cada cartão), "sem medida" (dado que não existia nesses dias), período sem ninguém, unidade nova. O erro com "tentar de novo" é um só, no topo.
- **Variação com cor do sentido certo:** espera, desistência e falta subindo é ruim (vermelho); atendidos subindo é bom. A regra fica em `lib/` com teste.
- **Leitura em frase** em cada cartão, gerada em `lib/` ("A espera caiu 6 min em relação à semana anterior"). Nada de "Info · Info · Info" fora do que o protótipo aprovou.
- **O seletor de período** segue o padrão comum (atalhos à esquerda e De/Até); o período fica na URL (`?de=&ate=&unidade=`), para o gestor mandar o link e o voltar do navegador funcionar.

### DX (quem mexe no código)

- **Um nome só:** `indicators` na rota (`/indicators`), no schema e no tipo; "Indicadores" só no texto da tela.
- **A última Story tem lista:** o "Resumo do dia" (página, rota `metrics`, schema e testes) e o `unitMetrics` saem juntos. O `specs:check` e o `tsc` acusam o que sobrar.

- Rede antes das seções detalhadas; "Operação" no fim; seed com meses logo após a rota.
- Indicador sem dado no período mostra "sem medida", nunca zero.
- Barras por hora quando o período é um dia; estados por seção; cor da variação pelo sentido; frase de leitura em `lib/`; período e unidade na URL.
- Nome único `indicators`; Story final com a lista do que sai.
- Cálculo puro por período no domínio, testado com dias montados; leitura em lote do `session_day`; limites de período; 403/404 testados; "Hoje" compara com o mesmo dia da semana anterior.
