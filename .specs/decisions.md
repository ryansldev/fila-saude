# Decisões

Registro curto de cada decisão: o que, por quê e quais regras muda. A regra em si vive só na spec da capacidade ([specs/](specs/)). Status: **ativa**, **substituída por …** ou **parcial** (parte substituída). Decisões de produto são `AD-*`; de arquitetura, `PD-*`. Para mudar algo: editar a regra, registrar aqui e rodar `npm run specs:check`.

## Índice

| ID | Título | Status |
| --- | --- | --- |
| AD-001 | Protótipo antes do MVP | ativa |
| AD-002 | Presente vê a posição na ordem real | ativa |
| AD-003 | "Venha agora" para o 1º remoto | ativa |
| AD-004 | Risco × prioridade legal configurável | ativa |
| AD-005 | Protótipo no visual da landing | parcial (AD-008) |
| AD-006 | Sem pulo automático | ativa |
| AD-007 | Triagem como etapa própria | ativa |
| AD-008 | Protótipo com fluxo principal e modo livre | ativa |
| AD-009 | Um "saia de casa" por etapa | parcial (AD-080) |
| AD-010 | Atraso pela ordem real | substituída por AD-076 |
| AD-011 | Visibilidade por sessão | ativa |
| AD-012 | TV só com senhas | ativa |
| AD-013 | Inscrição pública já confirmada | ativa |
| AD-014 | Recorrência RFC 5545 | ativa |
| AD-015 | Vaga segura em sessão pública com requisição | ativa |
| AD-016 | Dispensa pré-cadastro | ativa |
| AD-017 | Identidade por nível de confiança | ativa (efeito no check-in pela AD-054) |
| AD-018 | Inscrever outra pessoa | ativa (efeito no check-in pela AD-054) |
| AD-019 | E-mail obrigatório; recepção redefine acesso | ativa |
| AD-020 | Contingência | ativa |
| AD-021 | Sair da fila por pulos sempre gera falta, anulável | ativa |
| AD-022 | Destaque da TV configurável | ativa |
| AD-023 | Limite da recepção sobre a prioridade | ativa |
| AD-024 | Prioridade autodeclarada é conferida | ativa (efeito no check-in pela AD-054) |
| AD-025 | Grupos de prioridade fixos no código | ativa |
| AD-026 | Dois modos de marcação de especialidade | ativa |
| AD-027 | Prioridade da pessoa atendida | ativa (a confirmar no D5) |
| AD-028 | Um app só, da empresa | ativa |
| AD-029 | Linha de base e sucesso do piloto | ativa |
| AD-030 | Perdão de atraso para quem esperou validação | substituída por AD-050 |
| AD-031 | Remanejado de sessão pública escolhe a data | ativa |
| AD-032 | Lista de espera bloqueia sessão pública do serviço | ativa |
| AD-033 | Contingência nas regras de falta e atraso | ativa |
| AD-034 | Prioridade nova só vale após conferência | substituída por AD-050 |
| AD-035 | Pessoa sem app é pessoa local | ativa |
| AD-036 | Risco e prioridade do lançado | ativa |
| AD-037 | Lançamento no dia e remoção | ativa |
| AD-038 | Mudanças de configuração seguras | ativa |
| AD-039 | "Não conferiu" | ativa |
| AD-040 | Falta antes da conferência vai ao responsável | ativa |
| AD-041 | "A vez passou" na etapa atual | ativa |
| AD-042 | Eventos de fila e CSV de métricas | ativa |
| AD-043 | Modo manual na queda da unidade | ativa |
| AD-044 | Pergunta de autolesão no balcão | ativa |
| AD-045 | "Outra data" e "Desistir" | ativa |
| AD-046 | Vaga sem foto aceita é vaga segura | ativa |
| AD-047 | Reserva troca por vaga | ativa |
| AD-048 | Sem balcão em serviço regulado | ativa |
| AD-049 | Lançamento só liga a conta verificada | ativa |
| AD-050 | Pendência não tira a vez | substituída por AD-054 |
| AD-051 | Estrutura das specs | ativa |
| AD-052 | Licença AGPL-3.0 e receita por município | ativa |
| AD-053 | Pré-cadastro com foto ligado por padrão | ativa |
| AD-054 | Conferência antes de entrar na fila presencial | ativa |
| AD-055 | Uma leitura do QR vale para todas as pessoas da conta | ativa |
| AD-056 | Decisões da revisão de 2026-11-13 | ativa |
| AD-057 | Prazo de chegada depois do "venha agora" | parcial (AD-076) |
| AD-058 | Triagem pelo Manchester padrão (cinco cores) | ativa |
| AD-059 | Vermelho fica na unidade; encaminhar à emergência é à parte | ativa |
| AD-060 | Refazer o questionário em casa no dia, com alerta de declaração falsa | ativa |
| AD-061 | Acolhimento do técnico volta para o enfermeiro classificar | ativa |
| AD-062 | Captcha: Cloudflare Turnstile, já na v0.1 (inscrição pública e login acima do teto) | ativa |
| AD-063 | Contagem de tentativas no Postgres (UNLOGGED, chave em HMAC) | ativa |
| AD-064 | Bloqueio do login pelo par (login, IP), com teto por login que pede captcha | ativa |
| AD-065 | Regras e valores das tentativas de login e de CPFs informados | ativa |
| AD-066 | Docs públicas com Fumadocs no site, referência gerada do OpenAPI | ativa |
| AD-067 | Schemas Zod declarados nas rotas do Fastify | ativa |
| AD-068 | Versões da API: o que quebra vai para uma nova, a anterior fica 6 meses | ativa |
| AD-069 | Domínios de produção: `api.filasaude.com.br` e `<município>.filasaude.com.br` | ativa |
| AD-070 | Decisões do alinhamento de 2026-11-19 | ativa |
| AD-071 | `google-services.json` fora do git; no EAS, variável de arquivo | ativa |
| AD-072 | Rechamar também manda push | ativa |
| AD-073 | Push no Android: sempre o coração azul, sem imagem grande | ativa |
| AD-074 | Push sai na hora do evento; chamada que perdeu a hora não sai | ativa |
| AD-075 | 80+ antes dos demais idosos, sem hierarquia entre grupos (vagas dos idosos) | ativa |
| AD-076 | Perde a vez só quem não chega no prazo; 2 pulos tiram da fila | parcial (o fim da fila e a urgência: AD-100) |
| AD-077 | Pausa avisada, fechar a estação e horário em faixas | ativa |
| AD-078 | Detalhes da pausa e do fechar aprovados na revisão de 2026-11-26 | ativa |
| AD-079 | Revisão da PR da pausa: volta em minutos anda, faixas na API e na edição, nome da TV | ativa |
| AD-080 | Um aviso só, 30 min antes da vez e sem volta; revisão das escolhas da AD-079 | ativa |
| AD-081 | Detalhes do aviso único (UN1 a UN6) | ativa |
| AD-082 | Tempo real por WebSocket puro, o giro de 5 s e a queda guardada na pausa (PE4) | ativa |
| AD-083 | Toda sala espera a última senha da unidade sair do destaque da TV | ativa |
| AD-084 | O app mostra a vez perdida, com a senha e o QR | ativa |
| AD-085 | Salas genéricas: cada sala diz quem a opera e para onde manda; sem etapa fixa de triagem | ativa |
| AD-086 | Só quem está na sala opera a sala; assumir só a sala livre e parada | ativa |
| AD-087 | Avisos do painel: resultado em toast, erro no lugar onde a pessoa agiu | ativa |
| AD-088 | Encaminhar para fora da unidade é do médico | ativa |
| AD-089 | Quem escreve não verifica: a fatia é conferida contra a spec, com prova por regra | parcial (a verificação passa para o fim da feature, AD-092) |
| AD-090 | A IA não decide sozinha: tudo o que decidir vai ao usuário antes de executar | substituída por AD-092 |
| AD-092 | A IA decide com critério e conta no fim; perguntas só de produto, no começo | ativa |
| AD-095 | Resumo do dia da unidade para o gestor, calculado do dia das sessões | ativa |
| AD-096 | Trunk-based com flags por município; indicadores por período calculados na hora | parcial (o fluxo e a flag: substituídos pela AD-099; ficam os indicadores calculados na hora) |
| AD-097 | XP: a Feature vira Stories de ponta a ponta, e cada Story é uma PR | substituída por AD-099 |
| AD-098 | TDD só no back; no front, a regra em `lib/` com teste, sem test-first | ativa |
| AD-099 | Volta o fluxo do gstack: uma branch e uma PR por feature, sem feature flag por enquanto | ativa |
| AD-100 | Duas chamadas em casa por etapa: perdeu a 1ª, vai para o fim; perdeu a última, sai da fila | ativa |
| AD-106 | O botão da web ganha o relevo do botão do app (referência: Duolingo) | ativa |
| AD-107 | Os campos da web têm a borda clara | ativa |
| AD-108 | O painel com o conteúdo num quadro e os números em cartões | ativa |
| PD-01..PD-31 | Arquitetura do MVP | ativas (ver [plan](features/mvp-filas/plan.md); PD-14..PD-31 detalhadas nos planos das fases 1B e 2) |

## Produto

### AD-001 · Protótipo antes do MVP
2026-11-04 · ativa · Muda: —
Protótipo HTML+CSS+JS antes de qualquer código do MVP. **Por quê:** validar as regras de fila barato.

### AD-002 · Presente vê a posição na ordem real
2026-11-04 · ativa · Muda: RN-ETA-01b
O presente vê o lugar na ordem de chamada real (com janela protegida); tempo = (posição − 1) × média ÷ estações abertas. **Por quê:** a contagem do remoto enganava quem já estava na sala.

### AD-003 · "Venha agora" para o 1º remoto
2026-11-04 · ativa · Muda: RN-ETA-04
Remoto que já é o 1º, com estação aberta, vê "venha agora"; só é chamado após ler o QR. **Por quê:** "1º · ~0 min" enganava.

### AD-004 · Risco × prioridade legal configurável
2026-11-04 · ativa · Muda: RN-ORD, RN-AL-02
A ordem entre risco e prioridade legal é configuração do município (padrão: risco antes), sempre abaixo de urgência confirmada. **Por quê:** é decisão local.

### AD-005 · Protótipo no visual da landing
2026-11-04 · parcial (substituída em parte pela AD-008) · Muda: —
Protótipo no visual de `apps/web`, sem animações.

### AD-006 · Sem pulo automático
2026-11-04 · ativa · Muda: RN-CHAM-03, RN-EST-05
A tolerância é só contador; a fila avança por "Chamar próximo" ou "Não compareceu". **Por quê:** o pulo automático pulava quem estava em consulta.

### AD-007 · Triagem como etapa própria
2026-11-04 · ativa · Muda: RN-TRI-01..05
Serviço "exige triagem" + estação de triagem; mesma senha nas duas filas.

### AD-008 · Protótipo com fluxo principal e modo livre
2026-11-04 · ativa · Muda: —
Protótipo = apresentação + fluxo principal único + modo livre, com botão que avança o relógio.

### AD-009 · Um "saia de casa" por etapa
2026-11-04 · parcial (substituída em parte pela AD-080: o aviso por etapa agora é o "venha agora") · Muda: RN-ETA-01c, RN-ETA-03, RN-TRI-05
Antes da triagem, o aviso usa só o tempo até a triagem; a previsão da consulta aparece à parte. **Por quê:** o aviso da consulta nunca disparava.

### AD-010 · Atraso pela ordem real
2026-11-04 · substituída por AD-076 · Muda: RN-ORD (atraso), RN-FALTA-01
Perde a vez só quem teve chamado, na mesma etapa, alguém que vinha depois na ordem real. **Por quê:** urgente com número maior tirava a vez de quem chegava.

### AD-011 · Visibilidade por sessão
2026-11-09 · ativa · Muda: RN-PUB, RN-AL
Pública = autoinscrição; privada = lista de espera e agendador. **Por quê:** nem toda unidade tem os mesmos serviços.

### AD-012 · TV só com senhas
2026-11-09 · ativa · Muda: RN-TV-05
Nenhum nome na TV; quem é incluído no balcão recebe papel com a senha. **Por quê:** primeiro nome repete e mais que isso fere a privacidade.

### AD-013 · Inscrição pública já confirmada
2026-11-09 · ativa · Muda: RN-PUB-01
**Por quê:** o paciente escolheu o dia.

### AD-014 · Recorrência RFC 5545
2026-11-09 · ativa · Muda: modelo (Série, Sessão)
Sessões com DTSTART/DTEND, RRULE, EXDATE, RDATE; cada ocorrência é uma sessão própria. **Por quê:** padrão de mercado.

### AD-015 · Vaga segura em sessão pública com requisição
2026-11-10 · ativa · Muda: RN-ENC-04
A inscrição segura a vaga até a foto ser aceita; sem aceite na abertura, a vaga é liberada.

### AD-016 · Dispensa pré-cadastro
2026-11-10 · ativa · Muda: RN-PUB-04, RN-LE-01
Opção genérica de sessão pública que ignora pré-cadastro e vínculo (ex.: plantão). **Por quê:** plantão atende quem aparecer.

### AD-017 · Identidade por nível de confiança
2026-11-10 · ativa · Muda: RN-ID-05..07, RN-FILA-05
Conta nasce não verificada e já usa o app; vira verificada quando o documento é conferido presencialmente; gov.br depois do piloto; biometria reavaliada depois. **Por quê:** lançar sem depender da prefeitura. Discovery: [identidade](features/mvp-filas/discovery-identidade.md).

### AD-018 · Inscrever outra pessoa
2026-11-10 · ativa · Muda: RN-LE-05, RN-LE-06
O app pergunta "para quem é?"; classificação, prioridade e falta são da pessoa atendida; sem cadastro de dependentes. **Por quê:** pais marcam para filhos, familiares para idosos.

### AD-019 · E-mail obrigatório; recepção redefine acesso
2026-11-10 · ativa · Muda: RN-ID-01
**Por quê:** parte do público não lembra o e-mail. WhatsApp depois do MVP.

### AD-020 · Contingência
2026-11-10 · ativa · Muda: RN-CONT-01, RN-CONT-02, RN-CONT-04
Lista do dia impressa, chamada pelo papel e reconciliação na volta, com motivo e sinais de vida. **Por quê:** o piloto não tem alta disponibilidade.

### AD-021 · Sair da fila por pulos sempre gera falta, anulável
2026-11-10 · ativa · Muda: RN-CHAM-03, RN-FALTA-02
**Por quê:** o sistema não distingue quem foi embora de quem não ouviu; a recepção corrige o caso injusto.

### AD-022 · Destaque da TV configurável
2026-11-10 · ativa · Muda: RN-TV-07
Por unidade, padrão 10 s. **Por quê:** unidades de tamanhos diferentes.

