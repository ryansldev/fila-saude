# Nomes no código (inglês)

O código, os campos da API e do banco, os comentários e os testes são em inglês (decisão de 2026-11-16). Os textos que as pessoas leem (app, painel, TV) e os endereços das telas do painel e do app continuam em português; as specs continuam em português e citam os nomes do código como estão. Esta tabela é a fonte única: um termo do domínio tem um nome só em todo o código. IDs das specs (RN-…, AD-…, PD-…) não mudam.

## Conceitos

| Português (specs, telas) | Código |
| --- | --- |
| município | `municipality` |
| unidade (UBS, policlínica, unidade mista, UPA) | `unit` (`ubs`, `polyclinic`, `mixed`, `upa`) |
| aberta 24 horas | `alwaysOpen` |
| horário da semana (grade) | `time` |
| data especial (plantão, campanha, feriado, recesso): começa, termina, aberta, repete, até | `specialDates` (`name`, `start`, `end`, `open`, `repeat`, `until`) |
| repete: não repete, toda semana, a cada 2 semanas, todo mês, todo ano | `none`, `weekly`, `biweekly`, `monthly`, `yearly` |
| fila (para entrar numa sala: Triagem, Consulta clínica, Curativo) | `queue` |
| sessão (atendimento numa data) | `session` |
| dia da sessão (quem espera e quem foi chamado) | `sessionDay` |
| sala (onde a pessoa é chamada; a tela que a opera é a "Estação") | `room` |
| caminho de chegada (app, app com requisição, balcão, regulação, encaminhada) | `channel` (`app`, `app_referral`, `desk`, `regulation`, `forward`) |
| prazo do caminho (até a abertura, 24 h ou 3 dias antes) | `releaseBefore` (`opening`, `24h`, `3d`) |
| fila interna (só encaminhada) | `isInternal` |
| fila com classificação de risco | `classifiesRisk` |
| caminho da sessão (a fila de entrada e as internas) | `path` |
| TV | `tv` |
| entrada (pedido de atendimento de uma pessoa numa fila) | `entry` |
| item da fila | `queueItem` |
| atendimentos do dia (a unidade inteira, para a recepção) | `todayList` |
| lista de espera | `waitlist` |
| lista de espera do site (quem decide pela saúde do município, à espera da implantação) | `siteWaitlist` |
| reserva | `reserve` |
| senha | `ticket` (o número: `ticketNumber` quando precisar distinguir) |
| vaga | `slot` |
| chamada | `call` |
| pulo | `skip` |
| falta | `noShow` |
| presença / check-in | `attendance` / `checkIn` |
| conferência (na recepção) | `verification` |
| pendência | `pending` (tipo `PendingCheck`) |
| inscrição (paciente entra numa sessão pública) | `signUp` |
| alocação (agendador põe numa sessão privada) | `allocation` |
| lançamento (serviço regulado) | `regulatedEntry` |
| remanejamento | `reassignment` |
| requisição (pedido médico) | `referral` |
| pré-cadastro | `preRegistration` |
| contingência | `contingency` |
| auditoria | `audit` |
| aviso (push) | `notice` (canal de push: `push`) |
| "venha agora" (o aviso único) / até quando chegar | `comeNow` / `arrivalDeadline` |
| "vou sair" | `leaving` |
| estimativa | `estimate` |
| tempo médio | `averageTime` |
| janela | `window` |
| prazo | `deadline` |
| fuso | `timeZone` |
| configuração | `config` |
| regras do município | `municipalityRules` |
| série (recorrência) | `series` |
| paciente (conta do app) | `patient` |
| pessoa local (atendida sem conta ou informada por outra conta) | `localPerson` |
| pessoa atendida | `attendedPerson` |
| responsável (conta que inscreveu) | `guardianPatientId` / `guardian` |
| relação com a pessoa | `relationship` (`legal_guardian`, `caregiver`, `family_or_friend`) |
| declaração | `declared` |
| usuário do painel | `staffUser` |
| equipe | `staff` |
| profissão (ocupação) | `occupation` |
| papel ("função", na tela) | `role` (tabela `staff_role`) |
| permissão / ação | `permission` / `action` |
| questionário | `questionnaire` |
| respostas | `answers` |
| classificação de risco | `riskClassification` |
| nível de risco | `riskLevel` |
| prioridade legal | `legalPriority` |
| grupo (de prioridade) | `priorityGroup` |
| triagem / atendimento (etapas) | `triage` / `care` |
| agenda (sessões públicas) | `schedule` |
| sugestão (do agendador) | `suggestion` |
| ligação (lista de ligação) | `callList` |

