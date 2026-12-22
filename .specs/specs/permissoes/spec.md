# Permissões

**Pessoa → papel (role) → permissões.** A pessoa recebe um ou mais papéis ("função", na tela) em cada unidade; as permissões ficam só no papel e se somam. A **profissão** é um dado da pessoa, à parte (RN-PERF-07). As colunas da matriz são as permissões: as duas primeiras são dos papéis fixos do município, as três últimas vêm da profissão, e as do meio são as que a gestão municipal combina nos papéis (AD-110). A matriz lista as ações sensíveis; as demais estão nas regras.

O paciente não está na matriz: ele vê e muda só o que é dele ou de quem ele marca (documentos, questionário, inscrição, cancelar, "Outra data", "Desistir", check-in, "Vou sair").

**RN-PERF-01 · Escopo**
O acesso a respostas do questionário e a documentos segue a matriz abaixo, sempre restrito à unidade do perfil.

**RN-PERF-02 · Concorrência na alocação**
QUANDO dois agendadores tentarem alocar a mesma vaga, O SISTEMA DEVE aceitar só a primeira; a segunda recebe erro e a lista atualizada.

**RN-PERF-03 · Ajustes que mexem na ordem ou no histórico**
QUANDO a recepção dar ou tirar prioridade, informar risco alto no balcão, anular falta ou registrar período de contingência, O SISTEMA DEVE exigir motivo, gravar auditoria e levar o ajuste ao relatório do gestor, por usuário.
*Decisões: AD-023.*

**RN-PERF-04 · Quem dá acesso a quem**
QUANDO alguém cadastrar ou mudar a equipe do painel, O SISTEMA DEVE aceitar só se: o ator é da gestão municipal (qualquer pessoa e papel); ou ele tem "Cuidar da equipe" na unidade, e aí mexe só nos papéis dela, sem dar papel do município nem papel que cuide da equipe, e sem mexer em quem também cuida da equipe. Os papéis da pessoa em outras unidades ficam como estão, e a profissão só muda se ele cuida de todas as unidades dela. Ninguém muda o próprio acesso. O município mantém ao menos uma pessoa na gestão municipal. Só se exclui da equipe quem fica todo no alcance do ator.
*Decisões: AD-110.*

**RN-PERF-05 · Classificação de risco**
A classificação de risco é ato privativo do enfermeiro (Resolução Cofen 661/2021). O técnico de enfermagem pode chamar na estação de triagem para o acolhimento e a aferição de sinais vitais, mas não confirma o nível de risco: ao finalizar, a pessoa volta à triagem como acolhida e o enfermeiro a chama antes dos outros para classificar.
*Decisões: AD-061.*

**RN-PERF-06 · Papéis**
O município começa com seis papéis: Administrador(a) municipal e Regulação municipal, que são fixos e valem no município todo; Gerente da unidade, Recepção, Agendamento e Atendimento. QUANDO a gestão municipal criar ou ajustar um papel, O SISTEMA DEVE exigir nome único e ao menos uma permissão; ele vale em todas as unidades, e o ajuste vale na hora para quem o tem. QUANDO ela excluir um papel em uso, O SISTEMA DEVE avisar antes quem perde as permissões e quem fica sem acesso. Quem fica sem papel mantém a conta, mas não usa o painel. Cada mudança fica na auditoria.
*Decisões: AD-110.*

**RN-PERF-07 · Profissão**
A profissão é uma por pessoa e opcional; sozinha não abre nada. Para quem tem "Chamar pacientes", ela decide quais filas a pessoa chama (AD-085) e os atos reservados: classificar o risco (enfermeiro), encaminhar para fora da unidade (médico, AD-088) e ver o questionário e a resposta sobre autolesão (enfermagem). QUANDO a pessoa deixar de poder chamar na unidade, ou mudar de profissão, O SISTEMA DEVE tirá-la da sala que ocupava (AD-086).
*Decisões: AD-110.*

## Matriz

<!-- gerado: permissoes -->
| Ação | Gestão municipal | Regulação municipal | Cuidar da equipe | Configurar | Sessões | Indicadores | Receber | Agendar | Chamar | Classificar (enfermeiro) | Respostas (enfermagem) | Encaminhar (médico) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Criar unidades e regras do município | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| Criar, ajustar e excluir funções e as permissões delas (RN-PERF-06) | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| Cadastrar a equipe no painel: profissão e funções em cada unidade (RN-PERF-04) | ✓ |  | ✓ (da própria unidade, sem quem cuida da equipe) |  |  |  |  |  |  |  |  |  |
| Ver relatório de ajustes por usuário (RN-PERF-03) | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| Exportar CSV das métricas do piloto (RNF-MET-01) | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| Ver os Indicadores da unidade num período: espera, atendidos, faltas e as seções (AD-095, AD-096) | ✓ |  |  |  |  | ✓ |  |  |  |  |  |  |
| Configurar serviços, sessões, estações; parear e revogar TV |  |  |  | ✓ |  |  |  |  |  |  |  |  |
| Abrir, cancelar, encerrar sessão; mudar visibilidade |  |  |  |  | ✓ |  |  |  |  |  |  |  |
| Imprimir a lista do dia, uso interno (RN-CONT-01) |  |  |  |  | ✓ |  | ✓ |  |  |  |  |  |
| Criar entrada; escolher data quando remanejado de sessão pública |  |  |  |  |  |  | ✓ | ✓ (remarcar por quem não tem app) |  |  |  |  |
| Validar requisição |  |  |  |  |  |  |  | ✓ |  |  |  |  |
| Alocar; confirmar ou recusar em nome do paciente |  |  |  |  |  |  |  | ✓ |  |  |  |  |
| Lançar paciente de serviço regulado, inclusive no dia; remover lançamento não chamado (RN-ENC-06) |  | ✓ |  |  |  |  |  | ✓ |  |  |  |  |
| Confirmar nível de risco |  |  |  |  |  |  |  |  |  | ✓ |  |  |
| Encaminhar para fora da unidade ao finalizar: UPA, hospital, maternidade, CAPS, outro serviço ou remoção pelo SAMU (RN-CHAM-04) |  |  |  |  |  |  |  |  |  |  |  | ✓ |
| Incluir paciente no balcão; marcar presença |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Verificar conta; conferir pessoa atendida; validar pré-cadastro; marcar presença na mesma ação (RN-FILA-05) |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Redefinir acesso com documento conferido (RN-ID-01) |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Conferir ou tirar prioridade legal |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Dar prioridade legal, só na inclusão pelo balcão ou na 1ª presença de paciente sem app (RN-RISCO-04) |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| "Não conferiu" (identidade não confere) (RN-FILA-05) |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Bloquear conta usurpada (RN-ID-03) |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Anular falta por 2 pulos, com motivo (RN-FALTA-02) |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Registrar período de contingência e atendidos na volta (RN-CONT-02) |  |  |  |  |  |  | ✓ |  |  |  |  |  |
| Ver documentos (foto do documento, Cartão SUS) |  |  |  |  |  |  | ✓ | ✓ |  |  |  |  |
| Ver respostas do questionário |  |  |  |  |  |  | ✓ | ✓ |  |  | ✓ |  |
| Ver resposta sobre pensamentos de tirar a própria vida (RN-RISCO-06) |  |  |  |  |  |  | só ao aplicar no balcão | ✓ |  |  | ✓ |  |
| Chamar, rechamar, pular, finalizar |  |  |  |  |  |  |  |  | ✓ (a fila da sala aceita a profissão) |  |  |  |
<!-- /gerado -->