### AD-023 · Limite da recepção sobre a prioridade
2026-11-10 · ativa · Muda: RN-RISCO-04, RN-PERF-03
A recepção dá prioridade só ao incluir no balcão (ou na 1ª presença de sem app) e tira a qualquer momento; ajustes que mexem na ordem vão ao relatório do gestor. **Por quê:** evitar subir quem já está na fila.

### AD-024 · Prioridade autodeclarada é conferida
2026-11-10 · ativa · Muda: RN-RISCO-04, RN-FILA-05
Aviso ao declarar; conferência visual ou por documento; vale nas próximas idas, exceto as com prazo. **Por quê:** autodeclaração aberta demais.

### AD-025 · Grupos de prioridade fixos no código
2026-11-10 · ativa · Muda: RN-RISCO-04
Lei 10.048 com a Lei 14.626/2023 (inclui mobilidade reduzida e doador de sangue). **Por quê:** sem tela de edição antes de saber se algum município precisa.

### AD-026 · Dois modos de marcação de especialidade
2026-11-10 · ativa · Muda: RN-ENC-05, RN-ENC-06
Requisição pelo app (paciente marca de casa) ou regulado pela central (agendador lança); integração com a regulação depois do piloto. **Por quê:** municípios diferem. Discovery: [regulação](features/mvp-filas/discovery-regulacao.md).

### AD-027 · Prioridade da pessoa atendida
2026-11-10 · ativa (a confirmar no D5) · Muda: RN-RISCO-04
A do acompanhante não passa ao atendido; criança de colo atendida mantém a prioridade.

### AD-028 · Um app só, da empresa
2026-11-10 · ativa · Muda: constituição
O Fila Saúde é uma central de filas para atendimento público; nunca um app por prefeitura. Publicação nas lojas no D10.

### AD-029 · Linha de base e sucesso do piloto
2026-11-10 · ativa · Muda: RNF-MET-01
Linha de base por entrevista de 1 h com a recepção (D4); critérios: espera na unidade, % pelo app, faltas, avaliação da equipe. **Por quê:** sem tempo para observação dedicada.

### AD-030 · Perdão de atraso para quem esperou validação
2026-11-10 · **substituída por AD-050**
Contava o atraso pela hora do check-in, com prazo de 15 min. Criava a brecha de "congelar" o lugar.

### AD-031 · Remanejado de sessão pública escolhe a data
2026-11-10 · ativa · Muda: RN-REM-05
Sem encaixe automático: escolhe com preferência (com vaga, confirmado; lotada, topo da reserva). **Por quê:** o encaixe gerava falta por data não aceita, alcançava quem não tem app e ignorava exigências.

### AD-032 · Lista de espera bloqueia sessão pública do serviço
2026-11-10 · ativa · Muda: RN-LE-02
Uma entrada ativa por serviço vale também para sessão pública; o app explica.

### AD-033 · Contingência nas regras de falta e atraso
2026-11-10 · ativa · Muda: RN-CONT-01, RN-CONT-03, RN-SES-04, RN-ORD (atraso)
Aviso antes de encerrar com sinal perdido; registro tardio apaga faltas; chamadas do papel não contam para atraso; lista imprimível a qualquer momento, uso interno.

### AD-034 · Prioridade nova só vale após conferência
2026-11-10 · **substituída por AD-050**

### AD-035 · Pessoa sem app é pessoa local
2026-11-10 · ativa · Muda: modelo, RN-LE-04, RN-PRES-03
Registro no banco do município, vinculável pelo CPF. **Por quê:** o central fica só com quem tem conta.

### AD-036 · Risco e prioridade do lançado
2026-11-10 · ativa · Muda: RN-ENC-06, RN-RISCO-01
Agendador informa a classificação da regulação (padrão rotina); paciente com app declara prioridade pela Tela 5.

### AD-037 · Lançamento no dia e remoção
2026-11-10 · ativa · Muda: RN-ENC-06
Lançar com sessão aberta entra direto na fila; agendador remove lançamento não chamado, com motivo.

### AD-038 · Mudanças de configuração seguras
2026-11-10 · ativa · Muda: RN-ENC-07, RN-PUB-03
Serviço regulado não tem sessão pública; privada perde a dispensa; troca para regulado bloqueada com entradas ativas e converte o resto.

### AD-039 · "Não conferiu"
2026-11-10 · ativa · Muda: RN-FILA-05
Identidade que não confere tira da fila sem remanejamento nem falta; prioridade que não confere só é retirada. (A conferência é só na recepção desde a AD-054.)

### AD-040 · Falta antes da conferência vai ao responsável
2026-11-10 · ativa · Muda: RN-ID-06, RN-FALTA-01
Exceção: lançado regulado leva a falta pelo CPF da regulação. **Por quê:** evitar falta no CPF de um terceiro.

### AD-041 · "A vez passou" na etapa atual
2026-11-10 · ativa · Muda: RN-SES-02, RN-FALTA-01
No encerramento, quem já foi atendido numa etapa não leva falta; a falta por pulos segue valendo.

### AD-042 · Eventos de fila e CSV de métricas
2026-11-10 · ativa · Muda: RNF-MET-01, modelo
**Por quê:** sem isso o piloto termina sem a métrica principal.

### AD-043 · Modo manual na queda da unidade
2026-11-10 · ativa · Muda: RN-SES-05, RN-ETA-03
TV e todas as estações sem sinal por ~2 min suspendem "saia de casa" e estimativa. **Por quê:** a API no ar não sabe que a unidade chama pelo papel.

### AD-044 · Pergunta de autolesão no balcão
2026-11-10 · ativa · Muda: RN-RISCO-06
A recepção vê a pergunta só durante a aplicação, com CVV e SAMU no painel.

### AD-045 · "Outra data" e "Desistir"
2026-11-10 · ativa · Muda: RN-REM-03
**Por quê:** "Não vou poder ir" cancelava o remanejado na 1ª vez, contra a regra da recusa única.

### AD-046 · Vaga sem foto aceita é vaga segura
2026-11-10 · ativa · Muda: RN-ENC-04
Vale para remanejamento, reserva e troca.

### AD-047 · Reserva troca por vaga
2026-11-10 · ativa · Muda: RN-PUB-02, RN-LE-02

### AD-048 · Sem balcão em serviço regulado
2026-11-10 · ativa · Muda: RN-ENC-05
**Por quê:** a vaga é da regulação.

### AD-049 · Lançamento só liga a conta verificada
2026-11-10 · ativa · Muda: RN-ENC-06
**Por quê:** quem criou conta com CPF alheio receberia dado de saúde e poderia desmarcar.

### AD-050 · Pendência não tira a vez
2026-11-10 · **substituída por AD-054** · Substituía: AD-030, AD-034
Presente com pendência é elegível; o app manda passar na recepção; se chamado antes, o profissional confere. **Por quê:** o prazo do perdão punia quem esperava no balcão e exigia vigilância da recepção; os pulos já resolvem quem foi embora.

### AD-051 · Estrutura das specs
2026-11-10 · ativa · Muda: constituição
Specs por capacidade com só a verdade atual, regras "QUANDO … O SISTEMA DEVE …" com cenários, este registro curto de decisões, `changes/` para mudança grande, núcleo executável na fase 1 e checagem automática.

### AD-052 · Licença AGPL-3.0 e receita por município
2026-11-10 · ativa · Muda: constituição (produto)
O código passa de MIT para **AGPL-3.0** daqui em diante (o já publicado segue MIT). A receita é mensal por município: **hospedagem completa** (VPS do município, central e app; mínimo R$ 1.500) ou **taxa de conexão** à central e ao app para quem roda o backend por conta própria (valor no D7). Quem quiser operar sem a central e sem o app precisa de outro app com outro nome; a quem fizer isso, vende-se licença comercial. Pendências: CLA para contribuições e revisão do advogado (D5/D7). **Por quê:** código aberto para portfólio e comunidade, sem permitir fork fechado; o que gera receita (central, app publicado, marca e operação) não se copia do repositório. Discovery: [preço](features/mvp-filas/discovery-preco.md).

### AD-053 · Pré-cadastro com foto ligado por padrão
2026-11-10 · ativa · Muda: configuração da unidade (specs/modelo), RN-PRE-01
Toda unidade começa exigindo o pré-cadastro (foto do documento com foto e do Cartão SUS); o município pode desligar por unidade. Para a adesão de quem tem dificuldade com o celular, a implantação inclui uma **campanha de cadastro**: sessões públicas na unidade em que a recepção faz o pré-cadastro no balcão (RN-PRE-06). **Por quê:** conferência mais rápida e segura (foto × rosto × documento) e dados prontos na primeira ida; o atrito para o público de 60+ é compensado pela campanha. Plantão e sessões com dispensa seguem dispensando (RN-PUB-04).

### AD-054 · Conferência antes de entrar na fila presencial
2026-11-10 · ativa · Muda: RN-FILA-05, RN-ID-05, RN-PRE-03, RN-LE-06, RN-RISCO-03, RN-RISCO-04, permissões · Substitui: AD-050
Com pendência, o check-in pelo QR é **recusado** ("passe na recepção"); a pessoa segue remota, com o lugar que tinha. A recepção confere e **marca a presença na mesma ação**; a regra de atraso conta a partir dela. O app avisa antes da chegada para passar na recepção primeiro. O profissional só chama e atende; a estação não confere nada. Prioridade nova declarada por quem já está presente só vale depois de conferida. **Por quê:** na rotina real quem está na sala controla a fila e não confere documento; tira o estado "presente com pendência" e a conferência na estação; a brecha de "congelar" o lugar continua fechada (quem nunca entrou presencialmente não tem lugar presencial). Custo: num balcão lento, quem leu o QR antes de passar na recepção pode ser ultrapassado; acontece uma vez por pessoa e a campanha de cadastro (AD-053) reduz.

### AD-055 · Uma leitura do QR vale para todas as pessoas da conta
2026-11-12 · ativa · Muda: RN-PRES-01
Quem lê o QR marca a presença de todas as pessoas da conta com senha nas sessões abertas da unidade; cada uma tem o próprio resultado (presente ou pendente). Confirmada com a v0.1 (Q3); a conferência na 1ª ida (Q5) já era RN-ID-05 e AD-054. **Por quê:** quem leva o filho lê um QR só. Custo: quem marcou para alguém que não veio junto marca a presença dela; se ninguém aparecer na chamada, os pulos resolvem.

### AD-056 · Decisões da revisão de 2026-11-13
2026-11-13 · ativa · Muda: RN-TRI-04, RN-RISCO-01, notificações (specs/tv-e-avisos)
(1) **O atendimento é uma fila nova:** quem sai da triagem recebe o próximo número e entra atrás de quem já estava no atendimento, dentro do seu nível de risco e prioridade, com a mesma senha. (2) **Só o enfermeiro confirma risco:** o questionário do app é pré-triagem (sugerido); o agendador não confirma na alocação. Na triagem (fatia 3), o enfermeiro classifica pelas cores do Acolhimento com Classificação de Risco do Ministério da Saúde. (3) **Quem perde a vez** vai para o fim do seu nível de risco e prioridade. (4) **"Venha agora"** vale para todo remoto sem ninguém na frente, não só urgência confirmada. **Por quê:** decisões suas na revisão (RV8–RV11).

### AD-057 · Prazo de chegada depois do "venha agora"
2026-11-14 · parcial (substituída em parte pela AD-076: perder a vez agora é só não chegar no prazo, padrão 30 min) · Muda: AD-010, RN-ORD (atraso), RN-ETA-06
O remoto só perde a vez por chamadas feitas depois do fim do prazo de chegada (padrão 15 min, config da unidade), contado da hora em que recebeu o "venha agora". Quem nunca recebeu "venha agora" não perde a vez porque a fila andou. Quem estoura o prazo deixa de contar à frente dos outros. **Por quê:** com a regra antiga, o 10º remoto podia perder a vez porque o balcão andou rápido, sem nunca ter sido avisado para vir. Custo: em modo manual não há "venha agora", então remoto não perde a vez por atraso; quem decide é o pulo.

### AD-058 · Triagem pelo Manchester padrão (cinco cores)
2026-11-14 · ativa · Muda: AD-056 (2), RN-TRI-03, RN-RISCO-01
A triagem classifica pelas cinco cores do Sistema Manchester: vermelho (emergência, imediato), laranja (muito urgente, até 10 min), amarelo (urgente, até 60 min), verde (pouco urgente, até 120 min), azul (não urgente, até 240 min). O nível novo `muito_urgente` só vem da triagem; o questionário do app continua sugerindo quatro níveis. Laranja e amarelo confirmados são urgência confirmada (sempre primeiro), e laranja vem antes de amarelo. Vermelho: ver AD-059. **Por quê:** decisão sua, 2026-11-14 ("usa o protocolo manchester padrão"). Os tempos-alvo aparecem só como referência na estação; a fila não muda de ordem pelo tempo.

### AD-059 · Vermelho fica na unidade; encaminhar à emergência é à parte
2026-11-14 · ativa · Muda: AD-058, RN-TRI-03, RN-TRI-04
Vermelho na triagem põe a pessoa em 1º lugar no atendimento desta unidade, à frente do laranja (urgência confirmada de maior peso). Encaminhar à emergência é uma ação explícita do enfermeiro, só com vermelho, com confirmação: a triagem fecha, a pessoa sai da fila da unidade e a entrada fica concluída, com o evento `encaminhado_emergencia`. **Por quê:** decisão sua, 2026-11-14: muitas vezes a pessoa está na unidade e pode ser atendida ali; tirar da fila de imediato não faz sentido.

### AD-060 · Refazer o questionário em casa no dia, com alerta de declaração falsa
2026-11-17 · ativa · Muda: RN-RISCO-03, RN-PIORA-01 (substitui a provisória I9)
Quem está na fila do dia ainda em casa refaz o questionário pelo app e o risco sugerido sobe na fila, como a RN-PIORA-01 já dizia; na unidade continua valendo "meus sintomas pioraram". A 1ª pergunta do questionário (inscrição, lista e refazer) avisa que as respostas mudam a ordem da fila e que informar sintoma falso para passar na frente pode ser crime de falsidade ideológica (art. 299 do Código Penal); o texto aguarda a revisão jurídica (D5). **Por quê:** decisão sua, 2026-11-17 ("precisamos seguir a spec. MAS, devemos alertar do crime de falsidade ideológica pra ninguém passar um sintoma ou algo do tipo que não seja verdade").