## Valores guardados (enums)

| Português | Código |
| --- | --- |
| risco: emergência, muito urgente, urgente, atenção, rotina | `emergency`, `very_urgent`, `urgent`, `attention`, `routine` |
| estado da entrada: aguardando encaminhamento, aguardando, alocada, confirmada, na reserva, na fila, remanejada, arquivada, concluída, cancelada, encerrada sem atendimento | `awaiting_referral`, `waiting`, `allocated`, `confirmed`, `in_reserve`, `in_queue`, `reassigned`, `archived`, `completed`, `cancelled`, `closed_without_care` |
| estado do item: remoto, presente, chamado, atendido na fila, saiu da fila, remanejado | `remote`, `present`, `called`, `done_in_queue`, `left_queue`, `reassigned` |
| estado da sessão: planejada, aberta, cancelada, encerrada | `planned`, `open`, `cancelled`, `closed` |
| visibilidade: pública, privada | `public`, `private` |
| modo do serviço: livre, requisição, regulado | `direct`, `referral`, `regulated` |
| origem: privada, pública, regulada | `private`, `public`, `regulated` |
| status do município: criando, ativo, suspenso | `creating`, `active`, `suspended` |
| motivo de saída: pulos, falta, não conferiu, cancelou, removido | `skips`, `no_show`, `not_verified`, `cancelled`, `removed` |
| pendência: conta, pessoa atendida, pré-cadastro, prioridade | `account`, `attended_person`, `pre_registration`, `priority` |
| ordem do município: risco, prioridade | `risk`, `priority` |
| alarmes: falta de ar, dor no peito, desmaio, fraqueza de um lado, sangramento, convulsão, autolesão | `shortness_of_breath`, `chest_pain`, `fainting`, `one_sided_weakness`, `bleeding`, `seizure`, `self_harm` |
| motivo: novo, acompanhamento, exame, receita | `new`, `follow_up`, `exam`, `prescription` |
| gravidade: leve, moderado, forte | `mild`, `moderate`, `severe` |
| condições: diabetes, pressão alta, coração, respiratória, câncer, imunidade baixa | `diabetes`, `high_blood_pressure`, `heart`, `respiratory`, `cancer`, `low_immunity` |
| grupos: gestante, lactante, criança de colo, PcD, TEA, mobilidade reduzida, doador de sangue, obesidade | `pregnant`, `breastfeeding`, `infant_in_arms`, `disability`, `autism`, `reduced_mobility`, `blood_donor`, `obesity` |
| papéis prontos: gestão municipal, regulação, gerente da unidade, recepção, agendamento, atendimento | `sms_management`, `sms_regulation`, `unit_manager`, `reception`, `scheduler`, `care` |
| permissões do papel: receber, agendar, chamar, sessões, configurar, indicadores, equipe | `receive_patients`, `schedule_waitlist`, `call_patients`, `manage_sessions`, `configure_unit`, `view_metrics`, `manage_team` |
| permissões fixas: gestão municipal, regulação; da profissão: classificar, respostas, encaminhar | `manage_municipality`, `regulate`; `classify_risk`, `nursing_answers`, `refer_outside` |
| profissões: médico, enfermeiro, técnico de enfermagem, cirurgião-dentista, auxiliar de saúde bucal, ACS, farmacêutico, psicólogo, fisioterapeuta, nutricionista, assistente social | `physician`, `nurse`, `nursing_technician`, `dentist`, `oral_health_assistant`, `community_health_agent`, `pharmacist`, `psychologist`, `physiotherapist`, `nutritionist`, `social_worker` |
| tipo de unidade: UBS, policlínica, UPA | `ubs`, `polyclinic`, `upa` |

Códigos de erro e ações de permissão seguem as mesmas palavras em `snake_case` (ex.: `transicao_proibida` → `forbidden_transition`, `sem_vaga` → `no_slot`, `conferir_e_marcar_presenca` → `verify_and_mark_attendance`).
