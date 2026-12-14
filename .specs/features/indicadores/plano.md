<!-- /autoplan restore point: "/home/ryansldev/dev/fila-saude/.gstack/tmp/autoplan/feat-manager-summary-autoplan-restore-20261214-143849.md" -->
# Plano: Indicadores, o painel do gestor por período

Origem: o "Resumo do dia" (AD-095, PR #55) e a conversa de 2026-12-14 sobre levar o painel para qualquer período, com mais dados. Protótipo aprovado: https://claude.ai/artifact/BpuLLoUjw7vVx4VkSK3w2J. Primeira feature no fluxo trunk-based (fatias pequenas na `main`, atrás de feature flag por município).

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

## Fatias

Cada fatia é uma PR pequena na `main`: squash, CI obrigatório, `/code-review` antes, TDD, título em inglês no formato de commit. Até a fatia 11, tudo que o usuário veria fica atrás da flag `indicators` do município. A ordem saiu da revisão: período, números e rede primeiro (o que a SMS decide na demo), "Operação" no fim.

0. **Docs:** a AD-096 (trunk-based com flags por município; indicadores calculados na hora), a regra no `CLAUDE.md`, a RNF-MET-03 e este plano.
1. ✅ **Flag por município:**
   - a coluna `features text[]` no `municipality` (banco central), lida com o tenant;
   - o `GET /v1/panel/me` devolve `features`;
   - `npm run feature -- <slug> indicators on|off` (sem argumentos, lista o que está ligado);
   - o `dev:seed` liga `indicators` no exemplo.
2. ✅ **Cálculo por período (domínio):** `periodStats` soma os dias de sessão de um período e agrupa por hora, dia, semana ou mês, com o período anterior para a variação. O `unitDayMetrics` passa a usar a mesma regra. Testes com dias montados à mão.
3. **Rotas por período:** `GET /v1/panel/units/:unitId/indicators?from&to` e `GET /v1/panel/indicators?from&to` (a rede, só SMS).
   - Lê o `session_day` do período numa consulta só e chama `periodStats`.
   - Limite de 400 dias; o helper que responde 404 com a flag desligada nasce aqui, na primeira rota que o usa.
   - Testes de 403 (gerente pedindo outra unidade) e de 404 (flag desligada).
   - Schemas zod em `packages/schemas`; `docs:openapi`.
4. **Exemplo com meses:** o `dev:seed` grava ~6 meses de dias de sessão para as unidades de exemplo, montados com as funções do domínio, sem simular cada clique. Usa os números do protótipo como referência.
5. **Tela base:**
   - `/indicadores` (`apps/painel/app/(panel)/indicadores/page.tsx`) e o item "Indicadores" no grupo Gestão;
   - o seletor de período, com atalhos e De/Até, guardado na URL;
   - os 4 cartões com variação (a cor segue o sentido), tendência e frase de leitura (regras em `lib/`);
   - estados por seção;
   - o item do menu e a página só aparecem com `indicators` no `features` do `/me`.
6. **Rede:** os cartões "Toda a rede" e de cada unidade, com a unidade do menu já escolhida; o gerente vê só a dele.
7. **Coluna lateral:** "No período" e "Agora".
8. **Procura por dia e hora:** o mapa de calor, que vira barras por hora quando o período é um dia, e a frase do pico.
9. **Serviços e pessoas:** procura por serviço, quem atendemos, antecedência, tempo de sala.
10. **Operação:** equipe e salas, o sistema funcionando, vagas e agenda (2 ou 3 PRs). Indicador sem dado no período mostra "sem medida".
11. **Ligar de vez:**
    - sai a flag `indicators`: o nome em `FEATURES` e os pontos que a checam (o compilador aponta cada um); o mecanismo fica para as próximas (AD-096);
    - sai o "Resumo do dia" (página, rota `metrics`, schema, testes, `unitMetrics`);
    - o login do gestor cai em "Indicadores";
    - specs e STATE atualizados; o plano vai para o arquivo.

## Decidido na execução

- Fatia 1: o helper do 404 e o esconder no painel foram para as fatias da primeira rota (3) e da primeira tela (5), para nenhum código entrar sem uso.
- Fatia 1: no modo single (a VPS de um município só, que não lê o central) nenhuma flag liga; fica anotado no código para ler de uma variável se um município single precisar.
- Fatia 1: a flag vale depois do cache do catálogo (60 s em dev; na hora nos testes).
- O mecanismo de flags fica depois da fatia 11 (você, 2026-12-14, AD-096): só sai o nome `indicators`.
- Fatia 2: a semana começa na segunda-feira (a chave da faixa é a data da segunda).
- Fatia 2: no agrupamento por hora, cada pessoa conta na hora local em que se inscreveu (a criação da inscrição, que nunca muda; o check-in apaga a hora de casa no dia da sessão). Quem se inscreveu em outro dia (na véspera) conta só no total. Nos outros agrupamentos, pela data local em que a sessão começou.
- Fatia 2: qualquer período de um dia (Hoje, Ontem, um dia escolhido) compara com o mesmo dia da semana anterior, não só "Hoje".
- Fatia 2: o domínio devolve contagens e médias; as porcentagens (desistência, faltas, app) e a cor da variação ficam no `lib/` do painel, na fatia 5, onde também têm teste.
- Fatia 2: a série traz todas as faixas do período, as vazias também (sem medida na espera), para o gráfico não pular dias.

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
- **Quem vê o quê, testado na rota:** o gerente pede outra unidade e recebe 403; a gestão da SMS vê a rede; a flag desligada responde 404 (a rota "não existe" para o município).
- **A flag:** `features text[]` no `municipality` (central), lida com o tenant na requisição (já é carregado), devolvida no `/v1/panel/me`. No painel, o item do menu e a página leem a mesma lista. Teste: flag desligada, sem item e com 404; ligada, com item e com 200.

### Design (contra o protótipo aprovado)

- **Hoje x período longo:** com um dia só, a "procura dia × hora" vira barras por hora (o mapa de calor de um dia é uma linha). O "Agora" aparece só com hoje no período e uma unidade escolhida (já no desenho).
- **Estados por seção, não só da tela:** carregando (esqueleto de cada cartão), "sem medida" (dado que não existia nesses dias), período sem ninguém, unidade nova. O erro com "tentar de novo" é um só, no topo.
- **Variação com cor do sentido certo:** espera, desistência e falta subindo é ruim (vermelho); atendidos subindo é bom. A regra fica em `lib/` com teste.
- **Leitura em frase** em cada cartão, gerada em `lib/` ("A espera caiu 6 min em relação à semana anterior"). Nada de "Info · Info · Info" fora do que o protótipo aprovou.
- **O seletor de período** segue o padrão comum (atalhos à esquerda e De/Até); o período fica na URL (`?de=&ate=&unidade=`), para o gestor mandar o link e o voltar do navegador funcionar.

### DX (quem mexe no código)

- **Ligar a flag:** `npm run feature -- exemplo indicators on`, com a lista do que está ligado ao rodar sem argumentos. O `dev:seed` liga `indicators` no município de exemplo enquanto a flag existir, para quem roda o projeto ver a tela.
- **Um nome só:** `indicators` na flag, na rota (`/indicators`), no schema e no tipo; "Indicadores" só no texto da tela.
- **Remover a flag é uma fatia com lista:** sai o nome `indicators` e os pontos que o checam (o mecanismo fica, AD-096), e o "Resumo do dia" (página, rota `metrics`, schema e testes) e o `unitMetrics` saem juntos. O `specs:check` e o `tsc` acusam o que sobrar.

- Rede antes das seções detalhadas; "Operação" no fim; seed com meses logo após a rota.
- Indicador sem dado no período mostra "sem medida", nunca zero.
- Barras por hora quando o período é um dia; estados por seção; cor da variação pelo sentido; frase de leitura em `lib/`; período e unidade na URL.
- Comando `feature` com listagem; seed liga `indicators` no exemplo; nome único `indicators`; fatia final com a lista do que sai.
- Cálculo puro por período no domínio, testado com dias montados; leitura em lote do `session_day`; limites de período; 403/404 testados; "Hoje" compara com o mesmo dia da semana anterior.