### AD-061 · Acolhimento do técnico volta para o enfermeiro classificar
2026-11-17 · ativa · Muda: RN-PERF-05, RN-TRI-03
O técnico de enfermagem chama na estação de triagem para o acolhimento e os sinais vitais, mas não manda cor (a API recusa). Ao finalizar, a pessoa volta presente à fila da triagem, marcada como acolhida; quem classifica (enfermeiro) a chama antes dos outros e a manda para o atendimento com a cor. O técnico não chama de novo quem já acolheu. **Por quê:** decisão sua, 2026-11-17 ("volta para o enfermeiro"): a classificação de risco é ato privativo do enfermeiro (Cofen 661/2021) e a pessoa não pode ir ao atendimento sem ela.

### AD-062 · Captcha: Cloudflare Turnstile, já na v0.1 (inscrição pública e login acima do teto)
2026-11-18 · ativa · Muda: RN-ID-07
O captcha da RN-ID-07 é o Cloudflare Turnstile (grátis, sem limite de pedidos, quase sempre invisível). No app, entra por uma WebView que carrega uma página do widget num domínio nosso; a API confere o token na Cloudflare antes de inscrever em sessão pública. Se o desafio falhar no aparelho, a pessoa recebe um aviso e é levada à recepção. O Turnstile manda IP e sinais do aparelho à Cloudflare (EUA): é transferência internacional (LGPD, art. 33), que entra no contrato com o município e no aviso de privacidade (D5). O mesmo captcha serve ao login do app e do painel passado o teto de erros (AD-064); no painel e na prévia web do app, o widget entra direto na página. O token vai no cabeçalho `X-Captcha-Token` e vale uma vez. Sem token, a API responde `captcha_required` e o cliente mostra o captcha; token recusado é `captcha_failed`, e o cliente só mostra o aviso, sem reenviar sozinho; na inscrição, a Cloudflare fora do ar é 503 `captcha_unavailable` (detalhes em CP1 e CP2 das [decisões para revisar](features/mvp-filas/decisoes-para-revisar.md)). Em produção, a API recusa subir com as chaves de teste da Cloudflare. **Entra já na v0.1.** **Por quê:** decisão sua, 2026-11-18, depois do [discovery do captcha](features/mvp-filas/discovery-captcha.md): segura melhor que a prova de trabalho e bate com o que um edital espera. Primeiro ficou para depois da v0.1 ("não acho que precisamos pra essa v0.1 ainda"); no mesmo dia, com o teto do login pedindo captcha, virou "mete marcha direto no Cloudflare mesmo (já que é gratuito)".

### AD-063 · Contagem de tentativas no Postgres (UNLOGGED, chave em HMAC)
2026-11-18 · ativa · Muda: RN-ID-04, RN-ID-07
A contagem de senhas erradas e de CPFs informados fica numa tabela UNLOGGED (`attempt`) do banco central, comum a todas as instâncias da API, e não mais na memória do processo. A chave é o HMAC (SHA-256 com o segredo da API) de CPF, login ou IP, nunca o valor. A linha some quando vence; os erros do login, depois de 7 dias sem tentativa (quem espaça os erros para escapar tenta no máximo 4 senhas por semana). O limitador do próprio better-auth segue em memória (janela de segundos). **Por quê:** decisão sua, 2026-11-18, depois do [discovery do armazenamento](features/mvp-filas/discovery-tentativas-armazenamento.md): não quebra com mais de uma instância nem num deploy, não acrescenta serviço (sem Redis, PD-07), e UNLOGGED deixa as contagens fora do WAL, do backup e das réplicas.

### AD-064 · Bloqueio do login pelo par (login, IP), com teto por login que pede captcha
2026-11-18 · ativa · Muda: RN-ID-04
5 senhas erradas seguidas bloqueiam o par (login, IP) por 15 min, e não mais o login inteiro: quem erra de propósito bloqueia só o próprio par, e o dono do login, de outro IP (o da UBS), entra. No IPv6 conta o bloco /64. Contra quem troca de IP (VPN, botnet), há um teto por login: passadas 30 senhas erradas numa hora, somando os IPs, o login pede captcha (AD-062) a todos até a hora passar. O IP é só o que a API resolve pelos proxies de `TRUSTED_PROXIES`; o `X-Forwarded-For` do cliente é ignorado. **Por quê:** decisão sua, 2026-11-18 ("acho que IP é melhor", com a dúvida da VPN), depois do [discovery da contagem por IP](features/mvp-filas/discovery-bloqueio-por-ip.md): bloquear só por IP derrubaria a UBS inteira (NAT) e os vizinhos de operadora (CGNAT), e só por login deixava qualquer um trancar o "gestor".

### AD-065 · Regras e valores das tentativas de login e de CPFs informados
2026-11-18 · ativa · Muda: RN-ID-04, RN-ID-07
**Login** (app pelo CPF, painel pelo login do município; o login por e-mail fica fechado nos dois): 5 senhas erradas seguidas do mesmo par (login, IP) bloqueiam o par por 15 min inteiros (AD-064). Não há janela: só acertar zera, e espaçar os erros não escapa (até 7 dias sem tentativa, AD-063). Só senha errada conta; corpo inválido e login ou senha vazios, não. A tentativa é reservada antes de conferir a senha: pedidos em paralelo não passam do limite e ouvem "espere alguns segundos"; cada pedido solta a própria reserva, que vence em 1 min se o pedido cair. Teto por login: 30 senhas erradas por hora, somando os IPs; passado o teto, o login pede captcha (AD-062), e acertar não zera o teto; quem erra depois de resolver o captcha também conta (a janela segue cheia enquanto o ataque continua), e um token que a Cloudflare recusa conta como erro no par (com a Cloudflare sem responder, não conta). Sem IP no pedido, esses pedidos dividem um par. **Inscrição:** 20 CPFs de outras pessoas por conta por hora, em janela deslizante (a resposta diz se o CPF tem conta). **Os valores são de partida** (5, 15 min, 30 por hora, 20 por hora), sem medição com uso real; reajustar com o piloto se for preciso. **Por quê:** decisão sua, 2026-11-18 ("siga a convenção base e depois reajustamos se necessário"); era a NC5 das decisões para revisar. Discoveries: [armazenamento](features/mvp-filas/discovery-tentativas-armazenamento.md), [captcha](features/mvp-filas/discovery-captcha.md), [IP](features/mvp-filas/discovery-bloqueio-por-ip.md).

### AD-066 · Docs públicas com Fumadocs no site, referência gerada do OpenAPI
2026-11-18 · ativa
As docs ficam no `apps/web`, em `/docs`, com o Fumadocs (o mesmo Next 16 + Tailwind do site). São guias em MDX, em português, para quem integra, e a referência de cada rota da API, gerada dos `apps/api/openapi/v{n}.json`, um por versão (`npm run docs:openapi`), que sai das próprias rotas. A referência cobre toda a `/v1` menos as rotas de teste e as do better-auth (o login entra nos guias), agrupada por quem usa: Município, Paciente, Painel, TV e Sistema. Caminhos e campos ficam em inglês, como no código. **Por quê:** decisão sua, 2026-11-18 (DOC1, DOC4 e DOC5 do [plano das docs](arquivo/planos/docs-api/plan.md)): mesma pilha do site, sem serviço pago, e a referência não fica para trás do código.

### AD-067 · Schemas Zod declarados nas rotas do Fastify
2026-11-18 · ativa
Cada rota declara os schemas de `packages/schemas` no próprio Fastify (`params`, `querystring`, `body`, `response`). O Fastify valida a entrada antes do handler, com o mesmo erro `invalid_input` com campos de antes; id malformado no caminho é 404. A resposta passa pelo schema (fora dele é 500 com log). O município e o login do painel são conferidos antes do schema, no `preValidation`. Um teste falha se uma rota da `/v1` ficar sem schema, e outro se o `v1.json` no git ficar para trás das rotas. **Por quê:** decisão sua, 2026-11-18 (DOC2 do [plano das docs](arquivo/planos/docs-api/plan.md)), entre declarar no Fastify, manter um catálogo à parte ou exportar a descrição de cada rota: o schema que valida é o que documenta, sem lista para manter.

### AD-068 · Versões da API: o que quebra vai para uma nova, a anterior fica 6 meses
2026-11-18 · ativa
A versão é um número no começo do caminho (`/v1`, `/v2`… `/v{n}`), sem nenhuma versão tratada como fixa. Mudança que só acrescenta (rota nova, campo novo na resposta, campo opcional no corpo) fica na versão atual. Mudança que quebra vai para a próxima (`/v{n+1}`), lançada junto com o app que já a usa. A anterior continua no ar por 6 meses depois disso, com os cabeçalhos `Deprecation` e `Sunset`. Como cada versão vira um documento e uma referência está na DA9 das [decisões para revisar](features/mvp-filas/decisoes-para-revisar.md). **Por quê:** decisão sua, 2026-11-18 (DOC3 do [plano das docs](arquivo/planos/docs-api/plan.md)): o app antigo continua no celular de quem não atualizou, e a mudança no app sai junto com a da API, então os 6 meses contam do lançamento. "v1 e v2 não são fixas, as vezes podemos estar na v5" (2026-11-18).

### AD-069 · Domínios de produção: `api.filasaude.com.br` e `<município>.filasaude.com.br`
2026-11-18 · ativa
O app do paciente fala com a API em `https://api.filasaude.com.br` (o município no caminho); o painel e a TV, em `https://<município>.filasaude.com.br` (o município no subdomínio). A homologação segue o mesmo desenho em `https://api.homolog.filasaude.com.br` e `https://<município>.homolog.filasaude.com.br`. As docs mostram os endereços de produção, os locais em dev e os de homologação no build dela (`DOCS_API_URL` e `DOCS_PANEL_URL`), sem endereço fixo nos guias (`{{API_URL}}` e `{{PANEL_URL}}`); a referência da API lista os três ambientes. **Por quê:** decisão sua, 2026-11-18 ("exatamente isso"), ao ver que as docs mostravam `localhost` fixo; a homologação, "pode seguir com esses endereços de homolog". Substitui a DA7 das decisões para revisar.

### AD-070 · Decisões do alinhamento de 2026-11-19
2026-11-19 · ativa · Muda: — (o código já segue)
Aprovadas como estavam em decisoes-para-revisar: (1) **CA1:** e-mail obrigatório no cadastro. (2) **F1:** idoso (60+ e 80+) não gera pendência de prioridade no check-in; a idade vem da identidade conferida. (3) **S5:** prioridade declarada no balcão vale na hora, conferida pela recepção. (4) **RV1:** CPF já cadastrado só é aceito com a mesma data de nascimento ("outra pessoa": também o mesmo primeiro nome, sem acento); senão `409 person_mismatch`, sem dizer o que diverge. (5) **RV2:** até 5 inscrições ativas por conta em cada sessão. (6) **PD-21:** senha com no mínimo 8 caracteres; 5 erros seguidos bloqueiam por 15 min (hoje pelo par login e IP, AD-064 e AD-065). (7) **G7:** envio de push dentro do processo da API, a cada 60 s; vira processo próprio antes do piloto. (8) **I3:** vínculo e pré-cadastro não exigidos na lista de espera até a fatia 5. **Por quê:** decisões suas, 2026-11-19 ("ok").

### AD-071 · `google-services.json` fora do git; no EAS, variável de arquivo
2026-11-20 · ativa · Muda: G6
O projeto EAS fica na organização `fila-saude` (pacote `br.com.filasaude.app`). O `apps/mobile/google-services.json` não vai para o git: cada dev usa o do seu Firebase; o EAS Build lê o arquivo da variável secreta `GOOGLE_SERVICES_JSON` (`app.config.ts`, com o arquivo local como alternativa). A chave da conta de serviço do Firebase (`*-firebase-adminsdk-*.json`) vai só para as credenciais do EAS. **Por quê:** decisão sua, 2026-11-20 ("faz mais sentido cada um inicializar seu próprio firebase"), num repositório público. A doc da Expo diz que o arquivo pode ir para o git (só tem identificadores públicos); fica fora mesmo assim.

### AD-072 · Rechamar também manda push
2026-11-20 · ativa · Muda: G5, tv-e-avisos
Cada rechamada vira um aviso "chamando você de novo! senha X", com a sala e a unidade, como o "sua vez". **Por quê:** você, 2026-11-20, testando no celular: "quando chamo novamente, não notifica". O G5 tinha deixado a rechamada de fora porque a TV e a tela já mostram, mas quem espera em casa ou longe da TV só fica sabendo pelo push. Sem limite: cada toque em "rechamar" é um aviso, como cada chamada na TV.

### AD-073 · Push no Android: sempre o coração azul, sem imagem grande
2026-11-23 · ativa · Muda: G13
Todo aviso de push no Android leva só o símbolo do coração com a cruz (o do painel), como ícone pequeno (`assets/notification-icon.png`, branco) pintado com o azul `#1a6fd1` (`color` do plugin `expo-notifications`). Sem imagem grande (`largeIcon`). **Por quê:** você, 2026-11-23: "use sempre o símbolo do coração azul" e "precisa estar em todas notificações push". Com título e texto, a Expo manda uma mensagem de notificação do FCM: com o app fechado ou em segundo plano quem mostra é o Android, que usa o ícone pequeno do manifesto e ignora a imagem grande; ela só aparecia com o app aberto. A proposta com o Dr. Lino como imagem grande foi recusada. Avisos só de dados, com uma tarefa em segundo plano montando cada aviso, ficam de fora: mais código, e o Android pode atrasar no modo soneca.

