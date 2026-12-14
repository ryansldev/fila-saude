# Roteiro da v0.1

Como rodar a v0.1 local e apresentá-la, tela a tela. Cada fatia acrescenta o seu trecho.

## Preparar

```bash
npm install
npm run dev:seed      # apaga e recria o município "exemplo"; imprime logins e sessões
npm run dev           # API em :3333, painel em http://exemplo.localhost:3000
npm run dev:mobile    # app no celular (Expo Go); IP da API em apps/mobile/.env (copie de .env.example)
```

Senha de todos: `exemplo123`. O seed monta a **UBS Centro** como uma UBS de verdade:

- **Equipe** (duas equipes de Saúde da Família): `enfermeira` e `enfermeiro`, `medica` e `medico`, `tecnica`, `dentista`, `recepcao` (que também agenda) e `gerente`.
- **Acolhimento** (demanda espontânea, Caderno de Atenção Básica 28): a enfermagem escuta, classifica o risco e encaminha para a **Consulta médica** (a mais comum), a **Consulta de enfermagem** ou a **Medicação**, filas internas que abrem junto; ou para o **Curativo**, que tem sessão própria (transferência, ainda não feita); ou só orienta.
- **Salas:** Sala de acolhimento 1 e 2, Consultórios 1 a 3, Sala de procedimentos, Sala de curativo, Sala de vacina e Consultório odontológico.
- **Sessões de agora** (na hora cheia, 4 h, mesmo fora do horário da UBS, para testar a qualquer hora): o **Curativo** na Sala de curativo, com Ana e Bruno inscritos; o **Acolhimento** nas duas salas de acolhimento, com os Consultórios 1 e 2 na Consulta médica, o 3 na de enfermagem e a Sala de procedimentos na Medicação, com seis inscritos: Ana e Elisa (rotina), Carla e Daniel (atenção), Bruno e Fábio (urgente).
- **Amanhã:** Acolhimento das 7h às 12h e das 13h às 17h; Odontologia (lista de espera) às 13h, e outra daqui a 3 dias.

## Fatia 1 — Pública básica

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Paciente | App | Entrar com a Carla (CPF `39053344705`) ou criar conta; escolher "Município Exemplo" | Tela "Olá, Carla" com a Odontologia aguardando |
| 2 | Paciente | App → Agenda | Tocar em "Curativos", "Para mim", responder (problema novo, leve; gestante) | Aviso de que a prioridade é conferida; a gaveta "só um instante" (captcha, AD-062) se resolve sozinha; inscrição confirmada |
| 3 | Paciente | App | Marcar um sinal de alarme numa nova tentativa | Tela "Procure atendimento agora" com o botão 192; não entra na fila |
| 4 | Gerente | Painel → Fila do dia | Entrar como `gerente`, escolher a sessão de Curativos, "Abrir sessão" | Senhas V-001.. remotas; no app, a senha e "Venha agora"/posição |
| 5 | Recepção | Painel → QR de entrada | Entrar como `recepcao` e deixar a tela do QR aberta no monitor | QR que muda a cada 30 s |
| 6 | Paciente | Câmera do celular ou app → "Cheguei" | Ler o QR | 1ª ida (conta não verificada): "passe na recepção para confirmar seus documentos" |
| 7 | Recepção | Painel → Fila do dia | "Conferir documentos e marcar presença" em quem aparece com pendência | "Na unidade"; a conta fica verificada e nas próximas idas o QR basta |
| 8 | Enfermeira | Painel → Estação | Entrar como `enfermeira`, escolher "Sala de procedimentos", "Chamar próximo" | Senha e nome grandes, cronômetro; no app, "É a sua vez! Vá para Sala de procedimentos" |
| 9 | Enfermeira | Estação | Rechamar, Finalizar, Chamar próximo, Não compareceu | Pulado volta à fila; sem ninguém, "Ninguém aguardando na unidade" |
| 10 | Gerente | Fila do dia | "Encerrar sessão" | Atendidos ficam; quem não foi chamado vira remanejado; no app, "Sua vez não chegou hoje" |

**Executado em 2026-11-12** por HTTP (script com as mesmas rotas do app e do painel): passos 1, 2, 4–10 conferidos (QR lido pelo link que a tela gera). Falta o clique no navegador e no celular (Expo Go); o app foi empacotado com `expo export` e passou no `expo-doctor`.

