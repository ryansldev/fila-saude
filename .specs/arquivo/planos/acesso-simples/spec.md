# Acesso da equipe: RBAC padrão (aprovado e feito em 2026-12-22, AD-110)

**Pessoa → papel (role) → permissões.** A pessoa recebe um ou mais papéis em cada unidade; as permissões ficam só no papel, nunca na pessoa. A **profissão** é um dado da pessoa, separado do papel. Substitui ocupação + função de gestão + "Agendar". As regras de hoje estão em [permissões](../../../specs/permissoes/spec.md) (RN-PERF-04, 06 e 07); este arquivo guarda o porquê.

No código, `role`; na tela, "função", que é a palavra da UBS.

## O que você decidiu (2026-12-22)

- Primeiro pedido: "altere o modelo de rbac. precisamos simplificar... talvez ter apenas uma role e um conjunto de permissoes configurável pelo admin".
- Depois de ver o desenho com caixas por pessoa: "essa funcao nao seria role? reveja pra fazer um RBAC padrao".
- Depois de ver um papel por profissão: "parece muito específico" e "o cara que gerencia vai poder criar as roles que quiser né?". Os papéis por profissão saíram, e só a gestão municipal cria papéis, como recomendado.
- Aprovação do desenho revisado: "show de bola, pode desenvolver".
- Sobre excluir papel em uso: "pode liberar a funcao de excluir. Mas aí avisa que vao ficar sem as permissoes aqueles que tem ela".

| Resposta anterior | Agora |
| --- | --- |
| As permissões se ajustam na pessoa | **Muda:** ajustam-se no papel, e valem para todos que o têm |
| Uma função por pessoa em cada unidade | **Muda:** um ou mais papéis, que se somam; é assim que se trata a exceção |
| Vale por unidade | Fica |
| O gerente libera o que tem, menos "Cuidar da equipe" | Fica: ele dá qualquer papel de unidade que não tenha "Cuidar da equipe" |

## Por que mudar (evidência no código, 2026-12-22)

- São 12 ocupações, 4 funções de gestão e, por baixo, 9 papéis que ninguém vê: três nomes para a mesma ideia.
- Só o gerente abre sessão: sem ele, a unidade não abre a fila.
- O gerente não consegue editar quem também trabalha numa unidade que ele não gerencia.

## Os papéis

Seis vêm prontos; os outros, a gestão municipal cria.

| Papel | `role` | Permissões de partida | Vale em |
| --- | --- | --- | --- |
| Administrador(a) municipal | `sms_management` | fixo: unidades, papéis, toda a equipe, indicadores e relatórios do município | município |
| Regulação municipal | `sms_regulation` | fixo: lança pacientes da regulação | município |
| Gerente da unidade | `unit_manager` | Sessões, Configurar, Indicadores, Equipe | unidade |
| Recepção | `reception` | Receber | unidade |
| Agendamento | `scheduler` | Agendar | unidade |
| Atendimento | `care` | Chamar | unidade |

## A profissão

Uma por pessoa, opcional (médico, enfermeiro, dentista…). Sozinha não abre nada no painel. Para quem tem "Chamar pacientes", ela decide:

- **quais filas a pessoa chama**: a fila continua dizendo quais profissões a atendem (AD-085);
- **o que é da profissão**: classificar o risco (enfermeiro, Cofen 661/2021), encaminhar para fora da unidade (médico, AD-088), ver o questionário e a resposta sobre autolesão (enfermagem). Classificar e encaminhar, nenhum papel dá; o questionário também vem com Receber e Agendar, e a resposta sobre autolesão, com Agendar.

## As permissões

| Permissão | `permission` | O que libera (ações da matriz) |
| --- | --- | --- |
| Receber pacientes | `receive_patients` | incluir no balcão, conferir e marcar presença, "não confere", prioridade, redefinir acesso, bloquear conta, anular falta, contingência, criar entrada, lista do dia, documentos, questionário |
| Agendar da lista de espera | `schedule_waitlist` | validar requisição, alocar e responder pelo paciente, lançar regulado, remarcar, documentos, questionário e a resposta sobre autolesão (RN-RISCO-06, sem mudança) |
| Chamar pacientes | `call_patients` | chamar, rechamar, pular, finalizar; só nas filas que aceitam a profissão da pessoa |
| Abrir e encerrar sessões | `manage_sessions` | abrir, cancelar, encerrar, visibilidade, lista do dia |
| Configurar filas, salas e TVs | `configure_unit` | filas, sessões, salas, TVs |
| Ver indicadores | `view_metrics` | os Indicadores da unidade |
| Cuidar da equipe | `manage_team` | cadastrar pessoas, dar e tirar papéis na unidade |

## As cenas

- **Enfermeira que cobre as férias do gerente:** a gestão municipal cria uma vez o papel "Apoio à gerência" (Sessões, Configurar, Indicadores). O gerente o dá à enfermeira na UBS Centro e tira na volta. Na outra unidade ela segue só com Atendimento.
- **Recepção que agenda:** Recepção + Agendamento, como já é hoje.
- **O município quer que toda recepção abra sessão:** a gestão marca "Abrir e encerrar sessões" no papel Recepção, uma vez, e vale em todas as unidades.

