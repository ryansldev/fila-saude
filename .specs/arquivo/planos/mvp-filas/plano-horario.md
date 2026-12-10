# Plano: horário da unidade e unidade mista

> Combinado nas conversas de 2026-12-08 e 2026-12-09, na branch `feat/unit-hours` (uma branch só, uma PR para a `main` no fim). Telas aprovadas: [Horário da unidade: telas](https://claude.ai/artifact/P4mScCBWKXkJFJVRr4SBkn) (seções 1 a 9). Decisões do fim do desenho: [Horário: decisões do plano](https://claude.ai/artifact/KCGW32f9J3FjPk1QfFNMCQ). Sem produção, então não há dado real para migrar.
>
> **Aprovado por você em 2026-12-09:** "entendi. pode deixar do jeito que está. siga." (o tipo da unidade continua como no plano: nome e horário inicial, sem AD nova). Execução em lotes (23-a).

## Por quê

Hoje a unidade guarda só uma grade semanal (`time`), que ninguém usa: o app não mostra o horário, e não dá para cadastrar feriado, plantão ou campanha. O primeiro cliente provável é uma unidade mista (atenção básica de dia e plantão à noite e no fim de semana), e a demo para a secretaria precisa mostrar "aberta agora" e o horário da semana. O tipo "unidade mista" também não existe.

## O que você decidiu

Nas suas palavras, quando foram ditas, e com a data.

**Modelo (2026-12-08 e 09)**
- Caminho **B**: a semana mais as datas especiais, no padrão do Google Maps, com iCalendar por baixo ("o B aparenta ser melhor sim").
- **B1:** o horário de funcionamento é a grade geral da semana, com intervalos dentro do dia. Plantão, campanha, feriado e recesso são datas especiais, que podem repetir. Unidade com plantão todo dia é "aberta 24 h" ("é exatamente isso que deve ser feito").
- A data especial é um **período**: começa e termina com data e hora, é **aberta ou fechada** e pode repetir.
- **D1-b:** "Repete" tem as opções Não repete, Toda semana na <dia>, A cada 2 semanas na <dia>, Todo mês no dia N e Todo ano em DD/MM.
- **D2-a:** "Até" é opcional. O padrão é sempre, ou se escolhe uma data.
- **D3-a:** um período vai até 31 dias.
- **D4-a:** quando duas datas especiais se sobrepõem, vale a que não repete. Se as duas repetem, ou nenhuma repete, vale a fechada.
- **D4-b:** isso fica claro só por um aviso no formulário ("Em 25/12/2026 esta data vale no lugar de “Natal” (todo ano, fechada). Nos outros anos, o Natal continua.").
- **D4-b nos outros casos (2026-12-10, na execução da T12, "A · Frase por repetição"):** a frase muda com a repetição da outra data, e o nome vai entre aspas, sem artigo (o Natal vira "Nos outros anos, “Natal” continua."): "Nas outras semanas" (toda semana e a cada 2 semanas), "Nos outros meses", "Nos outros anos"; se a outra não repete, "Em 24/12/2026 esta data vale no lugar de “Campanha” (não repete, aberta), onde as duas se encontram." [Protótipo](https://claude.ai/artifact/PVPEbhrYy4gVbnsCVc6rdR).
- **A nova que perde também avisa (2026-12-10, "A · Avisa também"):** "Em 25/12/2026 “Recesso” (não repete, fechada) vale no lugar desta data."
- **A nova data abre em branco (2026-12-10, "A · Em branco"):** nome, datas, horas e "A unidade fica" vazios; "Repete" em "Não repete" e "Até" em "Sempre". O que faltar mostra o erro embaixo do campo ao clicar "Pronto". Textos da T12, **confirmados na verificação (2026-12-10, "A · Aprovo como estão")**: "Escreva o nome.", "Escolha a data e a hora.", "Escolha aberta ou fechada.", "Escolha a data do “Até”." e a opção "Até uma data" ao lado de "Sempre".
- **B3-a:** "todo ano" em 29/02 é recusado ("29/02 só existe em ano bissexto. Escolha 28/02 ou 01/03 para repetir todo ano.").
- **B6-a:** até 4 intervalos por dia, 50 datas especiais cadastradas e nome com até 40 letras. A conta é do cadastro, e as datas que já passaram saem dela.
- **P1-a:** a data que não repete some da lista à meia-noite do dia seguinte, no fuso da unidade. **P2-a:** ela some só da tela e continua guardada. **P3-a:** a lista é ordenada pela próxima ocorrência.
- **Decisão 2 (2026-12-09):** a data que repete some quando o "Até" passa, à meia-noite seguinte à última ocorrência. Ela continua guardada e sai da conta das 50, como a que não repete ("A").
- **Aberta soma, fechada tira (2026-12-09, na execução da T3):** a data aberta sempre soma ao horário normal, e a fechada tira só as horas dela. O plantão mostra o horário normal e, separado, o plantão. Para reduzir o horário de um dia, cadastra-se uma data fechada ("o ideal é criar um que exclua o restante do horário por ser vespera de natal e nao um que adicione horário"). Por isso a véspera de Natal das telas virou "fechada das 12:00 às 17:00".
- **"Todo mês" nos dias 29, 30 e 31 (2026-12-09):** pula os meses sem esse dia, como no calendário ("opção A, mas deixa claro que existem meses que esse dia nao existe"). Um aviso amarelo aparece sob "Repete" (textos aprovados, "aprova"): dia 31 "Nem todo mês tem o dia 31. Em fevereiro, abril, junho, setembro e novembro, esta data não acontece."; dia 30 "Fevereiro não tem o dia 30. Nesse mês, esta data não acontece."; dia 29 "Fevereiro só tem o dia 29 em ano bissexto. Nos outros anos, esta data não acontece em fevereiro." → T12.
- **E1-b:** fim antes do começo mostra "O fim precisa ser depois do começo.", e a pessoa acerta a data. Nada muda sozinho.

**Tipos e padrão (2026-12-08 e 09)**
- Tipo novo, **unidade mista** (`mixed`).
- **9a e D6-a:** UBS e policlínica nascem com seg a sex, das 07:00 às 12:00 e das 13:00 às 17:00. A UPA nasce aberta 24 h. Trocar o tipo troca o horário só enquanto ninguém mexeu nele.
- **Unidade mista nasce aberta 24 h (2026-12-09, na execução da T8, substitui a D6-a):** pela pesquisa, nas unidades mistas a urgência funciona 24 horas todos os dias e nenhuma para no almoço; a consulta de dia aparece pelas sessões ("faz o A mesmo. sim, veio de um parceiro, mas como é um seed global, faz assim mesmo").
- **9b-a:** o almoço é feito com dois intervalos no mesmo dia.
- **B4-a:** desmarcar "Aberta 24 horas" devolve a grade como estava. Se a unidade já foi salva com 24 h, volta o padrão do tipo.
- **Nenhum padrão depois de uma alteração humana (2026-12-10, na execução da T10, substitui a 2ª parte da B4-a):** "a partir do momento que houve uma alteracao humana, nenhum outro valor é inserido por algum padrao". Desmarcar "Aberta 24 horas" numa unidade salva com 24 h devolve a grade de antes, que fica guardada; se nunca houve grade (a mista ou a UPA que nasceram 24 h), ela aparece vazia ("C · A grade de antes"). Vale para todos os tipos. [Protótipo](https://claude.ai/artifact/RZZSnteHRts6jgbV54BPD2).
- **B5-a:** unidade nova nasce sem datas especiais.
- **U1:** a UPA não tem regra própria ("pode ignorar").

**Painel (2026-12-08 e 09)**
- **P4-a:** o horário vai escrito na própria linha ("25/12, todo ano, fechada"; "qui, 24/12/2026, das 07:00 às 12:00"), sem pílula "uma vez".
- **P5-a:** a lista de unidades mostra a semana numa linha e tem o botão "Ver horários", só de leitura.
- **12-a:** remover uma data não pede confirmação, e Cancelar desfaz. **13-a:** não há "Personalizar…".
- **17-a:** se duas pessoas editam ao mesmo tempo, vale o último Salvar ("é um caso raro").
- **22-a e auditoria A:** a edição da unidade vai para a auditoria (quem, quando, antes e depois), sem tela nova ("segue com a A mesmo").
- **Decisão 1 (2026-12-09):** abrir uma sessão fora do horário **só mostra um aviso**. Não bloqueia e não cadastra data especial ("acho mais seguro simplesmente abrir com o aviso e embora no cronograma nao tenha, o usuário ainda pode se cadastrar se for uma sessao publica").

**App (2026-12-09)**
- **21:** "aberta agora" e os **próximos 7 dias a partir de hoje**, dia a dia, sem seletor ("deixamos assim somente por enquanto"). Não aparece o título "datas especiais": o dia diferente mostra o nome da data.
- **Decisão 3:** o plantão (período que vira a noite) aparece **inteiro numa linha só** ("de sex, 08, às 19:00 até seg, 11, às 07:00"), e o sábado e o domingo cobertos por ele não ganham linha. A unidade 24 h mostra a lista com "aberta o dia todo" ("opcao B parece mais clara sobre a parte do plantao, mas a opcao A parece melhor sobre a parte do aberta 24h").
- **3b:** um plantão que já começou mostra só o fim, "até seg, 11, às 07:00" ("coloca o texto somente da parte do até (...) nesse caso").
- **3c:** o "fecha às" do cartão junta os períodos que se encostam e mostra quando a porta fecha de fato ("fecha seg, 11, às 17:00") ("opcao A").

**O tipo no app (2026-12-10):** o app deixa de mostrar o tipo da unidade na lista ("b, mas pra essa listagem. nao é uma informacao relevante pq já tá no nome") e na página da unidade ("a"). A lista mostra só o bairro onde hoje mostra "tipo · bairro"; a pílula do tipo sai da página. Por isso o app não precisa de rótulo para a unidade mista. → T14b.

**A linha da data especial e a 24 h no painel (lote 2, confirmadas em 2026-12-10: "sim, eu que decidi"):** → T9.
- **Q1:** a linha nunca escreve "aberta" ou "fechada": a pílula mostra o estado ("toda semana, de sex 19:00 a seg 07:00"; "25/12, todo ano").
- **Q2:** o "Até" vai no fim da linha ("toda semana, sáb, das 08:00 às 12:00, até 31/03/2027"); sem ele, nada.
- **Q3:** as outras combinações: "a cada 2 semanas, sáb, das 08:00 às 12:00"; "todo mês, no dia 10, das 08:00 às 12:00"; "sex, 01/05/2026"; "de qua, 23/12/2026, 19:00 a sex, 25/12/2026, 07:00".
- **Q4:** na unidade 24 h, "Ver horários" mostra os 7 dias, um por linha, cada um "aberta o dia todo".

**Na verificação (2026-12-10), [protótipo](https://claude.ai/artifact/BkR2REHLEANnuUyiUdemGK):**
- **"Mexeu é mexeu" ("A"):** o formulário lembra que alguém mexeu no horário (a semana ou a 24 h); depois disso, trocar o tipo não muda nada, mesmo que o horário tenha voltado ao padrão.
- **O horário salvo nunca vira padrão (2026-12-10, no teste do roteiro):** "sempre que houver alteracao humana SALVA ele para de voltar pro default"; "ve qual o padrao de comportamento de formulários de criacao/edicao e replica". Como em qualquer formulário: na edição, trocar o tipo não mexe no horário salvo; no cadastro, o padrão do tipo só preenche enquanto ninguém mexeu. Antes, a edição trocava o horário salvo igual ao padrão.
- **Todo mês terminando no dia 29 a 31 (2026-12-10, no teste do roteiro, "A · Avisa"):** a data "todo mês" que começa até o dia 28 e termina no 29 a 31 do mesmo mês mantém a duração (padrão iCalendar): de 25 a 31, em fevereiro vai de 25/02 a 03/03. O aviso amarelo: "Nem todo mês tem o dia 31. Em fevereiro, abril, junho, setembro e novembro, esta data termina no começo do mês seguinte." Os do dia 30 e 29 seguem o mesmo molde dos avisos que já existiam.
- **Um dia preenche o outro (2026-12-10, no teste do roteiro):** "quando eu preencher uma data no inicio, é bom colocar a mesma data no termino. Se eu colocar data no termino, é bom colocar a mesma data do termino no inicio." O dia vai para o outro campo quando ele está vazio e o acompanha até a gestora mexer nele (o navegador entrega o ano tecla a tecla, e só copiar uma vez levava "0002"). Começa e Termina passam a ter uma linha cada, porque lado a lado a hora ficava cortada.
- **A 24 h com o dia inteiro fechado ("A"):** o app diz só "fechada", como nas outras unidades (não "fechada das 00:00 às 00:00").
- **O cartão da 24 h ("A"):** diz quando fecha sempre que fecha nas próximas 24 horas ("fecha sex, 25, às 00:00"); fora disso, "aberta 24 horas". Muda o caso da UPA na seção 9 das telas: às 10:00 da quinta, com a dedetização na sexta às 08:00, o cartão diz "fecha sex, 15, às 08:00".

**Textos (2026-12-09, "tudo ok"), além dos das telas aprovadas**
1. Sessão fora do horário: "A unidade está fechada nesse horário. A sessão pode ser aberta mesmo assim, e os pacientes conseguem se inscrever.", com os botões **Voltar** e **Abrir mesmo assim**.
2. Sessão com só uma parte fora do horário: "A unidade fecha às 17:00, antes do fim da sessão. A sessão pode ser aberta mesmo assim."
   - **Sessão que começa antes de a unidade abrir (2026-12-10, na execução da T13, "A · Espelho do texto 2"):** "A unidade abre às 07:00, depois do começo da sessão. A sessão pode ser aberta mesmo assim.", com o mesmo "Abrir mesmo assim". Se a sessão também passa do fechamento, vale o texto 2. [Protótipo](https://claude.ai/artifact/GKoodQ3DaXGzgHx8ovZnBc).
3. "Ver horários" sem datas especiais: "Nenhuma data especial."
4. App, sem abertura nos 7 dias: "não abre nos próximos 7 dias".
5. Limite: o botão fica desligado, com "Chegou ao limite de 50 datas. Remova uma para cadastrar outra."
6. "Até" antes do começo: "O "Até" precisa ser depois do começo."
7. Resumo com vários grupos: "seg a sex, 07:00 às 17:00; sáb, 08:00 às 12:00".
8. Unidade 24 h fechada algumas horas num dia: "fechada das 08:00 às 12:00", com o nome da data embaixo.

**Seed (2026-12-10, substitui a D5-a; "segue com a A"):**
- UBS Centro com o padrão da UBS (07:00 às 12:00 e 13:00 às 17:00), Natal e Ano-Novo, todo ano, fechada.
- Unidade Mista São José, nova, aberta 24 h (o padrão), com a fila "Pronto atendimento": uma sessão pública "de agora" de 4 h que dispensa o pré-cadastro, uma sala operada pela enfermeira e pelo médico do exemplo (ligados também a essa unidade).
- Unidade Mista Santa Luzia, nova, no modelo do parceiro: seg a sex, 07:00 às 19:00, e o plantão só no fim de semana, de sex 19:00 a seg 07:00, toda semana.
- UBS Vila Nova com "Plantão de sábado", aberta das 08:00 às 12:00, toda semana (pela pesquisa, o plantão de UBS é um horário a mais dentro do dia, nunca atravessa a noite).
- Sem UPA Norte; as outras unidades ficam como estão.

**Plano:** executar em lotes (23-a) e começar depois da #50 entrar (20-b, já entrou). A ordem do backlog é a da [eisenhower de 2026-12-09](../../../STATE.md).

## Riscos no código

- `apps/api/infra/config/units.ts:84`: `editUnit` já passa pelo `runAction`, que grava na auditoria, mas sem `data`. O antes e o depois (22-a) ainda não existem. → T6.
- `packages/schemas/unit.ts:13`: `hhmm` vai até 23:59, e um intervalo não atravessa a meia-noite. Por isso o "aberta 24 horas" vira um campo próprio (`alwaysOpen`), e o plantão é uma data especial com data e hora. A grade fica como está.
- `packages/schemas/unit.ts:19`: não existe limite de intervalos por dia (B6-a pede 4). → T1.
- `packages/schemas/queue.ts:277`: a unidade pública não leva o horário. O app passa a recebê-lo e a calcular com `packages/domain` (o app já depende dele). → T7.
- Fuso: as ocorrências são calculadas no fuso da unidade, inclusive na troca de horário de verão de unidades antigas. O `recurrence.ts` já expande no fuso, e as tasks reaproveitam isso.

## Fatia 1: regras e dados

- [x] **T1 · Esquemas do horário**
  - Onde: `packages/schemas/unit.ts`
  - Depende de: nada
  - Regras: B1, D1-b, D2-a, D3-a, B3-a, B6-a, E1-b, texto 6
  - Pronto quando: o tipo aceita `mixed`; a unidade tem `alwaysOpen` e `specialDates`; a data especial tem nome (1 a 40), começo e fim com data e hora, aberta ou fechada, repete (5 opções) e "Até" opcional; o fim antes do começo, o período acima de 31 dias, "todo ano" em 29/02 e o "Até" antes do começo são recusados com os textos aprovados; o dia aceita no máximo 4 intervalos.
  - Testes: unitário
  - Portão: rápido
- [x] **T2 · Ocorrências e qual data vale**
  - Onde: `packages/domain/src/hours.ts` (novo)
  - Depende de: T1
  - Regras: D1-b, D4-a, P1-a, P3-a, decisão 2, B6-a
  - Pronto quando: expande cada data no fuso da unidade; sobreposição segue D4-a; a data some da lista à meia-noite seguinte ao fim (com ou sem repetição); a conta das 50 ignora as que sumiram; a ordem é pela próxima ocorrência; diz qual data a nova substitui (aviso D4-b).
  - Testes: unitário
  - Portão: rápido
- [x] **T3 · Aberta agora e os próximos 7 dias**
  - Onde: `packages/domain/src/hours.ts`
  - Depende de: T2
  - Regras: 21, decisão 3, 3b, 3c, textos 4 e 8
  - Pronto quando: diz se está aberta agora, quando fecha (juntando períodos que se encostam) e quando abre; monta os 7 dias a partir de hoje, com o período que vira a noite numa linha só, "até…" quando já começou, "aberta o dia todo" na 24 h e "fechada das…" no dia de exceção; mostra "não abre" quando não há abertura nos 7 dias.
  - Testes: unitário
  - Portão: rápido
- [x] **T4 · A sessão está fora do horário?**
  - Onde: `packages/domain/src/hours.ts`
  - Depende de: T3
  - Regras: decisão 1, textos 1 e 2
  - Pronto quando: diz se a sessão está toda dentro, toda fora ou com parte fora (e a hora em que a unidade fecha), contando as datas especiais e a 24 h.
  - Testes: unitário
  - Portão: rápido
- [x] **T5 · Banco: tipo misto, 24 h e datas especiais**
  - Onde: `apps/api/infra/database/municipal/schema/unit.ts` e a migration `0011`
  - Depende de: T1
  - Regras: B1, `mixed`
  - Pronto quando: o enum tem `mixed`; a unidade tem `always_open` e `special_dates` (jsonb); a migration roda limpa sobre o banco de exemplo.
  - Testes: integração
  - Portão: completo
- [x] **T6 · API: criar e editar com o horário, padrão por tipo e auditoria**
  - Onde: `apps/api/infra/config/units.ts`
  - Depende de: T2, T5
  - Regras: 9a, D6-a, B5-a, B6-a, 17-a, 22-a
  - Pronto quando: a unidade nova nasce com o padrão do tipo e sem datas especiais; a API recusa a 51ª data ativa e os períodos inválidos (não confia no painel); o último Salvar vale; a auditoria grava o antes e o depois.
  - Testes: integração
  - Portão: completo
- [x] **T7 · API pública: a unidade leva o horário**
  - Onde: `packages/schemas/queue.ts`, `apps/api/infra/config/units.ts` (`municipalityUnits`)
  - Depende de: T6
  - Regras: 21
  - Pronto quando: a unidade pública leva a grade, `alwaysOpen` e só as datas especiais que ainda não sumiram; o OpenAPI foi regerado.
  - Testes: integração
  - Portão: completo
- [x] **T7b · Unidade mista nasce aberta 24 h**
  - Onde: `packages/domain/src/hours.ts` (`defaultHours`)
  - Depende de: T6
  - Regras: unidade mista 24 h (substitui a D6-a)
  - Pronto quando: `defaultHours("mixed")` devolve aberta 24 h, como a UPA; os testes de domínio e da API que esperavam 07:00 às 19:00 passam a esperar 24 h.
  - Testes: unitário
  - Portão: completo
- [x] **T8 · Seed**
  - Onde: `apps/api/infra/example/seed.ts`
  - Depende de: T6
  - Regras: Seed (2026-12-10)
  - Pronto quando: os dados seguem o bloco "Seed (2026-12-10)" de "O que você decidiu"; o teste do seed passa (o `dev:seed` em si não rodou na execução, por conflito de porta do Docker na máquina).
  - Testes: integração
  - Portão: build

## Fatia 2: painel

- [x] **T9 · Lista de unidades e "Ver horários"**
  - Onde: `apps/painel/app/(panel)/unidades/page.tsx`, `apps/painel/lib/forms/time.ts`
  - Depende de: T3
  - Regras: P4-a, P5-a, textos 3 e 7
  - Pronto quando: a linha mostra a semana com os grupos separados por ";"; "Ver horários" abre a leitura da semana e das datas especiais, com "Nenhuma data especial." quando não há nenhuma; tela 1 e tela 2 seguem o protótipo letra por letra.
  - Testes: unitário (`lib/forms/time.ts`)
  - Portão: rápido
- [x] **T10 · Editar: tipo, 24 horas e semana**
  - Onde: `apps/painel/app/(panel)/unidades/page.tsx`, `apps/painel/components/time-editor.tsx`
  - Depende de: T6
  - Regras: 9a, 9b-a, D6-a, B4-a, B6-a
  - Pronto quando: aparece a "Unidade mista"; trocar o tipo troca a grade só enquanto ninguém mexeu nela; "Aberta 24 horas" esconde a grade e desmarcar devolve como estava; no máximo 4 intervalos; tela 3.
  - Testes: unitário (regra da troca e da devolução em `lib/`)
  - Portão: rápido
- [x] **T11 · Datas especiais: a lista**
  - Onde: `apps/painel/components/special-dates.tsx` (novo)
  - Depende de: T10
  - Regras: P1-a, P3-a, 12-a, B6-a, decisão 2, texto 5
  - Pronto quando: "N de 50"; a ordem é pela próxima ocorrência; remover sem confirmação, e Cancelar desfaz; no limite o botão fica desligado com o motivo; tela 4.
  - Testes: unitário (`lib/`)
  - Portão: rápido
- [x] **T12 · Datas especiais: o formulário**
  - Onde: `apps/painel/components/special-date-form.tsx` (novo)
  - Depende de: T11
  - Regras: D1-b, D2-a, D3-a, D4-b, B3-a, E1-b, texto 6
  - Pronto quando: os campos e o botão "Pronto" seguem a tela 5; os erros e o aviso D4-b seguem a tela 6, letra por letra.
  - Testes: unitário (`lib/`)
  - Portão: rápido
- [x] **T13 · Aviso ao abrir a sessão fora do horário**
  - Onde: `apps/painel/components/session/session-wizard.tsx`
  - Depende de: T4
  - Regras: decisão 1, textos 1 e 2
  - Pronto quando: fora do horário aparece o aviso, e o botão vira "Abrir mesmo assim" ao lado de "Voltar"; com parte fora aparece o texto com a hora de fechar; dentro do horário nada muda; a sessão abre normalmente.
  - Testes: unitário (`lib/`)
  - Portão: build

## Fatia 3: app e specs

- [x] **T14 · App: textos do horário**
  - Onde: `apps/mobile/src/lib/hours.ts` (novo)
  - Depende de: T3
  - Regras: 21, decisão 3, 3b, 3c, textos 4 e 8
  - Pronto quando: transforma o resultado do T3 nos textos em minúsculas da tela 7 e da seção 9 ("aberta agora", "fecha às 12:00", "abre seg, 28, às 07:00", "aberta 24 horas", "não abre nos próximos 7 dias", a linha do plantão).
  - Testes: unitário
  - Portão: rápido
- [x] **T14b · App: o tipo sai da lista e da página da unidade**
  - Onde: `apps/mobile/src/app/unidades.tsx`, `apps/mobile/src/app/unidade/[id].tsx`, `apps/mobile/src/lib/units.ts`
  - Depende de: nada
  - Regras: O tipo no app (2026-12-10)
  - Pronto quando: a lista mostra só o bairro (sem o tipo); a página da unidade não tem a pílula do tipo; `kindName` e os rótulos de tipo do app, sem uso, são apagados com os testes deles; o type check do app passa.
  - Testes: unitário (os testes de `lib/units` que sobram)
  - Portão: rápido
- [x] **T15 · App: a página da unidade**
  - Onde: `apps/mobile/src/app/unidade/[id].tsx`
  - Depende de: T7, T14
  - Regras: 21
  - Pronto quando: o cartão e a lista dos 7 dias aparecem como na tela 7 e na seção 9; sem o título "datas especiais"; com o kit (`ui.tsx`).
  - Testes: nenhum (só a tela; a regra está no T3 e no T14)
  - Portão: rápido
- [x] **T16 · Specs, decisão e roteiro**
  - Onde: `.specs/specs/modelo/spec.md`, `.specs/specs/lista-espera/spec.md`, `.specs/decisions.md`, `.specs/specs/nomes-no-codigo.md`, `.specs/features/mvp-filas/roteiro-v01.md`
  - Depende de: T1 a T15
  - Regras: todas acima
  - Pronto quando: as regras do horário viram RN com ID, e os testes levam esses IDs; uma AD registra o caminho B, a unidade mista e a decisão 1; `mixed`, `alwaysOpen` e `specialDates` estão nos nomes do código; o roteiro tem o que clicar; `specs:check` está limpo.
  - Testes: nenhum
  - Portão: build

Ao fim, o `verificar-spec` confere as três fatias contra este plano e as telas. Depois você clica o roteiro.

**Verificada (2026-12-10):** as três fatias, por um verificador novo, contra o plano, RN-HOR-01..08 e AD-091. 47 itens: 41 cumpriam; os 9 achados foram fechados numa rodada: 1 (a edição gravava sobre outra data ao remover com o formulário aberto) em `72d729d`; 2 (24 h com o dia fechado e o cartão perto do fechamento, decididos por você) em `2ac8afe`; 3 (textos confirmados por você) aqui no plano; 4 e 6 (provas que faltavam) em `fdc3c93` e `5b2b173`; 5 (plano arquivado e STATE) neste commit; 7 ("mexeu é mexeu", decidido por você) em `05a6f65`; 8 (regras e textos visíveis levados para `lib/`) em `21cbd7f`; 9 (a grade guardada na API e a RN-AG-01) em `c891646`. Portão: domínio 704, painel 313, app 209, schemas 99, API 618, lint e specs limpos; `specs:proofs RN-HOR` 8 de 8. **Fica para você:** as telas contra o protótipo e o `dev:seed`, pelo roteiro "Horário da unidade" (o painel não subiu: as portas 3000 e 5432 estão com outros projetos).

## Fora deste plano

- Ver mais de 7 dias no app (você disse "por enquanto").
- Uma tela de auditoria no painel (auditoria A).
- Ligar o horário às sessões além do aviso: nada bloqueia, nada é cadastrado sozinho (decisão 1).
- Sessão que atravessa a meia-noite (plantão e 24 h): assunto das sessões. A UPA não tem regra própria (U1).
- O caminho D (cadastrar a data especial pela sessão), descartado por segurança em 2026-12-09.

**Verificada de novo, a feature inteira (2026-12-10, AD-092):** depois das correções do roteiro, um verificador de regras e um de telas (Playwright a 1440x900 no painel), novos. **Regras:** 37 itens; 35 cumpriam; achados: 1 (sessão com uma faixa toda fora e outra dentro não avisava, RN-HOR-08) em `3731311`; 2 (a duração mantida no "todo mês" sem prova no domínio) em `e9f93d0`; 3 (o Configurar não passava pela regra testada do tipo) em `bafed56`; 4 (horário comum aberto além de 38 dias diz só "aberta agora") ficou como está, porque nenhuma unidade chega a isso. **Telas:** 3 de 8 conferiam; as diferenças desta feature (o "N de 50" fora da linha do título, o "0 de 50" na unidade nova, o contador do nome fora do campo) em `eef594c`, refeitas e iguais. **Decidido sem perguntar:** o campo de data fica o nativo do navegador (sem o dia da semana e o ▾ do protótipo), como o resto do painel; a frase "A UBS Centro não abre aos sábados." do protótipo era moldura, e o resumo da sessão segue o que já existe; os rádios nos cartões de tipo, "Adicionar unidade", a lixeira, "Configurar …" e o "Cancelar" de texto já estavam na `main` e ficam. Portão: domínio 706, painel 320, app 209, schemas 99, design 9, web 8, API 618; lint e specs limpos; `specs:proofs RN-HOR` 8 de 8.

**Code review (2026-12-10, `/code-review` do usuário):** 4 achados, todos corrigidos: o aviso de qual data vale olhava só um ano a partir do começo da nova (`977e14b`); a grade escondida com erro travava o salvar com 24 h (`0f49087`); o plantão cortado por uma data fechada aparecia aberto nesse dia no app (`60bf8a3`); sem teto para o total de datas guardadas (`c7de37e`). **Decidido sem perguntar:** com 24 h, os intervalos inválidos da grade escondida saem do envio (os válidos ficam guardados); o teto é de 1000 datas guardadas, contando as que passaram. Portão: domínio 710, painel 321, app 209, schemas 100, design 9, web 8, API 618; lint, tipos e specs limpos.