### AD-074 · Push sai na hora do evento; chamada que perdeu a hora não sai
2026-11-23 · ativa · Muda: AD-070 (G7), G14
O aviso continua gravado na outbox, na mesma transação do evento (PD-49). Logo depois da resposta de cada escrita com município (mesmo com erro na resposta), a API envia os pendentes dele, sem segurar a resposta (`sendAfterWrites`, hook `onResponse`); pedidos durante um envio do mesmo município viram uma rodada a mais. A varredura de 60 s (G7) fica para as novas tentativas e os avisos do tempo ("saia de casa", "venha agora"). No envio, olhando o histórico da entrada no banco, não sai a chamada ("sua vez" ou rechamada) seguida de um "pulado" nem a seguida de uma chamada que ainda vale (enviada ou pendente); fica como `stale`. Com o envio na hora, chamada e rechamada saem cada uma no seu momento; só as atrasadas juntas (a Expo caiu, envio que falhou) viram uma, a última. A chamada só sai enquanto a fila do dia espera a pessoa entrar na sala daquela chamada (`awaitedItems`: item `called` sem o "Compareceu"); atendida, pulada, já na sala ou chamada em outra etapa, fica como `stale`. "Saia de casa" e "venha agora" só saem enquanto a pessoa espera em casa na mesma etapa (`remoteItems`). Sessão fechada ou cancelada não espera ninguém. "Saia de casa" e um "venha agora" antigo não saem depois de um "venha agora" da mesma etapa que ainda vale, nem um "pulado" depois de uma chamada mais nova (em qualquer estado). Erro no envio sempre conta como tentativa: antes da chamada à Expo, com a mesma espera crescente; depois dela, a reserva de 5 min vence sozinha e, esgotadas as tentativas, o aviso fica `unconfirmed` (pode ter chegado), não `failed`. A Expo tem 10 s para responder e mais 10 s para o corpo; com o 200 e o corpo travado, o lote conta como enviado (nada sai duas vezes); corpo lido sem os recibos é falha. O resultado de cada aviso é gravado logo depois da Expo, antes de apagar os aparelhos recusados. O envio na hora e a varredura seguem enquanto o lote vier cheio (100). A ordem dos avisos é a de gravação (`notice.seq`), não `created_at`, que empata na mesma transação. O estado é lido fora da trava da sessão: uma mudança entre a leitura e o envio ainda deixa sair um aviso. **Pedido seu**, 2026-11-23 ("pq nn corrigiu a questao da fila?"): a nova tentativa de uma chamada não sai para quem já foi atendido. No desligamento, a API espera os envios em andamento e não começa outros. **Por quê:** você, 2026-11-23 ("faz o envio na hora do evento"): com a varredura, o "é a sua vez!" chegava até 60 s depois, e os avisos do mesmo minuto chegavam juntos e fora de ordem. Substitui a G14.

### AD-075 · 80+ antes dos demais idosos, sem hierarquia entre grupos (vagas dos idosos)
2026-11-23 · ativa · Muda: RV7, RN-ORD (fila-do-dia), lista-espera (ordem da sugestão)
Segue a lei: entre as pessoas idosas, os maiores de 80 anos vêm antes (Lei 10.741/2003, art. 3º, § 2º, incluído pela Lei 13.466/2017); entre os grupos da Lei 10.048/2000 não há hierarquia. Antes o código punha o 80+ antes de todos os grupos. Comparando duas pessoas de cada vez as duas regras formam um ciclo (80+ antes de 60–79, os dois empatados com uma gestante), então a regra vale na fila inteira (`orderItems`, `orderSuggestions`): já em ordem, dentro de cada bloco de quem tem prioridade com a mesma urgência e o mesmo risco, as vagas ocupadas por idosos vão primeiro aos 80+, cada grupo na ordem da senha (ou da data, na lista de espera); os outros grupos ficam no lugar da senha, inclusive o idoso de 60-79 que também é de outro grupo (aprovado por você em 2026-11-24); o 80+ de outro grupo continua com a vaga de idoso. O 80+ já chamado na etapa segue com a vaga que ocupou, pela chave da hora da chamada (a triagem pode mudar o risco e o número dele depois): o idoso de 60-79 que ele passou fica com o lugar dele, e a ordem não muda depois de cada chamada. Se ele volta a esperar na etapa (pulo, "Vou sair"), deixa de guardar a vaga e ocupa uma só pelo lugar de agora. O 80+ que a janela protegida trava atrás de um idoso de 60-79 não tira a vaga dele (as vagas se repartem entre quem já pode ser chamado). As vagas valem na ordem de chamada da estação, na sugestão de alocação e na posição de quem está em casa (estimativa, "saia de casa" e "venha agora"), para o 80+ em casa ser avisado na hora certa (você, 2026-11-24). Como as vagas só trocam idosos entre si, a posição dos outros grupos e de quem não tem prioridade não muda; a do idoso de 60-79 pode piorar quando entra um 80+, como já piora a de quem não tem prioridade quando entra alguém com prioridade. Chamar outra pessoa não tira a vez de ninguém (AD-076), então as vagas não entram na perda de vez. **Por quê:** você, 2026-11-19 ("o que a lei mandar") e 2026-11-23 ("é só seguir o que está previsto em lei"). Confirmar a leitura com o advogado (D5).

