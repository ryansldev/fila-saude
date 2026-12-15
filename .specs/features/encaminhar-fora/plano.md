# Plano: encaminhar para fora da unidade

Origem: AD-088 (2026-12-07). Protótipos aprovados: "Encaminhar para fora da unidade" (estação, variante A, lista da opção 1) e "App: encaminhado para fora da unidade" (variante B). Branch `feat/refer-outside`, saída da `feat/indicators` (a contagem entra nos Indicadores, que ainda estão na PR #63).

## O que você decidiu

- AD-088: "vamos deixar isso pro médico, dar a opção dele encaminhar pra outro local." Só o médico encaminha para fora, ao finalizar; o campo "Para onde Ana vai?" ganha o grupo "fora da unidade"; tipos fixos (UPA, hospital, maternidade, CAPS, outro serviço, remoção pelo SAMU 192) e "Para onde, exatamente?" livre (obrigatório em "Outro serviço"); no app, a senha riscada, o selo, a frase e "leve com você".
- O que fica registrado (2026-12-15): "Opção 2", contar por tipo nos Indicadores, em "No período"; a tela "Atendimentos do dia" não muda (é a fila de trabalho da recepção, não um relatório).
- SAMU (2026-12-15): "Sai na hora": sem estado novo, ninguém marca a chegada da ambulância.
- Outras filas da pessoa (2026-12-15): "Só esta fila": as outras entradas dela na unidade continuam.

## O desenho

1. **Domínio** (`packages/domain`, TDD): os tipos `upa`, `hospital`, `maternity`, `caps`, `other`, `samu`. Finalizar ou chamar o próximo com `outside: { kind, place }` encerra o chamado como atendido, sem próxima fila, guarda `referredOutside` no item do dia e gera o evento `referred_outside`. Recusa: `outside` com destino da unidade ou com "encaminhar à emergência"; "outro serviço" sem o nome. Regra RN-CHAM-04.
2. **Permissão:** a ação `refer_outside`, só do médico (`physician`), na matriz (`npm run specs:gen`).
3. **API** (TDD): o corpo do comando da estação aceita `outside`; quem não é médico recebe 403 "Só o médico encaminha para fora da unidade."; a tela da estação diz se quem opera encaminha para fora; a fila do app traz `referredOutside`; a auditoria marca que encaminhou para fora, sem o tipo (o CAPS diria saúde mental).
4. **Painel, estação:** para o médico, o grupo "fora da unidade" entre as filas da unidade e "Não encaminhar", com selo laranja; o campo aparece mesmo na fila sem destino interno; escolhido um tipo, "Para onde, exatamente? (opcional)" ("Para onde?" em outro serviço; nada no SAMU), a faixa "Ana sai da fila desta unidade." e o botão "Encaminhar e chamar o próximo".
5. **App:** o cartão com a senha riscada e o selo "encaminhado" (amarelo) ou "remoção pelo samu" (vermelho), a frase, "você saiu da fila da UBS Centro." e, fora do SAMU, "leve com você".
6. **Indicadores:** "Encaminhados para fora" em "No período", com a contagem por tipo; quem foi encaminhado continua entre os atendidos. O `dev:seed` passa a ter alguns encaminhamentos.

## Decidido na execução

- **Perfil "Médico" na matriz:** o médico ganha uma coluna própria (continua com tudo de "Atendimento"); a ação nova é `refer_outside`. Mais limpo que conferir a ocupação direto na API.
- **Quem vai para fora continua entre os atendidos:** o médico atendeu. "No período" ganha a linha "N dos atendidos encaminhados para fora da unidade", com uma pílula por tipo; a barra de desfechos não muda.
- **O nome do local:** até 80 caracteres, sem espaços nas pontas; no SAMU não há campo (a regulação decide para onde).
- **Na fila sem destino interno** (a consulta), o médico ainda vê o campo, começando em "Não encaminhar".
- **"Só finalizar" também encaminha** quando há um destino de fora escolhido, como no protótipo (os dois botões ficam).
- **No app, "encaminhado" no masculino**, como os outros textos do app ("você foi chamado"); o protótipo dizia "encaminhada" por ser a Ana.
- **A faixa depois de finalizar no painel:** "A-003 Ana: encaminhamento para Hospital (pronto-socorro), Trauma."
- **Dados de exemplo:** uns 4% dos atendidos vão para fora, um tipo de cada vez, sem mudar o resto do sorteio.
- **Sem push** ao encaminhar: a pessoa está na sala com o médico; o app mostra ao abrir.