## Fatia 2 — Na unidade

Para o push chegar no celular é preciso um projeto EAS e um build de desenvolvimento (ver G6 em [decisoes-para-revisar](decisoes-para-revisar.md#fatia-2-da-v01-2026-11-13)); sem isso, o resto da fatia funciona e o aviso fica registrado como `sem_dispositivo`.

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | TV | Navegador da TV (ou outra aba) | Abrir `http://exemplo.localhost:3000/tv` | Fundo azul com um código de 6 dígitos |
| 2 | Gerente | Painel → TVs | Escolher a UBS Centro, digitar o código, "Parear" | A TV troca para "iniciar painel"; no painel, a TV aparece "online" |
| 3 | TV | /tv | Tocar "iniciar painel" | Tela da sala de espera: "atendimento ainda não começou" até abrir a sessão |
| 4 | Gerente | Painel → Fila do dia | Abrir a sessão de Curativos | A TV mostra "curativos · N aguardando · +M a caminho" e o QR de entrada |
| 5 | Paciente | Câmera do celular | Ler o QR da TV | O mesmo check-in da fatia 1 |
| 6 | Enfermeira | Painel → Estação | "Chamar próximo" duas vezes seguidas (ou chamar e rechamar) | A TV toca dois tons e mostra cada senha em destaque por 10 s, uma depois da outra; depois descem para "últimas chamadas"; nunca aparece nome |
| 7 | Paciente | App → Minha fila | Presente na unidade, tocar "vou sair um pouco" | Volta a "pode esperar em casa" com a mesma posição; ao voltar, lê o QR de novo |
| 8 | Paciente | Celular (push) | Esperar a vez | "venha agora" (cerca de 30 min antes da vez, com o prazo para chegar), "é a sua vez! senha V-001" e, se pulado, "chamamos a senha… e você não apareceu" |
| 9 | Gerente | Painel → TVs | "Revogar" | A TV volta para um código novo |

**Executado em 2026-11-13** por HTTP contra `npm run dev` (mesmas rotas do painel e da TV): passos 1–4 e 6 conferidos, com a rechamada anunciada de novo e sem nomes na tela; a varredura gravou o "sua vez" e marcou `sem_dispositivo`. `next build` do painel ok com `/tv` e `/tvs`. Falta o clique no navegador (som e fila de anúncios) e o push num celular com build de desenvolvimento.

## Acabamento do app (revisão de design de 2026-11-14)

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Paciente | App, conta nova num celular que nunca deu a permissão | Criar conta | Tela "a gente te avisa a hora de sair de casa" antes do pedido do celular; "agora não" segue sem pedir |
| 2 | Paciente | App → Minha fila | Com os avisos negados ou pulados | Faixa "os avisos estão desligados" com "ligar os avisos" (ou "abrir os ajustes", se o celular não pergunta mais) |
| 3 | Paciente | App → Minha fila | Inscrito em Curativos, tocar "não vou poder ir" | Gaveta de baixo: "você perde esta vaga"; ao confirmar, a entrada some e, no painel, fica como "saiu da fila"; o 1º da reserva entra |
| 4 | Paciente | App → Unidades | Tocar em qualquer parte do cartão do atendimento | Abre "para quem é?" com o Dr. Lino e o atendimento em pílulas; não há mais um botão azul por cartão |
| 4b | Paciente | App → "para quem é?" | "para outra pessoa" | Nome, nascimento e CPF, uma tela cada, com o selo "dados de quem vai ser atendido"; depois "qual a sua relação com Ana?" e a declaração (sem as duas, não segue); "agora umas perguntinhas rápidas"; nas perguntas, "nenhum destes" primeiro; no fim, o Dr. Lino: "prontinho! a vaga de Ana está garantida." |
| 4c | Recepção | Painel → Fila do dia | Olhar a linha de quem foi inscrito por outra conta | A pílula "por Bruno (responsável legal)" |
| 5 | Paciente | App, modo avião | Abrir minha fila, unidades ou municípios | Faixa "sem internet" com "tentar de novo"; ao abrir, logo e roda girando em vez de tela branca |
| 6 | Paciente | App → Entrar e Criar conta (iPhone) | Tocar no último campo | O teclado não cobre o campo nem o botão |

**Ainda não executado.** Conferido por código: `tsc`, lint, testes do app e da API (rota de cancelar), `expo export` para Android e iOS e `expo-doctor`. Falta rodar no celular.

## Fatia 3 — Triagem

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Gerente | Painel → Fila do dia | Abrir a sessão "Acolhimento" | Senhas A-001.. remotas |
| 2 | Recepção | Painel → Fila do dia | Conferir e marcar presença de Ana, Bruno e Carla | "Na unidade"; no app, "primeiro, a triagem" |
| 3 | Enfermeira | Painel → Estação | Escolher "Sala de acolhimento 1", "Chamar próximo" | Bruno (urgente sugerido) vem primeiro; abaixo, "Sugerido pelo app: Amarelo · Problema novo forte", a prioridade declarada e as cinco cores do Manchester com o tempo-alvo; "Finalizar" e "Chamar próximo" ficam bloqueados até escolher |
| 4 | Enfermeira | Estação de triagem | Tocar "Verde" e "Chamar próximo" | Bruno vai para a fila do atendimento com a mesma senha; no app dele, "triagem feita. agora, o atendimento" |
| 5 | Enfermeira | Estação de triagem | Com Carla chamada, tocar "Vermelho" e "Finalizar" | Faixa explicando que vermelho vai ao 1º lugar do atendimento; Carla passa à frente de todos na fila do Consultório 1 |
| 5b | Enfermeira | Estação de triagem | Com outra pessoa chamada, "Vermelho" e "Encaminhar à emergência" | Pede confirmação; a pessoa sai da fila; no app, selo "emergência" e "a enfermagem encaminhou você para a emergência" |
| 6 | Médica | Painel → Estação | Entrar como `medica`, "Consultório 1", "Chamar próximo" | Só quem já passou pelo acolhimento é chamado; sem cores nesta tela |
| 7 | Paciente | App → Minha fila | Presente, tocar "meus sintomas pioraram" | Faixa vermelha: avisar a recepção ou a enfermagem, e o botão "ligar 192" |

**Ainda não executado** no navegador nem no celular. Conferido por teste de integração (`tests/integration/v1/panel/rooms/triage.test.ts`: passos 3–6 pelas mesmas rotas) e pelos testes do painel e do app.

## Tela da fila no app (2026-11-14)

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Paciente | App → Hoje ou Atendimentos | Tocar no cartão de "Curativos" (Bruno) | Tela da fila: senha bem grande, "1º na fila" e o tempo, o próximo passo e "seu caminho hoje" (inscrição → em casa → na unidade → atendimento), com a etapa de agora em destaque |
| 2 | Paciente | Tela da fila, num serviço com triagem | Antes e depois da triagem | A triagem aparece na linha do tempo; depois dela, "atendimento · agora" |
| 3 | Enfermeira | Painel → Estação | Chamar o Bruno | Com a tela da fila aberta, ela vira a tela verde "é a sua vez!" com a sala |

**Conferido** pela prévia web (Chrome headless, com CORS desligado só para o teste): passo 1 e o toque no cartão de "hoje" levando à tela. Falta no celular.

## Fatia 4 — Privada (lista de espera, alocação e confirmação)

O seed põe Ana, Bruno, Carla (urgente sugerida) e José (sem app) na lista da **Odontologia**, com duas sessões privadas: amanhã às 13h e daqui a 3 dias às 13h. Na segunda, Bruno foi alocado há 30 h e não respondeu.

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Paciente | App → Unidades → UBS Centro | Rolar até "lista de espera" | Os serviços da unidade; Odontologia com o selo "na lista" para quem já está; tocar em outro serviço abre "para quem" e o questionário, e no fim "você está na lista de espera!" |
| 2 | Recepção (agenda) | Painel → Agendamento | Abrir a tela | Menu "Agendamento" com o contador "1"; no topo, os serviços (Odontologia com "1 alerta"), a faixa "1 pessoa para ligar · Bruno Lima sem resposta há 30 h" e, à esquerda, as duas sessões privadas com as barrinhas de vagas |
| 3 | Recepção | Agendamento → Sugestão | Ler a sugestão | Carla no topo, em amarelo, com o selo "Urgente (app)" e "Problema novo forte · gestante · espera há N dias"; só ela com o "Alocar" principal; depois Ana (pessoa idosa) e José ("sem app") |
| 4 | Recepção | Sugestão | "Alocar" Ana | Ana nas vagas da sessão com "Aguardando resposta", o prazo e as respostas; a barrinha fica amarela e o contador do menu sobe; no app dela, "confirme até …" com "vou, confirmar" e "não posso nesta data" (e o push "confirme sua consulta", com o projeto EAS) |
| 5 | Paciente (Ana) | App → cartão da Odontologia | "vou, confirmar" | Selo "inscrito"; no painel, "Confirmou" |
| 6 | Recepção | Faixa do topo → "Ver lista de ligação" | Ver Bruno no painel lateral | Linha destacada "Sem resposta: ligar", com o telefone; "Sem contato" anota a tentativa e mantém pendente |
| 7 | Paciente (Bruno) | App → cartão | "não posso nesta data" e confirmar | "você continua na lista"; no painel, a vaga fica livre e Bruno não é sugerido de novo para essa data |
| 8 | Dois agendadores | Agendamento, mesma sessão com uma vaga | "Alocar" ao mesmo tempo | Um aloca; o outro vê "A sessão não tem mais vaga. A lista foi atualizada." e a lista nova |
| 9 | Paciente | App → cartão de quem está na lista | "minha situação mudou: responder de novo" | O questionário sem "para quem"; urgente sobe a pessoa e acende o alerta do agendador |

**Tela de Agendamento refeita no design system (2026-11-16, caminho A).** **Executado por HTTP** (2026-11-16, de novo depois do design system, script contra `npm run dev` com o seed): passos 1–7 pelas mesmas rotas; o passo 8 é coberto pelo teste com dois escritores (`tests/integration/v1/panel/scheduling/scheduling.test.ts`). A página `/agendamento` responde no Next. **Falta** o clique no navegador e no celular.

## Fila do dia refeita (design system, 2026-11-16)

[Design](../design-system/fila-do-dia.md): a unidade inteira numa fila só, com busca e pílulas por serviço.

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Gerente | Painel → Fila do dia | Abrir a tela antes das sessões | Pílulas "Curativos · abre às HH:MM" e "Clínico geral · abre às HH:MM"; "A fila abre às HH:MM. Inscritos até agora: 5. Escolha o serviço acima para abrir a sessão." |
| 2 | Gerente | Pílula "Clínico geral" | "Abrir sessão" na faixa da sessão (e o mesmo em Curativos) | A faixa só aparece com um serviço escolhido; em "Todas", a recepção não vê abrir nem encerrar |
| 3 | Recepção | Fila do dia, em "Todas" | Olhar a fila | As pessoas das duas sessões juntas, em grupos com ícone e contagem (chamado agora, na unidade, a caminho); cada linha com o serviço, a situação e há quanto tempo |
| 4 | Recepção | Busca | Digitar "c002", depois o CPF inteiro de alguém | Fica só a pessoa da senha C-002; com o CPF, a pessoa (os 6 dígitos do meio batem com o mascarado) |
| 5 | Recepção | Linha "a caminho" | "Marcar presença" | A pessoa passa a "Na unidade" com "esperando a triagem · agora" |

**Conferido** por teste (domínio, rota `fila-de-hoje`, funções da busca e da linha, `Filtros` e `Busca`) e por prints no Chrome (1440 e 1024 px, estado antes de abrir, cenário com as duas sessões abertas, busca). **Falta** o clique no navegador.

## QR de entrada e unidade no menu (design system, 2026-11-16)

[Design](../design-system/qr-e-unidade.md).

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Recepção | Painel → QR de entrada | Abrir a tela com uma sessão aberta | O QR (pontos pretos, coração azul) com a barrinha de troca, as sessões abertas e o Dr. Lino explicando a quem atende, em 4 passos, como o QR funciona |
| 2 | Recepção | QR de entrada | "Abrir para o paciente (tela cheia)" | Abre `/qr-paciente` numa aba nova: QR grande, o Dr. Lino falando com o paciente e os 3 passos; arraste a aba para o monitor do balcão |
| 3 | Paciente | Monitor do balcão | Ler o QR com o celular | A pessoa passa a "na unidade" na Fila do dia |
| 4 | Gestor | Menu → cartão da unidade | Tocar no cartão | "Em qual unidade você está?": as 4 unidades com endereço, CEP, tipo, CNES e o que acontece hoje; escolher troca o painel inteiro |
| 5 | Recepção | Menu | Olhar o topo do menu | Só o cartão "UBS Centro" (uma unidade, sem troca); as páginas não têm mais seletor de unidade |

**Conferido** por teste (QR lido por leitor automático a 600 e 160 px, resumo de hoje na API, escolha da unidade e menu por unidade) e por prints no Chrome; o QR real (107 caracteres) foi lido nos prints. **Falta** o clique no navegador e ler com um celular de verdade.

## Estação refeita (design system, 2026-11-16)

[Design](../design-system/estacao.md). Antes: `npm run dev:seed`, abrir a sessão de hoje e marcar a presença de dois pacientes na Fila do dia.

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Enfermeira | Painel → Estação | Abrir a tela | No topo, o serviço e o cartão "Sala de acolhimento 1"; a fila com "aguardando na unidade" (senha, primeiro nome, há quanto tempo) e "a caminho"; "Estação livre" com **Chamar o próximo** |
| 2 | Enfermeira | Estação | Chamar o próximo | A faixa "chamado, esperando entrar" com Rechamar, Não compareceu e **Compareceu**; a classificação fica fechada |
| 3 | Enfermeira | Estação | Compareceu | "na sua sala há 00:05", "desfazer" e as 5 pílulas de cor; o ícone do celular na cor sugerida; "ver as cinco cores do Manchester" abre os nomes e os tempos-alvo |
| 4 | Enfermeira | Estação | Marcar uma cor e "Finalizar e chamar o próximo" | A pessoa vai ao atendimento e a próxima é chamada |
| 5 | Médico | Estação de atendimento | Chamar e "Finalizar e chamar o próximo" sem Compareceu | Fecha normalmente (o comparecimento é marcado sozinho) |

**Conferido** por teste (domínio, API com triagem e fila à vista, tela nas duas fases) e por prints no Chrome. **Falta** o clique no navegador.

## TV branca e azul (design system, 2026-11-16)

[Design](../design-system/tv.md).

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Gestor | Navegador da TV → `/tv` | Abrir | Fundo branco, o coração azul e o código de 6 dígitos num quadro azul-claro |
| 2 | Gerente | Painel → TVs | Parear com o código | A TV mostra a unidade e o botão azul "iniciar painel" |
| 3 | Gerente | TV | Tocar em "iniciar painel" | Topo com a marca, a unidade e a hora; "aguarde a sua senha"; serviços com "aguardando" e "a caminho" com ícone; o QR |
| 4 | Enfermeira | Estação | Chamar o próximo | Na TV, o cartão da chamada fica azul com a senha enorme e "→ triagem 1" por alguns segundos; a senha entra em "últimas chamadas" |

**Conferido** por teste de componente e por prints a 1920×1080. **Falta** ver numa TV de verdade, de longe.

## App: página da unidade com a faixa de dias (design system, 2026-11-16)

[Design](../design-system/app-unidade.md). Reinicie `npm run dev:mobile` antes (o Metro antigo não vê o pacote de design).

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Paciente | App → Agenda → UBS Centro | Abrir | Cartão da unidade (tipo como etiqueta, endereço em duas linhas, "como chegar"); "escolha o dia" com "novembro de 2026" em azul; a faixa com "hoje 16" e "amanhã 17" e o botão "calendário" no fim |
| 2 | Paciente | Faixa | Tocar em "amanhã 17" | Só os atendimentos de amanhã, cada um com horário e profissional com ícone, a pílula de vagas e "quero ir" |
| 3 | Paciente | Faixa | Tocar em "calendário" | O mês sobe por baixo: dias com atendimento azuis, o resto apagado; "ver terça, 17 de novembro" escolhe o dia |
| 4 | Paciente | Lista de espera | Olhar | Um cartão por serviço com "entrar na lista" ou "na lista" e "outra pessoa" |

**Conferido** por teste (dias, mês e ano, grade do mês) e por prints na prévia web. **Falta** no celular de verdade (gaveta nativa, rolagem da faixa trocando o mês).

## App: entrar (design system, 2026-11-16)

[Design](../design-system/app-entrar.md).

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Paciente | Boas-vindas → "já tenho conta" | Abrir | O Dr. Lino grande, "que bom te ver de novo!", CPF e senha com o olho no campo, "esqueci a senha", "entrar" aceso e "ainda não tenho conta" |
| 2 | Paciente | Entrar | Tocar "entrar" vazio | Os dois campos em vermelho: "digite o CPF." e "digite a senha." |
| 3 | Paciente | Entrar | Tocar o olho | A senha aparece; tocar de novo esconde |
| 4 | Paciente | Entrar | "esqueci a senha" | A gaveta com o Dr. Lino ("sem problema!"), "leve um documento com foto" e "ver as unidades perto de mim" |

**Conferido** por teste (o que falta em cada campo) e por prints na prévia web. **Falta** no celular de verdade (teclado aberto, gaveta nativa).

## App: criar conta, uma pergunta por tela (design system, 2026-11-16)

[Design](../design-system/app-cadastro.md).

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Paciente novo | Boas-vindas → começar → criar conta | Abrir | "oi! vamos criar a sua conta. qual é o seu nome completo?" com o Dr. Lino pequeno; X na barra; "já tenho conta" |
| 2 | Paciente novo | CPF | "continuar" vazio | "digite o CPF." embaixo do campo; com um CPF errado, "CPF inválido…" |
| 3 | Paciente novo | Senha | Digitar | "pelo menos 8 caracteres" fica verde com ✓ ao chegar em 8 |
| 4 | Paciente novo | Confira | "corrigir" no celular, mudar e "continuar" | Volta ao confira com o celular novo; "criar conta" entra no app |
| 5 | Paciente | Criar conta com o CPF da Ana | Criar | Volta à tela do CPF com o erro e "entrar com este CPF" (o "entrar" abre com o CPF preenchido) |
| 6 | Paciente | Entrar | Abrir | O Dr. Lino pequeno com o balão "que bom te ver de novo!…" |

**Conferido** por teste (ordem das telas, erros, regra da senha, corrigir, erro do servidor) e por prints na prévia web. **Falta** no celular de verdade (teclado de cada campo, voltar do Android).

## App: a aba "hoje" (design system, 2026-11-16)

[Design](../design-system/app-hoje.md). Antes: `npm run dev:seed` e o cenário da fila (sessão de hoje aberta, uma pessoa chamada).

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Bruno | App → hoje | Abrir | "boa tarde, Bruno!"; o bilhete "venha agora!" do clínico geral com a senha enorme e "cheguei: ler o QR"; em "também hoje", curativos com "2º" |
| 2 | Bruno | Bilhete | Tocar no "⋯" | A gaveta com "ver o caminho do dia" e só as ações que valem |
| 3 | Bruno | Topo | Com os avisos desligados | O sininho com ponto amarelo; tocar liga os avisos |
| 4 | Ana | App → hoje | Abrir | O bilhete dos curativos ("venha agora!") e o clínico geral em "1º, você é o próximo" |

**Conferido** por teste (ordem, bilhete, linha, nomes) e por prints na prévia web. **Falta** no celular de verdade.

## Salas e encaminhar (AD-085, AD-086)

[Escolher a sala](../design-system/estacao-sala.md) e [finalizar encaminhando](../design-system/estacao-encaminhar.md). Antes: `npm run dev:seed`; como `gerente`, abrir a sessão do **Acolhimento** em "Atendimentos do dia"; como `recepcao`, marcar a presença de quatro pessoas. Para duas pessoas ao mesmo tempo, a segunda numa janela anônima.

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Enfermeira | Painel → Estação | Abrir a tela | "Em qual sala você está?" com as salas das filas que a enfermagem atende: as duas de acolhimento, o Consultório 3, a Sala de procedimentos e a de curativo; os consultórios médicos não aparecem |
| 2 | Enfermeira | Lista de salas | Escolher "Sala de acolhimento 1" | Entra na sala; ao recarregar a página, volta direto para ela |
| 3 | Enfermeiro | Painel → Estação (janela anônima) | Abrir a tela | A Sala de acolhimento 1 em uso pela "Enfermeira Exemplo", com o "Assumir" só depois de 30 min parada; escolher a "Sala de acolhimento 2" |
| 4 | Médica | Painel → Estação | Abrir a tela e buscar "acolhimento" | Só os Consultórios 1 e 2; a busca não acha nada ("Nenhuma sala ou fila sua com “acolhimento”"), sem aviso das salas de acolhimento |
| 5 | Enfermeira | Sala de acolhimento 1 | Chamar, tentar "trocar de sala" | Não troca: pede para finalizar antes |
| 6 | Enfermeira | Sala de acolhimento 1 | "Compareceu", escolher uma cor e tocar no campo "Para onde [nome] vai?" | O campo já vem com **Consulta médica** ("a mais comum"); a lista tem a busca no topo, Consulta de enfermagem, Medicação e, separado, **Não encaminhar**; digitar "enferm" deixa só a Consulta de enfermagem; o Curativo não aparece (sessão própria: transferência) |
| 7 | Enfermeira | Sala de acolhimento 1 | Finalizar com a Consulta médica | O aviso no canto (toast) "[senha] [nome] vai para a fila Consulta médica, com a mesma senha e a cor [cor]." |
| 8 | Médica | Estação → Consultório 1 | Olhar a fila | A pessoa encaminhada, presente, pronta para chamar |
| 9 | Enfermeiro | Sala de acolhimento 2 | Chamar, cor, escolher **Medicação** e finalizar | A pessoa na fila da Sala de procedimentos (a `tecnica` vê ao escolher essa sala) |
| 10 | Enfermeira | Sala de acolhimento 1 | Chamar, cor, **Não encaminhar** e finalizar | O aviso no canto (toast) "[senha] [nome]: atendimento terminado aqui."; a pessoa não vai a nenhuma fila |
| 11 | Gerente | Painel → Salas | Olhar e "Liberar a sala" do Enfermeiro | Quem está em cada sala; a estação do enfermeiro volta sozinha para "Em qual sala você está?", com "Você não está mais nesta sala." |
| 12 | Enfermeira | Sala de acolhimento 1 | Chamar alguém e tocar "Sair" no menu | Não sai: "Finalize o atendimento de [senha] antes de sair da sala." embaixo do nome |
| 13 | Enfermeira | Sala de acolhimento 1 | Finalizar, "Sair", entrar de novo e abrir a Estação | Volta ao login; ao entrar, "Em qual sala você está?" (a sala não ficou guardada) e, em Salas, a Sala de acolhimento 1 livre |

**Conferido** por teste (domínio, API e telas) e **clicado** por você em 2026-12-08, tudo certo.

## Horário da unidade (RN-HOR-01..08, AD-091)

Antes: `npm run dev:seed`. No painel, como `gestor` (Unidades) e `gerente` (Sessões); no app, qualquer conta.

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Gestor | Painel → Unidades | Olhar a coluna "Horário" | UBS Centro "seg a sex, 07:00 às 12:00 e 13:00 às 17:00"; as duas unidades mistas, uma "aberta 24 horas" (São José) e a outra "seg a sex, 07:00 às 19:00" (Santa Luzia); o tipo "Unidade mista" na coluna Tipo |
| 2 | Gestor | Unidades → "Ver horários" da Santa Luzia | Abrir | "Fuso de Brasília"; a semana "seg a sex 07:00 às 19:00" e "sáb e dom fechada"; em Datas especiais, "Plantão", "toda semana, de sex 19:00 a seg 07:00", com a pílula "aberta" |
| 3 | Gestor | "Ver horários" da São José | Abrir | Os 7 dias, cada um "aberta o dia todo"; "Nenhuma data especial." |
| 4 | Gestor | Unidades → "Adicionar unidade" | Trocar o tipo de UBS para Unidade mista e de volta | A grade some com "Aberta 24 horas" marcada e volta com seg a sex, 07:00 às 12:00 e 13:00 às 17:00; mexer num horário e trocar o tipo não muda mais nada. Em Configurar uma unidade salva, trocar o tipo nunca muda o horário |
| 5 | Gestor | O mesmo formulário | "+ intervalo" na segunda até o 4º | O botão some no 4º intervalo |
| 6 | Gestor | Configurar a UBS Centro → Datas especiais | Olhar | "2 de 50"; Natal e Ano-Novo, "todo ano", com a pílula "fechada" |
| 7 | Gestor | Configurar a UBS Centro | "+ Adicionar data especial" e "Pronto" em branco | O formulário abre em branco ("Não repete", sem "Até"); os erros embaixo de cada campo ("Escreva o nome.", "Escolha a data e a hora.", "Escolha aberta ou fechada.") |
| 8 | Gestor | O mesmo formulário | "Campanha", 25/12/2026 das 08:00 às 12:00, Aberta | Ao escolher o dia do começo, o término recebe o mesmo dia (e vice-versa, se o começo estiver vazio); as horas aparecem inteiras. O aviso amarelo "Em 25/12/2026 esta data vale no lugar de “Natal” (todo ano, fechada). Nos outros anos, “Natal” continua." |
| 9 | Gestor | O mesmo formulário | Trocar para "Todo mês" com o começo num dia 31 | O aviso "Nem todo mês tem o dia 31. Em fevereiro, abril, junho, setembro e novembro, esta data não acontece." Começando no dia 25 e terminando no 31: "…esta data termina no começo do mês seguinte." |
| 10 | Gestor | O mesmo formulário | Fim antes do começo | "O fim precisa ser depois do começo." embaixo de Termina |
| 11 | Gestor | Configurar a UBS Centro | "Pronto", remover a data com o ✕ e "Cancelar" | A data entra na lista e sai sem pergunta; Cancelar fecha sem gravar nada |
| 12 | Gerente | Painel → Sessões → abrir a sessão | Uma fila da UBS Centro num sábado, das 08:00 às 12:00 | No resumo, "A unidade está fechada nesse horário. A sessão pode ser aberta mesmo assim, e os pacientes conseguem se inscrever."; o botão "Abrir mesmo assim" |
| 13 | Gerente | O mesmo resumo | Trocar para um dia útil, das 16:00 às 18:00 | "A unidade fecha às 17:00, antes do fim da sessão. A sessão pode ser aberta mesmo assim." |
| 14 | Gerente | O mesmo resumo | Das 06:00 às 10:00 | "A unidade abre às 07:00, depois do começo da sessão. A sessão pode ser aberta mesmo assim."; das 08:00 às 11:00, nenhum aviso e "Criar sessão" |
| 15 | Paciente | App → Unidades | Olhar a lista | Embaixo do nome, só o bairro (sem o tipo) |
| 16 | Paciente | App → UBS Centro | Abrir | Sem a pílula do tipo; "aberta agora" (verde) e "fecha às 12:00", ou "fechada agora" (vermelha) e "abre…"; "próximos 7 dias" começando em "hoje", em azul |
| 17 | Paciente | App → Unidade Mista Santa Luzia | Abrir numa quinta | O plantão numa linha só, "de sex, …, às 19:00 até seg, …, às 07:00", com "plantão" embaixo, sem linha para sábado e domingo |
| 18 | Paciente | App → Unidade Mista São José | Abrir | "aberta 24 horas" e os 7 dias "aberta o dia todo" |

## Resumo do dia para o gestor (RNF-MET-02, AD-095)

Depois do `npm run dev:seed`: a UBS Centro tem uma manhã de **ontem** já atendida e encerrada (14 inscritos no Acolhimento).

| # | Quem | Onde | O que fazer | O que se vê |
| --- | --- | --- | --- | --- |
| 1 | Gerente | Login | Entrar | O painel abre em "Resumo do dia", no grupo "Gestão" no topo do menu |
| 2 | Gerente | Resumo do dia | Olhar | "UBS Centro (troca no menu)", "ontem, …" entre as setas; "Hoje ainda não teve atendimento: mostrando o último dia com dados."; a espera média por pessoa em destaque, a mais longa e a fila dela; as barras por serviço (Consulta médica, Consulta de enfermagem, Acolhimento; Medicação "sem medida") |
| 3 | Gerente | O mesmo cartão à direita | Olhar | "As 14 pessoas que entraram"; a barra colorida e a legenda (12 atendidos, 1 desistência, 1 remanejado: o Manoel, que não veio, sai como remanejado no encerramento) somando 14; "43% entraram pelo app" |
| 4 | Gerente | As setas | "‹" duas vezes e "›" até hoje | "Nenhum atendimento neste dia." com "Ver o último dia com dados", que volta para ontem; em "hoje", a seta "›" fica desligada |
| 5 | Gestor (SMS) | Trocar de unidade no menu | Escolher uma unidade sem fila | "Os números aparecem depois do primeiro dia de fila.", sem as setas |
| 6 | Recepção | Login | Entrar | Sem o grupo "Gestão" no menu |