### AD-076 · Perde a vez só quem não chega no prazo; 2 pulos tiram da fila
2026-11-24 · parcial (o fim da fila e a urgência: AD-100) · Muda: AD-010, AD-057, RN-ORD (atraso), RN-ETA-06, RN-CHAM-03, RN-SES-02, RN-FALTA-01, RN-FALTA-02, RN-CONT-03
Chamar outra pessoa não tira a vez de ninguém. O remoto perde a vez só quando recebe o "venha agora" e não chega no prazo de chegada (padrão 30 min, antes 15; config da unidade); o aviso diz o prazo, e quando o prazo acaba ele recebe uma vez o push "você perdeu a vez". Ao chegar depois, vai para o fim. Quem chega no prazo mantém o lugar, sejam quais forem as chamadas feitas nesse tempo, mas a vez não é intocável: urgências e prioridades que chegam passam à frente pela ordem de sempre. O relógio do prazo para durante um período de contingência registrado (uma queda de 10 min estende o prazo em 10 min). "Não compareceu": no 1º, a vez fica guardada: volta atrás dos próximos K e é chamado de novo (como antes); no 2º do dia, somando as etapas, sai da fila com falta, anulável pela recepção (AD-021), também com urgência confirmada (antes o 2º voltava a remoto e só o 3º tirava da fila). Falta no encerramento: quem perdeu o prazo e não foi atendido no dia; perdeu o prazo e foi atendido depois não é falta. Sem "venha agora" (modo manual, varredura fora do ar) não há prazo: quem não vem é remanejado sem falta. A urgência confirmada não perde a vez pelo prazo, mas, se não chegar até o encerramento, leva falta como os outros (você, 2026-11-24, PV6 e PV7). O push "perdeu a vez" sai mesmo durante uma queda ainda não registrada; a correção aprovada é o sistema perceber a queda sozinho (sem sinal da TV e das estações, RN-SES-05, ou com a varredura parada) e parar o relógio do prazo, (você, 2026-11-24, PV5). A queda percebida: só depois do primeiro sinal da unidade na sessão; com TV pareada (que já deu sinal na sessão), só a TV conta e 2 min sem ela é queda; sem TV, contam as estações, com 10 min de silêncio, porque o navegador pode congelar a aba da estação em segundo plano (você, 2026-11-24, opção 2 da revisão da #37); com o sinal parado e a queda ainda não confirmada, o atraso de quem está a caminho espera (não vai para o fim nem recebe "perdeu a vez"); o sinal parado é julgado pela folga da fonte no giro (TV 45 s, estações 100 s), pela folga mais um giro na hora da ação, ou pela varredura parada há mais de 2 min, sem consultar o sinal ao vivo: um sinal que volta só conta no giro seguinte, e com TV quem perde o prazo nos primeiros ~105 s de uma queda vai para o fim, anulável pela recepção (você, 2026-11-24, QP7); a queda vai do último sinal até o giro da varredura que vê o sinal de volta (ou até ninguém mais chamar); o servidor reiniciado depois de mais de 3 min fora do ar também é queda, até o primeiro giro depois da volta; em modo manual nenhum aviso de tempo sai e o app manda procurar a recepção, sem esconder o check-in (você, 2026-11-24, QP1 a QP5). Estação em pausa ou fechada não conta na queda percebida (você, 2026-11-24, QP6; regras na AD-077), e a TV ou a estação aberta sem sinal aparece numa faixa no painel da unidade (você, 2026-11-24, QP2; RN-SES-07). **Por quê:** você, 2026-11-24 ("se uma gestante for chamada, isso nao pode fazer com que a Bia perca a vez. A Bia só pode perder a vez se nao chegar a unidade no prazo estimado ou se for chamada diversas vezes e nn comparecer"; "Esse prazo precisa ser relativamente longo"; "chama a primeira vez, se nao compareceu, atende o próximo e ela fica com a vez guardada, portanto, vai ser chamada novamente (segunda vez), se nao compareceu, é dada falta, pode sair da fila"; "se nao foi das 2 vezes, tira da fila"; push no fim do prazo: "manda o push"). Com a regra antiga, perder a vez dependia de comparar a pessoa com quem foi chamado, o que as vagas dos idosos (AD-075) tornavam ambíguo.

### AD-077 · Pausa avisada, fechar a estação e horário em faixas
2026-11-24 · ativa · Muda: RN-EST-05, RN-EST-06, RN-EST-07, RN-SES-05, RN-SES-06, RN-ETA-06
A pausa nunca pega ninguém a caminho: ou é planejada (o horário da sessão é um conjunto de faixas, e o vão entre elas é a pausa de todas as estações), ou é avisada na hora e só começa depois do prazo de chegada da unidade. A pausa é por estação; a fila da etapa só para quando todas estão em pausa. A volta é opcional, e o app mostra "pausa, volta às 13:00". Fechar é a estação deixar de atender na sessão (o médico foi embora); pode reabrir. Estação em pausa ou fechada não conta como queda (QP6 da AD-076). Detalhes aprovados (você, 2026-11-24): a volta em minutos conta do início da pausa; com pausa marcada ou em curso, pausar de novo é recusado (volte ou desmarque antes); a estimativa soma todas as pausas no caminho da espera; a estação em pausa com volta conta na capacidade da fila, e a que para sem volta antes da vez, não; com a unidade sem sinal não pausa, e uma queda que começa depois de marcada a pausa pode fazer quem vem chegar e esperar a volta (PA1, PA3, PA4); na hora da pausa (PR própria, depois desta), quem estava a caminho e chegou sem ser chamado: o profissional escolhe atender antes (a pausa e a volta andam) ou pausar agora, e a pessoa recebe uma justificativa por escrito e continua na frente da fila ("o médico sabe se aquela pessoa realmente tem urgência; se não, cabe a pessoa entender, quem está do outro lado também é humano e precisa de uma pausa", opção C); quem está a caminho não vê a pausa do consultório no tempo, só o intervalo da sessão (PA6); a urgência confirmada que passou do prazo sem chegar não segura a pausa (PA5; o limite de 2 "venha agora" para ela vem numa PR própria); quem já recebeu "venha agora" continua com ele, e o "venha agora" só sai até a hora que não sobreponha a pausa; sem hora de volta, o app não mostra tempo, não manda "saia de casa" e diz "pausa por tempo indeterminado"; depois de uma pausa (ou de "voltar agora" e reabrir), o silêncio da queda percebida conta da volta; desmarcar uma pausa que não começou não muda essa conta; em pausa, "finalizar e chamar o próximo" só finaliza. Fechar a última estação do atendimento encerra a sessão, e a última da triagem encerra para quem espera a triagem e a sessão para de aceitar gente nova até reabrir a triagem (você, 2026-11-25, opção 1: pular a triagem tiraria a classificação de risco), os dois com confirmação (você, 2026-11-25: "no caso de fechar a estação, realmente fechou. a menos que tenha sido feita uma pausa").  **Por quê:** você, 2026-11-24 ("não é pra ter uma pausa se tem gente a caminho, portanto, deve-se sinalizar um intervalo de pausa NA CRIACAO da sessao. Ou sinalizar a pausa pra daqui a 30min"; "o horário de funcionamento deve ser um conjunto de intervalos"; "fechar e pausar tem diferencas").

### AD-078 · Detalhes da pausa e do fechar aprovados na revisão de 2026-11-26
2026-11-26 · ativa · Muda: RN-SES-01, RN-EST-06, RN-EST-07 (detalha a AD-077)
Revisão das decisões provisórias das fatias 2 a 5 da pausa, com um exemplo de cada caminho. **Mudaram:** (FE1) fechar a última estação do atendimento encerra a sessão só se quem opera também gere a unidade; quem só opera a estação vê "Esta é a última estação aberta do atendimento: fechá-la encerraria a sessão, e isso é com a gestão da unidade. Peça na Fila do dia." e a API recusa com 403 (você: "fechar sessão é raro, já que geralmente tem data e horário de término"); a última da triagem continua fechando com quem opera. (OC9) a estação guarda se quem a opera classifica (gravado a cada ação na triagem): o Acolhimento do técnico não conta como "outra estação chamando" para quem já foi acolhido, então essa pessoa recebe a justificativa e a pergunta "atender antes?" ("justo, pode aplicar"). (OC8) a justificativa de quem é o único segurado pela pausa diz "a sua vez vem logo na volta, às 13h32, respeitando as prioridades da lei" (sem hora: "quando o atendimento voltar, respeitando as prioridades da lei"), porque na volta a prioridade legal ainda passa à frente. **Ficam como estão:** 3 min para responder a pergunta (PA7); com várias pessoas no prazo, a estação pergunta de novo a cada uma ("às vezes o caso do Carlos não é urgente, e aí cabe o médico decidir", OC1); com duas ou mais, "você não perdeu o lugar: quem chegou no prazo é atendido primeiro na volta" (OC10); os textos sem gênero ("Atender Bia", OC2); a faixa "Pausa ao finalizar" com **desmarcar a pausa** (OC4); o app sem o nome da estação (OC6); a hora "13h32" no app e no push, como as outras (PM1, OC5); os textos da confirmação de fechar a última estação (FE2).

### AD-079 · Revisão da PR da pausa: volta em minutos anda, faixas na API e na edição, nome da TV
2026-11-30 · ativa · Muda: RN-EST-06, RN-SES-06, RN-SES-07 (detalha a AD-077 e a AD-078)
Revisão das decisões provisórias da PR da pausa e do fechar, uma por uma, com um exemplo de cada caminho. **Mudaram:** (PE1) a pausa que chega com paciente em atendimento começa quando ele sai; se a volta foi dada em minutos, a pausa anda inteira (pausa de 30 min marcada para 12:00, consulta até 12:35: pausa das 12:35 às 13:05); se foi dada em horário, a volta fica fixa e, se o atendimento passa dela, não há pausa ("o correto é só começar a pausa depois que ela fechar o atendimento, então mantém o intervalo mas o horário muda", e depois: "depende do que ela digitou"). (PM2) o app só mostra a pausa quando ela começa; a pausa à frente continua somada na estimativa, sem a faixa "pausa às 13h02". (OC7) com "atender antes de pausar", a estimativa trata a pausa como já começada enquanto o atendimento dura: ninguém da etapa recebe "venha agora" nesse tempo. (OC11) a última estação da etapa a entrar em pausa sempre pergunta "atender antes?" por quem chegou no prazo e não foi chamado, mesmo quem recebeu o "venha agora" depois de a pausa ser marcada ("não podemos deixar a pessoa esperando para nada"); a estação que pausa com outra ainda chamando continua perguntando e não manda a justificativa. (HF1) a API recebe o horário como a lista de faixas, no lugar de início e fim (ainda ninguém integra: muda a v1). (HF3) "Editar sessão" edita o horário, com as faixas, enquanto a sessão não abriu; os inscritos recebem push com o horário novo e o app mostra. (HF4) a série de sessões que se repetem leva as faixas. (AS3) a TV ganha um nome no pareamento e a faixa de alerta mostra o nome; a TV antiga, sem nome, aparece como "TV" até alguém dar um. **Ficam como estão:** a consulta que atravessa o intervalo fica fora do tempo médio (PE2; a média com sessões anteriores segue pendente, G9/G10); a capacidade com todas em pausa sem volta (PE3); a volta antes do início da pausa é recusada (PZ2); o servidor calcula quando a pausa começa (PZ4); o remanejado pela triagem fechada libera a vaga para a reserva (FE3); outra estação fecha entre a tela carregar e o toque: avisa e o toque seguinte confirma (FE4); a previsão da volta no "atender antes?" (OC3); faixas encostadas são recusadas (HF2); "adicionar horário" sugere 1 h depois, com 4 h (HF5); o app mostra as duas faixas (HF6); alerta com a TV 2 min e a estação 3 min sem sinal (AS1; com o WebSocket, na próxima PR, fica quase instantâneo); a estação que nunca deu sinal entra no alerta 3 min depois da abertura (AS2); só quem tem ação da fila na unidade vê a faixa (AS4).

### AD-080 · Um aviso só, 30 min antes da vez e sem volta; revisão das escolhas da AD-079
2026-11-30 · ativa · Muda: RN-ETA-03, RN-ETA-06, RN-ORD-02, RN-EST-06, RN-SES-06
**Aviso único:** sai o "saia de casa"; o "venha agora" é o único aviso, quando a vez da pessoa está a 30 min pelo tempo estimado (o prazo de chegada da unidade), e não tem volta: a partir dele o lugar fica guardado e a pausa não pega a pessoa (você, 2026-11-30: "só é pra ter UM aviso, 30min antes da vez da pessoa. E a partir do momento que esse aviso é disparado, não tem volta, pq tem toda a logística da pessoa ter saído de casa"). Ex.: a Bia é a 6ª, a sala atende uma a cada 10 min: o aviso sai quando ela é a 3ª. Substitui a RV-PM1 ("a hora de sair mudou"), que some com o aviso único. **Revisão das escolhas provisórias da AD-079:** aprovadas como estão a RV-PM3 (a pausa que a conta já considera, com a sala ainda atendendo, só aparece no app quando a sala para), a RV-OC1 (só quem recebeu "venha agora" e chegou no prazo segura a pergunta "atender antes?"; quem veio por conta própria espera a volta), a RV-HF3 (o push "o horário mudou", sem o serviço; trocar o profissional não avisa) e a RV-AS3 (nome obrigatório na TV nova, até 40 letras). **Mudaram:** (RV-PM2) com a pausa à frente sem hora de volta, o app mostra o tempo até a pausa começar, no lugar de "sem previsão" (quem tinha "saia de casa" lê "a hora de sair mudou", até o aviso único tirar esse caminho); (RV-HF1) a sessão que a API devolve traz também as faixas, além de início, fim e intervalos.

### AD-081 · Detalhes do aviso único (UN1 a UN6)
2026-12-01 · ativa · Muda: RN-ETA-03, RN-ETA-06, RN-ORD-04, RN-EST-06 (detalha a AD-080)
Revisão das escolhas da implementação do aviso único, uma por uma, com uma cena de cada caminho (você, 2026-12-01). **Ficam como estão:** (UN1) um número só na unidade, "Aviso 'venha agora' e prazo de chegada": o aviso sai a esse tempo da vez e a pessoa tem esse tempo para chegar; (UN2) com a sala em pausa com volta, o aviso sai quando a vez, contando o resto da pausa, fica a menos do prazo; (UN4) a quem recebeu o aviso, o app mostra a senha e "chegue até 9h30" no lugar da posição; (UN5) o push diz "faltam cerca de 20 min para a sua vez… chegue até 10h30", e "você é o próximo" sem ninguém à frente; (UN6) o **Pausar** com gente a caminho começa depois do prazo da unidade (a enfermeira que toca às 10:00 pausa às 10:30), e ninguém que saiu de casa encontra a sala parada. **Mudou:** (UN3) quem passou do prazo só perde a vez quando a vez dele chega, ou seja, quando ninguém que ainda conta vem antes dele; depois do push "perdeu a vez", não há volta. Passado o prazo com gente à frente, o app diz "venha o quanto antes". Ex.: Caio recebe às 9:00 ("faltam cerca de 20 min"), uma consulta demora e às 9:31 ainda há 1 na frente: ele chega e mantém o lugar. No encerramento, quem recebeu o aviso, passou do prazo e não veio leva falta, como na AD-076.
### AD-082 · Tempo real por WebSocket puro, o giro de 5 s e a queda guardada na pausa (PE4)
2026-12-01 · ativa · Muda: PD-07, PD-11, PD-48, RN-SES-05, RN-SES-07
**WebSocket puro**, sem Socket.IO (você, 2026-12-01): o bloqueio de `wss` vem da inspeção de HTTPS na rede da unidade (Squid com ssl_bump, Fortinet, Sophos), não de uma regra contra WebSocket; o app do paciente está fora dessa rede; a TV e a estação, numa rede que barre, voltam à consulta a cada 2 a 3 s (o pior caso é igual ao de antes); a VPS por município não muda isso. O ganho do Socket.IO (o long-polling) só aparece nesse caso, que já tem saída, e a biblioteca ficaria no app, no painel e na TV. **O giro na hora** (você): o prazo que vence às 15:12:50 vale às 15:12:50, não no minuto seguinte; o giro passa a cada 5 s (WS1). **PE4** (você, 2026-11-26, "fica para o WebSocket"): o sinal parado no último giro antes de a pausa começar fica guardado; na pausa, o atraso espera; na volta, ainda sem sinal, vira queda desde o último sinal; com o sinal de volta, não houve queda. **Por quê:** com a internet caindo minutos antes de uma pausa, quem estava a caminho no fim do prazo ia para o fim da fila em vez de esperar em contingência. **Revisão de 2026-12-02 (você):** WS1 giro de 5 s; WS2 o aviso de mudança vem com a unidade e só as telas dela são remontadas (cada tela diz as suas na rota); WS3 ping da aplicação a cada 25 s com 20 s de espera pelo `pong`, como o Socket.IO (é o heartbeat que ele daria pronto; o `pong` atualiza o que muda com o tempo; 40% menos remontagens que os 15 s); WS4 alerta sem sinal em 1 min para a TV e 3 min para a estação (a aba em segundo plano consulta 1 vez por minuto); WS6 a queda guardada na pausa olha o último giro antes da pausa (escapa uma janela de até 5 s). WS5 saiu: o app pela web também usa o token, e já fica ao vivo. **Recursos** (revisão pedida por você): a TV se remonta quando o QR ou o código de pareamento vence, não a cada 5 s; a hora do giro e o sinal da unidade ficam numa coluna à parte (`session_day.sweep`), e o dia só é regravado quando muda (antes, o giro de 5 s regravava o dia inteiro de cada sessão aberta). **Operação** (você, 2026-12-03): (OP1) no máximo 2 telas montadas ao mesmo tempo por município, painel e TV na frente do app: o pool tem 5 conexões, e sem limite o "chamar próximo" e o "compareceu" esperavam atrás de centenas de apps; o paciente recebe a mudança 1 a 2 s depois em dia cheio, e o push não passa por essa fila; (OP2) a espera para reconectar (1, 2, 4… até 30 s) é sorteada entre a metade e o total: telas que caem juntas num deploy não voltam sincronizadas a cada tentativa (o banco já fica protegido pela OP1; o sorteio protege a entrada quando a API demora a voltar); (OP3) no SIGTERM a API fecha com calma: termina a rodada da varredura, avisa as telas e fecha os bancos, saindo em até 8 s; morrendo no meio, um "venha agora" reservado sairia só 5 min depois (a reserva) ou sairia duas vezes.
### AD-083 · Toda sala espera a última senha da unidade sair do destaque da TV
2026-12-03 · ativa · Muda: RN-TV-07
No teste da PR do tempo real (você, 2026-12-03): a enfermeira finalizava e chamava a próxima em 3 a 5 s, e a TV segurava a senha nova até a anterior completar os 10 s de destaque: parecia lentidão. **Fica** a fila de anúncios (cada senha com o seu tempo de destaque); **muda** a estação: com TV pareada, "Chamar o próximo", "Finalizar e chamar o próximo" e "Rechamar" esperam a última senha chamada na unidade sair do destaque, com os segundos no botão. Ex.: a Triagem 1 chama C-001 às 9:00:00; "Finalizar e chamar o próximo (6 s)" até 9:00:10. **A unidade toda** (você, revisto em 2026-12-03; antes, só a sala que chamou): o Consultório 1 que quer chamar às 9:00:03 também espera até 9:00:10, porque a TV é uma só; contam as chamadas de todas as sessões abertas da unidade. Sem TV, nada espera. **Revisão de 2026-12-03 (você):** (DT1) conta da última chamada ou rechamada (cada "Rechamar" é um anúncio novo: rechamou às 9:00:30, chama de novo às 9:00:40); (DT2) "Atender Bia" (atender antes de pausar) também espera; (DT3) o bloqueio é só da tela, a API não recusa: a outra aba atualiza ao vivo em menos de 1 s, e o clique que escapa só faz a senha esperar na TV, como antes; (DT4) a TV conta o destaque da hora da chamada no servidor (ou de quando a anterior saiu, se esperou na fila), entre 3 s e o destaque inteiro a partir de agora: recebida 2,8 s depois, a senha fica 7,2 s e a TV libera junto com a estação.
### AD-084 · O app mostra a vez perdida, com a senha e o QR
2026-12-03 · ativa · Muda: RN-ETA-06 (detalha a AD-076 e a UN3 da AD-081)
No teste da PR do tempo real (você, 2026-12-03): a Ana, 1ª da fila, perdeu a vez e o app seguiu com "venha agora!", porque só olhava a vez perdida quando havia posição. **Fica (PV1):** quem perdeu a vez vê o selo vermelho "perdeu a vez" e, no bilhete, na tela da fila e no cartão, "você perdeu a vez" com a senha, o QR e o "cheguei", e a frase "se ainda vier, leia o QR da TV: você vai para o fim da fila". A alternativa (só o aviso, sem senha e QR) escondia o caminho que a regra ainda permite.
### AD-085 · Salas genéricas: cada sala diz quem a opera e para onde manda; sem etapa fixa de triagem
2026-12-03 · ativa · Muda: a direção das etapas (triagem e atendimento), a AD-061 e a OC9 (o desenho entra no plano da branch)
Você, 2026-12-03: o objetivo é só criar salas. Uma sala (e a sua fila) não tem categoria "triagem" ou não; o que ela é, dizem o nome e a descrição. Na sala se configura **quem a opera** (as ocupações que chamam nela), se quiser **para qual fila manda** quem sai dela (como a triagem manda para o consultório) e se tem **classificação de risco** ativa (você). **Por quê:** menos lógica no código e mais extensível (curativo, vacina, coleta, triagem com ou sem classificação viram configuração, não código). **Descartado:** o plano da triagem numa sala só (2026-11-27), que a sala genérica deixa obsoleto. **Análise de 2026-12-03 (você):** (1) uma fila é atendida por uma ou mais salas (quem libera primeiro chama, como hoje); (2) as filas são da unidade (a configuração é única); (3) ao finalizar numa fila que encaminha, quem atende escolhe o destino, entre os da fila (a mais comum já marcada), ou **não encaminha** e o atendimento termina ali (você, 2026-12-04: a triagem que só orienta); (4) a pessoa entra direto numa fila: **pública** (aparece no app, entra sem nada), **privada** (aparece, pede a requisição) ou **interna** (não aparece no app, só por encaminhamento; a tela da fila explica com exemplo, como a "Consulta clínica" depois da triagem); (5) a sessão abre o caminho inteiro (a fila de entrada e as que só existem nele, com as salas de cada uma, num horário só; as vagas na entrada), e o encaminhamento também **transfere para uma fila de outra sessão** aberta da unidade (a triagem do Clínico geral manda para o Curativo, que tem sessão própria). Na transferência: ocupa uma vaga da sessão de destino; **mantém a senha** (diz onde o atendimento começou); segue a regra da fila de destino como quem chega por ela (fim da fila, prioridade e risco), a menos que quem encaminhou já tenha classificado o risco (outro caso); o encerramento é o da sessão de destino; destino que ainda vai abrir aparece e a pessoa fica marcada até abrir, quando entra; destino encerrado aparece apagado, com "encerrado". Destino lotado: aparece com "lotado: vai para a reserva", e a pessoa entra na reserva do destino (a regra de hoje: entra quando alguém desiste). A senha: o prefixo é da fila de entrada (único na unidade) e o número continua no dia (a sessão da tarde segue a da manhã: T-041), então nunca há duas senhas iguais no dia. O risco: toda fila ordena pela cor (a confirmada, ou a sugerida pelo app) e pela prioridade legal, com quem não tem cor pela chegada; "classificação de risco ativa" só diz que ali se classifica (finalizar com a cor, só a enfermeira, RN-TRI-03). Quem chega com cor confirmada numa fila que classifica entra ordenado por ela, e a enfermeira de lá vê a cor já marcada (de onde e por quem) e confirma ou muda, com auditoria. Fila com classificação ativa só aceita enfermeiro como operador (Cofen, RN-PERF-05); o acolhimento do técnico, se a unidade quiser, é uma fila própria que encaminha para a classificação (sai o estado "acolhida" da AD-061). Cada fila tem no máximo uma abertura por vez na unidade: a sessão que sobrepõe o horário de uma fila já aberta (de entrada ou interna) é recusada, e quem precisa dela transfere. Uma sala chama de uma fila só por vez (sala de vacina é exclusiva e não divide o período com curativo, Nota Técnica 02/2025 SMS Fortaleza; a "sala de procedimentos" é uma fila só); quem faz duas coisas usa uma fila combinada ou divide o período. Juntar filas numa sala fica para quando aparecer um caso real. A previsão no app é só a da fila em que a pessoa está (o destino ainda não existe); depois de encaminhada, passa a ser a do destino. Sai a previsão da consulta à parte (RN-ETA-01c). Encaminhada, a pessoa entra presente no destino (sem regra de atraso, RN-TRI-04) e pode tocar "vou sair" (RN-TRI-05); se o destino ainda não abriu, entra remota e recebe o "venha agora" quando a vez se aproximar, com a regra de atraso valendo. **Canais de entrada no lugar de tipo** (você; a regulação é um canal, não uma natureza da fila): a fila marca por onde se entra (app livre, app com requisição, balcão, regulação, encaminhamento); "interna" = só encaminhamento; "só por regulação" = só esse canal (ex.: Policlínica de Posse, GO); sai o modo "regulado" (RN-ENC-05). A regulação chega pela integradora (webhook) ou, sem integração, pelo agendador à mão; o mesmo canal. As vagas se dividem por canal em **números** (você, 2026-12-03), na série e na sessão, ao lado das vagas de hoje ("regulação 18, app 2"; uma sessão ajusta a sua): é como a escala do SISREG separa 1ª vez, retorno e reserva; o % da IN SMS 4/2022 de Florianópolis é teto da Secretaria, não configuração de agenda, e daria arredondamento; vaga que sobra num canal até um prazo passa aos outros. Balcão e encaminhamento são canais como os outros, com a sua fatia; fatia lotada vai para a reserva. O jeito de conseguir vaga pelo app continua escolhido em cada sessão, com nomes novos: **inscrição direta** (hoje "sessão pública") ou **lista de espera** (hoje "sessão privada", o agendador aloca); a lista de espera e a regra de uma entrada ativa passam a ser por fila de entrada. A fila diz o prazo em que a sobra de cada canal passa aos outros (ex.: a regulação libera 24 h antes da abertura; padrão: na abertura); a sobra vira vaga livre pela regra de hoje (inscrição direta: o primeiro da reserva entra; lista de espera: sugere o próximo), e depois do prazo o canal só entra se houver vaga livre. A validar com a agenda real de uma policlínica do piloto. **Telas aprovadas (você, 2026-12-04):** [criar a fila](features/design-system/painel-fila.md) e [abrir a sessão](features/design-system/painel-sessao.md), uma pergunta por tela; a sessão abre no passo a passo na primeira vez da fila e, depois, no resumo pronto com a última sessão dela. Na estação (você, 2026-12-04): [escolher a sala](features/design-system/estacao-sala.md) (AD-086) e [finalizar encaminhando](features/design-system/estacao-encaminhar.md). A migração das etapas de hoje vem no plano da branch `feat/rooms`.
### AD-086 · Só quem está na sala opera a sala; assumir só a sala livre e parada
2026-12-04 · ativa · Muda: RN-EST-01 e RN-EST-07 (a estação passa a ter quem a ocupa); o desenho está em [estacao-sala](features/design-system/estacao-sala.md)
Levantamento de segurança (você pediu, 2026-12-04): hoje qualquer perfil que chama na unidade chama, pausa ou fecha **qualquer** estação dela (a API só confere o perfil e a unidade), então uma conta roubada já derruba todas. **Fica:** a sala tem quem a ocupa (uma pessoa, uma sala por vez); só ela chama, pausa e fecha. Outra pessoa só **assume** a sala que está, ao mesmo tempo, sem ninguém chamado ou na sala, fora de pausa e sem ação de gente há 30 min (a última ação conta, não o sinal da aba aberta), com confirmação; no máximo 3 por hora por pessoa; quem perdeu a sala vê quem assumiu e "não fui eu que saí", que avisa a coordenação; tudo na auditoria. **Por quê:** a consulta longa (40 min) e a pausa do almoço ficam protegidas; a conta roubada só pega salas abandonadas, poucas e com a vítima avisada. **Descartado (você):** liberar a sala ativa com o usuário e a senha da coordenação digitados na sala: a senha à vista libera todas as salas, e o ganho é pouco (quem saiu de verdade fica parado em 30 min; a coordenação pode encerrar a sessão da pessoa pelo painel). **Achados do levantamento, todos para a fatia de segurança** (você, 2026-12-04: pentest simulado, teste de stress e correções numa fatia só; nesta branch entra só a regra acima): (1) a sessão do painel dura 7 dias e não bloqueia por inatividade (tela esquecida aberta e senha compartilhada são o caso mais comum em saúde); (2) a auditoria não tem tela nem guarda IP e navegador, e não há alerta de padrão fora do comum (fura-fila por servidor: prioridade falsa no balcão, vermelho, encaminhamento); (3) não há suspender usuário, encerrar as sessões de alguém, trocar a senha de um profissional, verificação em duas etapas nem bloqueio da conta parada (em Goiás usaram a senha de uma servidora morta havia três anos); (4) fora do login, a API não limita a quantidade de comandos por pessoa.

### AD-087 · Avisos do painel: resultado em toast, erro no lugar onde a pessoa agiu
2026-12-07 · ativa · Muda: a faixa de aviso no topo das telas do painel (e a SL27); o protótipo está no artifact "Avisos do painel: teste A/B"
Teste A/B (você, 2026-12-07: "esses avisos que aparecem em tela quando tem um success, error e etc devem ser toasts estilizados ou mensagens de erro de validação do próprio form"), com três variantes na mesma Estação: a faixa de hoje, (A) tudo em toast e (B) erro no lugar, resultado em toast. **Escolhida a B.** **Sucesso** (sala criada, Ana encaminhada) e **informação** que chega sozinha (a sala mudou de fila, ninguém para chamar, você saiu da sala) viram toast no canto de baixo à direita, com ícone e a barrinha do tempo; somem sozinhos (6 s o sucesso, 8 s a informação), no máximo 3, e o mesmo texto não empilha. **Erro** fica onde a pessoa agiu, em vermelho, até a próxima ação: embaixo do campo ou do formulário (o painel lateral), na linha da tabela (liberar, arquivar, cancelar, remover, alocar, marcar presença), embaixo dos botões da sala (chamar, finalizar) ou do cabeçalho (fechar a estação, computador novo), embaixo do nome no menu (sair com alguém chamado). **Estados** (a lista não carregou, sem conexão) não são eventos e ficam no lugar, na tela. **Descartada:** a A, porque o erro longe do que a pessoa tocou é fácil de perder e não diz qual linha falhou.

### AD-088 · Encaminhar para fora da unidade é do médico
2026-12-07 · ativa · Muda: AD-059 (só a parte de quem encaminha para fora; o vermelho continua igual); o protótipo está no artifact "Encaminhar para fora da unidade"
Você, 2026-12-07: "vamos deixar isso pro médico, dar a opção dele encaminhar pra outro local." **Só quem é médico** pode encaminhar a pessoa para outro serviço (UPA, pronto-socorro, maternidade, CAPS) ou pedir a remoção pelo SAMU 192, ao finalizar. A enfermeira do acolhimento continua encaminhando só para as filas da unidade; diante de gravidade, "Encaminhar à emergência" (AD-059) continua com ela, porque acionar a urgência é permitido. **Por quê:** o Parecer de Conselheiro Federal nº 44/2023 do Cofen diz que, "após realizada a classificação de risco, o enfermeiro não poderá encaminhar o paciente sem a avaliação do profissional médico" (a exceção, a consulta de enfermagem com protocolo do município, fica de fora); e a Portaria GM/MS 2.048/2002 põe o pedido de transferência com "o médico responsável pelo paciente", à Central de Regulação. UTI e trauma não são destinos: a regulação decide para onde vai quem é removido. **Na tela (A, você, 2026-12-07):** no mesmo campo "Para onde Ana vai?", num grupo "fora da unidade" entre as filas da unidade e "não encaminhar", com ícone e selo laranja; escolhido um destino de fora, uma faixa embaixo diz que a pessoa sai da fila, e o botão vira "Encaminhar e chamar o próximo". Descartada a B (um botão "Encaminhar para fora" à parte), porque separava o "para onde" em dois lugares. **A lista de fora (opção 1, você, 2026-12-07):** sem cadastro de UPAs e hospitais, que ninguém manteria. Tipos fixos no sistema, só com o nome do local: Pronto atendimento (UPA), Hospital (pronto-socorro), Maternidade, CAPS (saúde mental), Outro serviço e Remoção pelo SAMU 192. Escolhido um tipo, embaixo "Para onde, exatamente?" (texto livre, opcional; obrigatório em "Outro serviço"), sem sugestões. Não se diz como a pessoa vai (a pé, carro da prefeitura, ambulância). Descartada a opção 2 (só texto livre): não dá para contar por tipo nem saber quem espera a remoção. O encaminhamento formal (a guia) continua no prontuário. **No app (B, você, 2026-12-07):** o cartão da fila fica com a senha riscada e o selo "encaminhada" (amarelo) ou "remoção pelo samu" (vermelho); embaixo, a frase "o médico encaminhou você para o hospital (pronto-socorro): Trauma." (o tipo e, se houver, o nome) e "você saiu da fila da UBS Centro."; e o cartão "leve com você": o papel do encaminhamento, um documento com foto e o cartão do SUS. Na remoção pelo SAMU, "fique na unidade: a equipe acompanha você até a ambulância.", sem o "leve com você". Protótipo no artifact "App: encaminhado para fora da unidade". **O que fica registrado (você, 2026-12-15):** o tipo e o nome no dia da sessão, contados por tipo nos Indicadores, em "No período" ("Opção 2"); a tela "Atendimentos do dia" não muda. A remoção pelo SAMU sai da fila na hora, sem estado de espera ("Sai na hora"), e as outras filas da pessoa continuam ("Só esta fila"). A auditoria guarda só que encaminhou para fora, sem o tipo (o CAPS diria saúde mental). Regra: RN-CHAM-04.

### AD-089 · Quem escreve não verifica: a fatia é conferida contra a spec, com prova por regra
2026-12-08 · **revogada por AD-093** · Muda: o processo (princípio 9 da [constituição](constitution.md)); nenhuma RN
Você, 2026-12-08, comparando o nosso processo com a skill `tlc-spec-driven` (tech-leads-club): ficamos com a nossa estrutura (regras numa fonte só por capacidade, `STATE.md` curto, decisões à parte, desenho com protótipo, plano para o arquivo) e trazemos o que ela faz melhor. **Fica:** (0) como na skill, **sem code review por task**: a task fecha com o portão (testes e lint verdes, número de testes que não cai) e uma revisão própria por lista (todo teste afirma o que a regra pede e vem da spec, nenhum teste enfraquecido ou pulado, sem mudança fora da task, simples, sem código órfão), na skill `fechar-task`, e vira **um commit só dela** (você, 2026-12-08: "commit por task"; substitui os commits grandes por fatia); o `/code-review` fica para quando você quiser rodar; (1) ao fim de cada fatia, um **verificador novo** (subagente que não escreveu o código) confere item por item o que o plano, as RN, as decisões e o design pediram, com se cada teste falharia caso a regra fosse falsa, os limites e os casos que ninguém nomeou; todos os achados corrigidos numa passada só, sem segundo verificador das regras (o que sobra vai para você), e o resultado vira uma linha "Verificada" na fatia do plano (skill `verificar-spec` em `.claude/skills/`); (2) o teste que prova uma regra leva o ID no título, e `npm run specs:proofs` mostra qual teste prova cada regra (com alvo, falha se alguma não tem); (2b) **antes de aprovar um desenho ou plano** (skill `fechar-desenho`; você, 2026-12-08): a varredura de requisitos implícitos (entrada e limites, falha no meio, repetição, permissão e abuso, concorrência e ordem, ciclo de vida, registro, dependência externa, transições), cada frase do pedido com destino (regra, fora do escopo ou pergunta), os estados e os botões de cada tela, o protótipo aprovado como contrato (texto letra por letra; sair dele é decisão sua) e cada task com onde, dependência, regras, pronto quando, testes e portão; (2c) regra visível (filtro, ordem, contagem) fica onde os testes alcançam; (2d) plano com mais de ~8 tasks pode rodar **em lotes** de ~7 tasks, um subagente novo por lote, em sequência, só com o seu sim (skill `executar-em-lotes`); (2e) no fim da fatia, outro verificador novo compara as telas com o protótipo no navegador; depois da correção, um último refaz só as telas que divergiram, como na skill; (2f) o commitlint exige o corpo e o título até 100 caracteres; (2g) as lições do protótipo (`LESSONS.md`, parado desde 2026-11-04) viraram itens das skills, e os arquivos saíram; (3) ao retomar, o `STATE.md` e o plano são hipótese, conferida com o git; mudança local sem explicação para e pergunta. **Por quê:** o review olha bugs no diff, não se a regra pedida foi entregue, e quem escreveu tende a confirmar o próprio trabalho. **Descartado:** instalar a skill como está: ela põe as decisões no `STATE.md`, uma spec por feature e arquivos de prova por feature, o que contradiz a nossa estrutura. As 36 regras herdadas sem teste com o ID no título ficam como aviso (`npm run specs:proofs` sem alvo); ganham o teste quando forem tocadas.

### AD-090 · A IA não decide sozinha: tudo o que decidir vai ao usuário antes de executar
2026-12-08 · **substituída por AD-092** · Muda: o processo (princípio 10 da constituição)
Você, 2026-12-08, ao ver o plano do horário da unidade com "decisões que tomei sozinho": "vamos retirar esse negocio de decisoes que tomei sozinho, vamos seguir o tlc-spec-driven. Antes, vai me passar tudo que tem pra decidir, e só depois vai executar." **Fica:** antes do plano, toda decisão em aberto (regra, texto, limite, botão, escopo, branch) é juntada e perguntada a você uma por vez (você, 2026-12-09: "passa o que ainda falta decidir um a um"), cada item com exemplos concretos de cada caminho ("precisa sempre me trazer exemplos para que eu possa tangibilizar a questao e decidir") e a recomendação; as respostas entram no plano em "O que você decidiu"; decisão nova na execução para e pergunta (skills `fechar-desenho`, passos 6 e 7, e `fechar-task`). O `decisoes-para-revisar.md` da mvp-filas fica congelado como histórico; cada item é revisto com você quando uma feature tocar nele (você, 2026-12-08: "1. A"). **Por quê:** decisão tomada pela IA e revista depois virava volta atrás, e a lista provisória cresceu sem revisão. Entra na constituição como o processo 10.

### AD-091 · Horário da unidade: a semana mais as datas especiais, a unidade mista e a sessão fora do horário só avisa
2026-12-10 · ativa · Muda: o horário da unidade (RN-HOR-01..08) e o tipo "unidade mista"; o plano está em [arquivo/planos/mvp-filas/plano-horario.md](arquivo/planos/mvp-filas/plano-horario.md)
Você, 2026-12-08 e 09: o caminho **B**, a grade da semana com intervalos mais as **datas especiais** (plantão, campanha, feriado, recesso), períodos com data e hora, abertos ou fechados, que podem repetir, no padrão do Google Maps e com o iCalendar por baixo ("o B aparenta ser melhor sim"); a unidade com plantão todo dia é "aberta 24 h". **Unidade mista** (`mixed`) é um tipo novo e nasce aberta 24 h, como a UPA ("faz o A mesmo"). **Abrir uma sessão fora do horário só avisa** (decisão 1: "acho mais seguro simplesmente abrir com o aviso"): não bloqueia e não cadastra data especial. **Nenhum padrão depois de uma alteração humana** (você, 2026-12-10: "a partir do momento que houve uma alteracao humana, nenhum outro valor é inserido por algum padrao"): trocar o tipo só troca o horário enquanto ele é o padrão, desmarcar 24 h devolve a grade de antes, e a data especial nova abre em branco. **Por quê:** o primeiro cliente provável é uma unidade mista, e a demo precisa de "aberta agora" e da semana; uma grade só não diz feriado nem plantão. **Descartado:** só a grade semanal (A), sem feriado nem plantão; bloquear a sessão fora do horário, porque a sessão pública ainda recebe inscrições.


### AD-092 · A IA decide com critério e conta no fim; perguntas só de produto, no começo
2026-12-10 · ativa (a parte do verificador caiu com a AD-093) · Muda: AD-090 (substituída), AD-089 (a verificação contra a spec passa para o fim da feature, não de cada fatia); o processo 9 da [constituição](constitution.md); nenhuma RN
Você, 2026-12-10, depois do horário da unidade: "o unico que realmente foi um ponto absurdamente importante é que vc pergunta o que nao precisa, e fica perguntando depois de comecar a implementacao" e "antes das mudancas do protocolo de IA a gente tava desenvolvendo muito melhor e mais rápido". Aprovado ("sim, aplica e vamos ver"): **a IA decide com critério e segue**; só o que define o produto (regra de negócio, texto importante, escopo) é perguntado, **tudo de uma vez, no começo**, com a cena de cada caminho e a recomendação, e protótipo só quando a pergunta é visual (em feature que muda o modelo, o desenho ainda pode ser conversado uma pergunta por vez). Comportamento com padrão conhecido não é pergunta. **Na execução não se pergunta:** o que aparecer se decide pelo padrão de mercado ou pelo espírito do que você decidiu e vai numa lista curta, "Decidi sem perguntar", no relatório da entrega, para você revisar ali mesmo. **Menos cerimônia:** o verificador novo roda uma vez, no fim da feature. **Por quê:** com a AD-090, cada decisão virou uma parada (o horário teve cerca de dez rodadas antes do plano e seis no meio), e a regra de não julgar deixou a IA dependente; antes, a decisão anotada não travava o trabalho. **Fica do modelo antigo, corrigido:** o `decisoes-para-revisar.md` crescia sem ninguém revisar; agora a lista vai no relatório de cada entrega, e não num arquivo à parte.

### AD-093 · Fora as práticas da tlc-spec-driven: volta o code review antes de cada commit
2026-12-13 · ativa · Muda: AD-089 (revogada); AD-092 (só a parte do verificador); o princípio 9 da [constituição](constitution.md) sai; nenhuma RN
Você, 2026-12-13: "so quero reverter essas paradas que adicionamos com base na tlc-spec-driven". **Sai:** as skills `fechar-desenho`, `fechar-task`, `verificar-spec` e `executar-em-lotes`, o verificador novo no fim da feature, o `npm run specs:proofs` e a regra "ao retomar, a evidência manda". **Volta:** o `/code-review` no diff antes de cada commit, corrigindo os bugs confirmados com teste; e as lições do protótipo em `LESSONS.md`. **Fica:** a AD-092 (a IA decide com critério, perguntas só de produto e no começo), o commitlint com o corpo obrigatório (a regra do corpo é de 2026-11-18, antes da AD-089), a regra visível onde os testes alcançam e os IDs das regras nos títulos dos testes. **Por quê:** a cerimônia deixou o trabalho mais lento (você, 2026-12-10: "antes das mudancas do protocolo de IA a gente tava desenvolvendo muito melhor e mais rápido").

### AD-094 · Site público: a lista de espera é só de quem decide, e a inscrição vai para o banco central
2026-12-13 · ativa · Muda: o site (`apps/web`) e a rota pública `POST /v1/site-waitlist`; nenhuma RN da fila
Você, 2026-12-13, no redesenho da página inicial: "fila de espera é só pra quem é decisor de compra"; a página aprovada é o protótipo 5 ("prefiro o primeiro… pode seguir e implemente"); os dados vão para o "Banco da API" e a frase "Usamos esses dados só para falar com você sobre a Fila Saúde." fica. **Fica:** o formulário pede nome, cargo (secretário(a) de saúde, coordenação da atenção básica, direção ou coordenação de unidade, outro cargo na gestão), município e UF, e-mail e WhatsApp opcional; grava na tabela `site_waitlist_signup` do banco central, uma linha por e-mail (a mesma pessoa de novo atualiza os dados); até 10 inscrições por IP em uma hora; CORS só para a origem do site (`SITE_ORIGIN`). A lista é consultada pelo banco, sem tela no painel. O paciente tem a sua seção na página e não entra na lista. O site não afirma nada que as specs não sustentem (você: "de onde voce tirou que se espera na calcada?"). **Por quê:** quem compra é a gestão municipal; misturar pacientes enche a lista de gente que não decide. **Descartado:** e-mail para a equipe a cada inscrição (precisa de serviço de envio e perde a inscrição se o envio falhar); só a tela, sem enviar.

### AD-095 · Resumo do dia da unidade para o gestor, calculado do dia das sessões
2026-12-14 · ativa · Muda: RNF-MET-01 (sai "Sem dashboard no MVP"), RNF-MET-02 (nova), a matriz de permissões (linha nova); o plano está em [arquivo/planos/painel-do-gestor/plano.md](arquivo/planos/painel-do-gestor/plano.md)
Você, 2026-12-14, nas revisões do painel do gestor: quem compra é a gestão, e a demo não tinha tela para ela; o código segue pelo critério do decisor. **Fica:** uma tela "Resumo do dia" por unidade e dia, **calculada do dia das sessões já gravado** ("A) Cálculo do dia", depois de reabrir a escolha do registro de eventos), sem tabela nova; a chegada a cada fila passa a ser anotada no item do dia ("A) Anotar as chegadas"); a espera é **por pessoa** ("A) Por pessoa"); os remanejados aparecem e a soma fecha ("A) Mostrar"); veem a **gestão da SMS e o gerente da própria unidade** ("A) SMS e diretor"); sem sessão hoje, abre no **último dia com dados** ("A) Último dia com dados"); no dia aberto, quem espera agora ("A) Mostrar quem espera"); um grupo "Gestão" no topo do menu ("A) Grupo Gestão, abre nele"); o exemplo (`dev:seed`) simula um dia já atendido ontem ("A) Simular o dia"); o desenho é a direção A, "Manchete". **Por quê:** a hipótese da reunião com a secretaria é que o gestor quer ver a própria unidade; a tela é a pergunta. **Descartado:** o registro de eventos agora (a hora gravada seria a do commit, e o dia simulado sairia com espera perto de zero); o CSV, que segue como a T8.8; só um protótipo publicado.

### AD-096 · Trunk-based com flags por município; indicadores por período calculados na hora
2026-12-14 · parcial (o fluxo e a flag: substituídos pela AD-099) · Muda: a regra de branches do `CLAUDE.md` (sai "uma branch por feature, uma PR no fim"), RNF-MET-03 (nova), AD-095 (o Resumo do dia sai quando os Indicadores ligam); o plano está em [features/indicadores/plano.md](arquivo/planos/indicadores/plano.md)
Você, 2026-12-14: "pequenas mudanças com FF e escopo controlado pra evitarmos junk code e termos um fluxo de deploy mais rápido". **Fica:**
- cada fatia é uma PR pequena saída da `main`, com squash e o CI obrigatório na `main` ("CI obrigatório + squash"); a branch é apagada no merge, e o título da PR é o commit (em inglês, Conventional Commits);
- o que não está pronto entra desligado por uma **flag por município** ("Por município");
- toda flag tem a fatia que a remove, junto com o código que a feature substitui.
- o mecanismo é fixo (a lista `features` do município, o `npm run feature`, a checagem na API e no painel): cada feature nova só acrescenta o nome da flag, e a fatia final tira esse nome e os pontos que o usam (você, 2026-12-14: "vamos ter várias no decorrer da jornada");
- ligar e desligar é pelo terminal; uma tela de administração da plataforma entra quando houver 3 ou mais municípios em produção com liberações diferentes, ou alguém que não é dev precisar ligar algo para um cliente. Ligar vários de uma vez (`--all`) entra com o segundo município em produção.

A primeira feature nesse fluxo é o painel **"Indicadores"** do gestor ("Indicadores"). Os números do período são **calculados na hora**, a partir dos dias de sessão já gravados, sem resumo guardado ("seguimos com a A, por enquanto"). Uma tabela de cache entra só se ficar lento.

**Por quê:** deploy mais rápido e sem código morto; a demo de Areial liga a feature só para o município. Calcular na hora não perde o dia da sessão esquecida aberta, que um resumo gravado ao encerrar perderia.

**Descartado:**
- a flag por variável de ambiente;
- o resumo guardado por dia, gravado ao encerrar a sessão.

### AD-097 · XP: a Feature vira Stories de ponta a ponta, e cada Story é uma PR
2026-12-14 · substituída por AD-099 · Muda: a AD-096 (sai a "fatia" por camada; ficam a flag por município, o squash e o CI obrigatório), a regra de branches do `CLAUDE.md` e o plano dos [Indicadores](arquivo/planos/indicadores/plano.md), refeito em Stories
Você, 2026-12-14: "abandonar o modelo atual de desenvolvimento, que não está funcionando adequadamente, e passar a trabalhar com entregas pequenas, incrementais, independentes e continuamente integráveis". **Fica:**
- **Feature → Stories → PRs.** A Feature é o objetivo de produto e nunca é uma PR nem uma branch. A Story é uma capacidade funcional de ponta a ponta (tela, API, regra, banco e testes, o que ela precisar), que se mostra sozinha, com critérios de aceitação verificáveis. Cada PR implementa **exatamente uma** Story, numa branch curta saída da `main`.
- **Antes de implementar uma Story**, ela passa no checklist: entrega uma capacidade ou melhoria verificável? Dá para mostrar o valor sozinha? Está completa no escopo? Dá para validar por critérios de aceitação? Pode entrar sem depender de Story que ainda não entrou? "Só preparação técnica para depois" não é Story: refazer a divisão.
- **Fatiar por capacidade, nunca por camada** (nada de uma Story para o banco, outra para a API e outra para a tela). Tarefa técnica é atividade dentro de uma Story. Trabalho de infraestrutura, manutenção ou arquitetura pode ser uma PR própria, com objetivo explícito e verificável.
- **Feature nova:** a IA primeiro propõe a decomposição (cada Story com ID, título, contexto, objetivo, descrição, escopo, critérios de aceitação, dependências e testes) e a ordem, e só implementa depois da sua aprovação. Story grande demais é dividida em capacidades menores, não em tarefas.
- **Na Story:** só o escopo dela, sem antecipar a próxima nem ampliar por conveniência; TDD; o desenho mais simples que atende. Necessidade fora do escopo vira Story nova no plano.
- **A PR** traz a Story, o contexto, o comportamento, os critérios de aceitação atendidos, os testes e as limitações; nada de melhoria oportunista ou refatoração extensa.
- O que não está pronto para o usuário entra desligado pela flag por município (AD-096). Evitar várias PRs abertas em cadeia esperando a Feature.

**Por quê:** as fatias por camada (as PRs #57 e #58) entraram na `main` sem nada que se pudesse mostrar; Stories de ponta a ponta dão uma entrega verificável a cada PR.

**Descartado:** fatias por camada (domínio, rota, tela em PRs separadas); uma branch por Feature.

### AD-098 · TDD só no back; no front, a regra em `lib/` com teste, sem test-first
2026-12-14 · ativa · Muda: a regra "TDD sempre" do `CLAUDE.md` e o TDD da AD-097
Você, 2026-12-14: "tdd pra front é bullshit". **Fica:**
- **Back** (domínio, schemas, API): TDD, o teste falha antes do código.
- **Front** (painel, app, site): sem test-first. A regra visível continua em `lib/` com teste (escrito junto do código), para o comportamento ficar coberto; tela e componente não pedem teste próprio. Os testes que já existem ficam (nenhum teste é apagado ou enfraquecido por esta regra), e os do design system (`design-system.test.ts`) seguem valendo.

**Por quê:** no front, o teste escrito antes trava o desenho da tela enquanto ele ainda muda; o que importa testar ali é a regra, que já mora em `lib/`.

### AD-099 · Volta o fluxo do gstack: uma branch e uma PR por feature, sem feature flag por enquanto
2026-12-14 · ativa · Muda: a AD-097 (sai inteira: Stories como PRs, decomposição obrigatória antes de implementar), a AD-096 no fluxo (saem as fatias em PRs pequenas e a flag por município inteira), a regra de branches do `CLAUDE.md`
Você, 2026-12-14: "desfaz a questao de tudo que falei de xp, trunk-based development e etc. vamos seguir o fluxo do gstack normal". **Fica:**
- uma branch por feature, saída da `main`, até ficar pronta; no fim `/review`, `/qa` e `/gstack-ship`, numa PR só (squash, CI obrigatório, título em inglês);
- o plano pode dividir a feature em partes (como as IND-01 a IND-14 dos Indicadores), mas elas são roteiro, não PRs;
- a flag por município (AD-096) sai inteira, com a coluna, o comando e a checagem na API e no menu (você: "tira a ff mesmo, por hora. depois implementamos isso melhor"). O que não está pronto fica na branch; uma flag volta, mais bem pensada, quando uma entrega pedir;
- ficam o code review antes de cada commit (AD-093), o TDD só no back (AD-098) e a IA decidindo com critério (AD-092).

**Por quê:** o fluxo de XP com uma PR por Story pesou mais que ajudou; o gstack já cobre plano, review, QA e entrega.

### AD-100 · Duas chamadas em casa por etapa: perdeu a 1ª, vai para o fim; perdeu a última, sai da fila
2026-12-09 · ativa · Muda: AD-076 (o fim da fila na hora, a última chamada), AD-077 (PA5: o limite para a urgência), RN-ETA-06, RN-ORD (atraso), RN-FALTA-02
Você, 2026-12-09 (Q1 a Q6 do [plano](arquivo/planos/duas-chamadas/plano.md)). **Fica:**
- perdeu o 1º prazo com a vez chegada: "você perdeu a vez" e vai na hora para o fim, ainda em casa; quando a vez chega de novo, sai a **última chamada**, com o mesmo prazo (a queda estende); se não vier, sai da fila de hoje com falta, anulável pela recepção como a dos pulos;
- urgência confirmada não vai para o fim: a última chamada sai logo depois do 1º prazo;
- as 2 chances valem por etapa e são contadas à parte dos 2 "Não compareceu" da sala; "Vou sair" não zera a conta;
- textos do protótipo (opção A): a 2ª se chama "última chamada" e diz "se não vier, você sai da fila de hoje"; a saída não fala em "falta".

**Por quê:** pela AD-076 a urgência que não chegava podia segurar a fila sem limite (PA5) e quem perdia o prazo só ia para o fim ao chegar; duas chamadas para todos dão a mesma regra simples a quem está em casa e a quem está na sala.

### AD-101 · Indicadores do gestor: resumo no topo e o agora de cada unidade, sem nomes
2026-12-18 · ativa · Muda: AD-096 (a ordem da tela dos Indicadores)
Você, 2026-12-18, na revisão de UI da jornada da demo, começando pelo painel do gestor ([plano](arquivo/planos/painel-gestor-ui/plano.md), [protótipo](https://claude.ai/artifact/6bPQvUjWZ3y38NQN1w3MGe), "bem melhor"). **Fica:**
- a tela abre com uma frase que conclui o período e 4 números (atendidos, espera, faltas, pelo app) com a variação; embaixo, o agora, a rede numa barra por unidade e as seções com atalhos;
- a gestão da SMS vê o **agora de cada unidade sem nomes** (quantos esperam, salas chamando, espera de hoje) e continua sem "Atendimentos do dia";
- os cartões de "próximo passo" viram um só, "Em breve", no fim.

**Por quê:** quem decide a compra é a gestão; numa demo a tela precisa contar a história em segundos, e a SMS não precisa de dado de paciente para ver a unidade cheia.

### AD-102 · No painel, números, dados e texto pequeno em Geist; o resto em Nunito
2026-12-18 · substituída por AD-104 · Muda: a fonte única do [design system](features/design-system/design.md) (Nunito em tudo)
Você, 2026-12-18, na revisão dos Indicadores: "não precisa usar a Nunito em tudo, podemos usar a Geist também, mas não em todos os casos". **Fica:** valores, células de número, mapas e contagens em Geist (classe `.ds-num` do `packages/design`, com algarismos de mesma largura); títulos, rótulos, nomes de pessoas e unidades e textos em Nunito. Depois, no mesmo dia ("a Nunito não funciona muito bem com textos muito pequenos também"): texto de 13 px ou menos também em Geist (classe `.ds-small`). O app continua só em Nunito.

**Por quê:** números alinhados e texto pequeno mais nítido nas telas de dados, sem perder a cara do produto, que fica na Nunito.

### AD-103 · Um design system da web num pacote shadcn, com vitrine no site
2026-12-19 · ativa · Muda: o kit por app do [design system](features/design-system/design.md) (cada app com a sua pasta `components/ui`)
Você, 2026-12-19: "vamos fazer o DS completo do Fila Saúde [...] Todo o DS vai ser construido com base no shadcn e totalmente customizado". **Fica:** painel, TV e site usam um pacote só de componentes (shadcn sobre Base UI, customizado pelos tokens de `packages/design`); o app segue os mesmos tokens e princípios com o kit dele ("Web num pacote só"). A equipe vê o DS numa página `/design-system` do site, feita com os componentes reais ("Página no site"). Ao entrar o DS, as telas já usam só ele, sem kit velho ao lado; redesenhar o layout de cada tela é outra feature ("DS + troca nas telas"). [Plano](arquivo/planos/ds-web/plano.md).

**Por quê:** um componente feito uma vez aparece igual em toda a web, e uma página nova sai montando peças prontas; dois kits lado a lado se afastam com o tempo, o problema que o design system veio resolver.

### AD-104 · A web na direção "Sóbrio": Inter, bordas finas, sem relevo
2026-12-19 · parcial (AD-106) · Muda: AD-102 na web (a Geist e a Nunito no painel) e o relevo do botão do painel no [design system](features/design-system/design.md)
Você, 2026-12-19, sobre as três direções do [canvas](https://claude.ai/artifact/K65jfXStebTM7hy9ssCEHk): "troca a Geist pela Inter", e depois "B". **Fica:** na web, Inter em toda a interface e Nunito só na marca; bordas de 1 px, sombra quase nula, cantos de 8 a 10 px, densidade de ferramenta; o azul `#1f5fbf` (trocado pelo azul do Fila Saúde na AD-105). Os princípios e os tokens estão no [design.md](features/design-system/design.md#a-web-a-partir-de-2026-12-19-ad-103-ad-104). O app não muda (Nunito e relevo).

**Por quê:** quem opera a fila passa o dia na tela, e o dado precisa vir na frente; a marca fica no nome e no azul.

### AD-105 · A web usa o azul do Fila Saúde
2026-12-20 · ativa · Muda: o azul `#1f5fbf` da AD-104
Você, 2026-12-20, na vitrine do design system: "tem que sempre usar o azul do fila saude". **Fica:** a escala azul da web sai do `COLOR` de `packages/design/tokens.ts`, o mesmo do app e do painel: a marca (logo, ícone) é `#2e86de`, a ação (botão, link, foco) é `#1a73c8` e o pressionado é `#185b9a`; os passos do meio são só tons entre eles. Nenhuma tela inventa outro azul; o teste do `packages/design` trava isso.

**Por quê:** o azul é a marca; um tom diferente na web faz o site, o painel e o app parecerem produtos diferentes.

### AD-106 · O botão da web ganha o relevo do botão do app (referência: Duolingo)
2026-12-21 · ativa · Muda: o "sem relevo" da AD-104, só no botão
Você, 2026-12-21, na revisão do design system: "ainda nao tá bom, manda o taste skill usar o duolingo como referencia pros botoes". **Fica:** o botão de `@fila-saude/ui` tem uma base mais escura embaixo (3 px no padrão, 2 no compacto, 4 no grande) que some quando ele afunda ao ser pressionado, cantos de 8 a 12 px e texto em negrito. O principal é azul cheio com a base azul-escura; o secundário e o de contorno vermelho são brancos, com borda e base cinza-claras (`neutral-300`) e o texto na cor da ação, como no app; o botão de texto não tem relevo; desabilitado fica plano. O resto da web (campos, cartões, tabelas) segue a AD-104.

**Por quê:** o botão sóbrio, de borda fina, não parecia clicável nem combinava com o app; o relevo é a marca do Fila Saúde no app e agora também na web.

### AD-107 · Os campos da web têm a borda clara
2026-12-21 · ativa · Muda: a borda forte dos campos (`neutral-500`, 3:1) da revisão do design system
Você, 2026-12-21, depois do novo login: "esses inputs tao com bordas muito marcadas atoa". **Fica:** campo, área de texto, lista, busca e as escolhas em cartão usam a borda `neutral-300`, a mesma do botão secundário; o foco continua com a borda e o anel azuis, e o erro, vermelhos. A caixa de marcar e a bolinha ficam com `neutral-400`, para não sumirem no branco.

**Por quê:** a borda forte pesava a tela sem ajudar: o rótulo em cima já diz onde digitar, e o campo fica em fundo branco. **Custo:** a borda clara não chega a 3:1 contra o fundo (WCAG 1.4.11); o rótulo visível em todo campo é o que identifica o controle.

### AD-108 · O painel com o conteúdo num quadro e os números em cartões
2026-12-21 · ativa · Muda: a casca do painel (menu com borda e conteúdo no fundo da página) e o resumo dos Indicadores numa faixa só
Você, 2026-12-21, com imagens de painéis de referência: "se inspira nesse layout pro painel"; depois, "reveja as cores de background", "deixa o botao de encolher no próprio menu lateral e a busca podemos pensar depois" e "se algo for ficar mais claro, tem que ser o menu. Isso porque ele está um nível acima na UI". **Fica:** o menu no branco, parado, com o botão de recolher ao lado da marca (recolhido, vira uma coluna de ícones e volta como a pessoa deixou); o conteúdo num quadro cinza-claro de cantos redondos, solto da borda, que rola sozinho, com os cartões brancos se destacando nele. Nos números, a variação vai numa pílula ao lado do valor. Nos Indicadores ("remova o texto de olá", "deixe os gráficos menores", "melhore o layout de tudo que tá pra baixo"): os 4 números numa fileira de cartões, com a data da comparação uma vez só, acima deles; os atendidos por dia e, ao lado, o anel de quantos de quem entrou foram atendidos; embaixo, um assunto por aba (sem "Todos" nem "Em breve"); o quadro "Agora" só aparece com atendimento acontecendo. O tema continua claro.

**Por quê:** o quadro separa o que é navegação do que é trabalho e deixa o cabeçalho de cada tela no mesmo lugar; o cartão grande dá ao número principal o gráfico que dá para ler.

### AD-109 · Atendimentos do dia em tabela com gaveta, e a saída segura com o foco
2026-12-21 · ativa · Muda: a lista em grupos do [fila-do-dia](features/design-system/fila-do-dia.md), o verde para confirmar e a posição do "Voltar" nas confirmações
Você, 2026-12-21, no protótipo da tela: "siga o DS"; "futuramente, vai ter foto de rg e etc entao talvez valha a pena pensar em um drawer"; "talvez colocar o success como azul normal"; "deixa o nao confere como autofocus e a direita (cancelar sempre como acao primária)"; e "aprovado, pode aplicar". **Fica:** uma tabela só, com quem falta conferir num grupo no topo; toda linha abre uma gaveta, onde a recepção compara o documento e marca a presença; a busca olha o dia todo, sem os filtros; ao lado, as salas com a situação e a senha, para toda a equipe da unidade, sem o nome do paciente nem de quem está na sala. Nas decisões (confirmações e a gaveta), a saída segura ("Não confere", "Cancelar", "Voltar") fica à direita e com o foco, e confirmar é o azul da ação principal, à esquerda. Os formulários (salvar) seguem como estavam.

**Por quê:** a busca presa ao filtro dizia "ninguém" para quem estava na fila de outro serviço; a gaveta tem lugar para a foto do documento; e um Enter apressado não marca presença nem encerra sessão. **Custo:** pelo teclado, "Confere" fica um Shift+Tab antes.

### AD-110 · Acesso da equipe por papéis com permissões, e a profissão à parte
2026-12-22 · ativa · Muda: RN-PERF-04, RN-PERF-05, RN-PERF-06, RN-PERF-07 e a matriz; ocupação + função de gestão + "Agendar" dão lugar a papéis
Você, 2026-12-22: "precisamos simplificar"; "essa funcao nao seria role? reveja pra fazer um RBAC padrao"; "parece muito específico" (um papel por profissão); "o cara que gerencia vai poder criar as roles que quiser né?"; "pode liberar a funcao de excluir. Mas aí avisa que vao ficar sem as permissoes aqueles que tem ela"; e "show de bola, pode desenvolver". **Fica:** a pessoa tem um ou mais papéis em cada unidade, que se somam; as 7 permissões ficam só no papel. Seis papéis vêm prontos; a gestão municipal, e só ela, cria, ajusta e exclui os que não são do município, mesmo em uso, com o aviso de quem perde o quê. A profissão é uma por pessoa, sozinha não abre nada, e decide as filas que a pessoa chama e os atos reservados (classificar, encaminhar, respostas do questionário).

**Por quê:** ocupação, função e "Agendar" eram três nomes para a mesma ideia, com 9 perfis por baixo que ninguém via; e só o gerente abria sessão, sem jeito de mudar. **Custo:** uma exceção para uma pessoa pede outro papel; ajustar um papel muda o acesso de todos que o têm. Desenho em [acesso-simples](arquivo/planos/acesso-simples/spec.md).

### AD-111 · Pré-cadastro enviado antes de entrar, e a foto apagada ao conferir
2026-12-22 · ativa · Muda: RN-PRE-01, RN-PRE-03, RNF-LGPD-04 e a PD-32 (fotos em disco)
Você, 2026-12-22: "Só entra depois de enviar"; "Apagar ao conferir"; o cadastro de quem não tem celular, "Junto com o Balcão, depois". **Fica:** na unidade que exige, a inscrição e a lista de espera pelo app só entram com o pré-cadastro enviado; a foto do documento fica cifrada no banco do município, cada abertura é registrada, e ela some na mesma gravação em que a recepção confere (ou recusa). O número do Cartão SUS é opcional e a foto dele não é pedida, pela Lei 14.534/2023 (o CPF basta, vedado exigir outro número).

**Por quê:** a foto só serve para a conferência; guardada depois disso, seria só risco de vazamento. No banco, ela é apagada junto com a validação, sem arquivo esquecido no disco. **Custo:** numa contestação futura, não dá para rever a foto; e quem não consegue fotografar não entra pelo app.

### AD-112 · A recepção inclui quem está sem o app, com ou sem documento
2026-12-22 · ativa · Muda: RN-PRE-06 (sem foto na recepção) e RN-LE-04
Você, 2026-12-22: "se tá fazendo cadastro no balcao, nao precisa de foto do RG"; endereço "Obrigatório, igual ao app"; "Hoje e lista de espera"; e, sobre um cadastro provisório para quem está sem documento: "nao pow, é só dizer que nao trouxe documento e dar uma opcao de conferir documento de alguma forma depois". **Fica:** um formulário só, com "não trouxe documento" (sem CPF, a conferir depois) e "sem endereço fixo". Vale também na unidade que só atende conferidos: no balcão, quem decide é a equipe.

**Por quê:** a foto existe para comparar com a pessoa, que já está ali; e falta de documento não pode barrar o atendimento. Sem documento não se pede o CPF, porque um CPF só dito poderia cair no cadastro de outra pessoa. **Custo:** quem entra sem documento e volta com ele noutro dia pode ficar com dois cadastros; juntar cadastros fica para quando o piloto pedir.

### AD-113 · Na recepção, uma pergunta curta por vez
2026-12-22 · ativa · Muda: RN-RISCO-02 (só na recepção); completa a AD-112
Você, 2026-12-22: "Precisa ser rápido e ainda obter as informacoes corretas"; sobre "por que veio hoje": "parece pouco prática"; e "talvez dividir em mais perguntas". **Fica:** a recepção lê em voz alta uma pergunta de "Não" ou "Sim" por vez, primeiro a de emergência, antes de digitar. O motivo sai: a fila já diz por que a pessoa veio, e só importa se há problema novo ou que piorou e quanto atrapalha. As condições de saúde só são perguntadas quando mudam a classificação, ou na lista de espera, onde quem agenda as lê. O app não muda.

**Por quê:** a mesma classificação com menos leitura e sem rolar a tela. **Custo:** quem entra na fila de hoje pela recepção fica sem as condições registradas quando elas não mudam a ordem, e exame, receita e acompanhamento viram "rotina". As frases, sobretudo a que junta os sinais de emergência, precisam da validação de um enfermeiro (D8).

## Arquitetura

As decisões PD-01..PD-13 estão na tabela de decisões do [plan](features/mvp-filas/plan.md#1-decisões-de-arquitetura), com o porquê de cada uma. Todas ativas.