## As regras

- O acesso de uma pessoa numa unidade é a **soma dos papéis** que ela tem ali, mais os do município. Não há permissão avulsa nem negação.
- **Gestão municipal** cria papéis (nome único e ao menos uma permissão), ajusta os que não são fixos e dá qualquer papel. Os papéis criados valem em todas as unidades. Exclui qualquer papel que não seja fixo, inclusive os que vêm prontos.
- **Excluir papel em uso** é permitido, com confirmação que diz quem perde as permissões e quem fica sem acesso nenhum. Quem fica sem papel mantém a conta, mas não usa o painel até receber outro; só a gestão municipal vê essa pessoa na lista ("Sem função").
- **Quem cuida da equipe** (o gerente) dá e tira papéis só na unidade dele, menos os do município e os que têm "Cuidar da equipe". Não mexe em quem também cuida da equipe, nem cria ou ajusta papéis. Muda a profissão só de quem trabalha apenas na unidade dele.
- **Ninguém muda o próprio acesso.** O município mantém ao menos uma pessoa na gestão municipal.
- O gerente **tira da unidade**. A conta só é excluída quando ele tira a pessoa da última unidade, ou pela gestão municipal.
- Quem fica sem "Chamar pacientes", ou muda de profissão, sai da sala que ocupava (AD-086).
- Dar, tirar, ajustar ou excluir papel fica na auditoria, com quem fez.
- A API confere tudo de novo; a tela só evita mostrar o que seria recusado.

## A tela

[Protótipo](https://claude.ai/artifact/HHfg5uJqxMYcmhXMAmG65j). A Equipe tem duas abas:

- **Pessoas:** como hoje (busca, filtros por unidade e função), com a profissão numa coluna e cada função ao lado da sua unidade, em texto. No cadastro, "Com isso, pode" mostra na hora o resultado das funções marcadas.
- **Funções:** uma tabela de funções por permissões, para comparar; em tela estreita, as permissões viram texto embaixo do nome.

## Como fica por dentro

- **Banco:** `staff_role` (`id`, `name`, `permissions[]`; os seis prontos têm o mesmo `id` em todo município); `user_role` (`user_id`, `role_id`, `unit_id` nulo no município); `occupation` passa para `staff_user`, e `unit_link` sai.
- **Domínio:** a matriz por permissão (`permissions.ts`), os papéis prontos, a profissão e a soma dos papéis (`accessOf`, em `staff.ts`). Saem `Profile` e `rolesOf`. O paciente sai da matriz da equipe; o acesso dele já é conferido pela conta.
- **API:** `occupation` e `roles: [{ roleId, unitId }]` no cadastro da equipe; o `me` traz as permissões já somadas por unidade. Rotas novas para listar, criar, ajustar e excluir papéis. Ao salvar, o papel de unidade que o ator não gerencia fica como está.
- **Dados de hoje:** a ocupação vira a profissão. Quem chama pacientes recebe Atendimento; recepção, gerente, agendar e gestão viram o papel de mesmo nome. Agente comunitário e saúde bucal, que hoje não acessam nada, ficam sem papel. Se alguém tiver duas ocupações, a migração para e avisa (nenhum dado de exemplo tem). Não há produção.

## Decidido na execução

- **Trocar de profissão tira a pessoa da sala em qualquer caso**, sem conferir se a fila aceita a nova; ela escolhe a sala de novo.
- **O aviso de excluir diz também** que quem está numa sala e não puder mais chamar sai dela.
- **Quem fica sem função** consegue entrar, mas só vê "Você está sem função no painel", com a quem pedir.
- **Sem profissão que alguma fila aceite**, "Chamar pacientes" mostra um aviso no cadastro, mas não impede salvar.
- **Mais de 4 lugares para dar acesso** viram uma lista, no lugar dos botões.
- **O gerente vê "Outra unidade"** no lugar do nome quando a pessoa trabalha numa unidade que não é dele.
- **As mensagens de sucesso do painel** aparecem embaixo, à esquerda, para não cobrir o "Salvar".

## Fica de fora

- Criar papel que valha no município todo, como a Regulação.
- Mais de uma profissão por pessoa.
- Permissões de um papel diferentes em cada unidade.
- Papel com prazo ("só nas férias").
- Trocar senha, corrigir nome e suspender acesso.

## Riscos

- **Ajuste com alcance grande:** mudar um papel muda o acesso de todos que o têm, no município todo. A tela diz quantas pessoas são antes de salvar.
- **Papéis demais:** cada um que se cria é mais um para manter. A lista mostra quantas pessoas têm cada um.
- **Papel esquecido:** o "Apoio à gerência" das férias continua até alguém tirar.
- **Abrange todas as telas do painel**, porque todas conferem acesso.
