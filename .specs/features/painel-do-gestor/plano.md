# Plano: resumo do dia para o gestor

Branch `feat/manager-summary`. Origem: o memorando de 2026-12-14 (discovery com a secretaria de Areial-PB; o código segue pelo critério de quem decide) e as revisões de CEO, eng e design do mesmo dia. Regra: RNF-MET-02; decisão: [AD-095](../../decisions.md).

## O que você decidiu

- De onde vêm os números: "A) Cálculo do dia" (reaberta; antes era o registro de eventos, que gravaria a hora do commit).
- CSV: "A) Adiar". Segue como a T8.8.
- Exemplo: "A) Simular o dia", um dia já atendido **ontem**, com a sessão encerrada.
- Quem vê: "A) SMS e diretor": a gestão da SMS vê todas as unidades e o gerente vê só a dele.
- Dia padrão: "A) Último dia com dados", quando não há sessão hoje.
- Chegadas: "A) Anotar as chegadas", cada chegada a uma fila fica no item do dia.
- Remanejados: "A) Mostrar", e a soma fecha com quem entrou.
- Atendidos: "A) Por pessoa", quem terminou o caminho, igual ao "Atendimentos do dia".
- Número grande: "A) Por pessoa", a espera média de cada pessoa somando as filas dela.
- Dia aberto: "A) Mostrar quem espera", com "8 esperando agora, a mais antiga há 40 min".
- Menu: "A) Grupo Gestão, abre nele".
- Desenho: a direção A, "Manchete" ([protótipo](https://claude.ai/artifact/NYVZG38oPnPMVzaKGgibdE#a)).

## Tarefas (um commit cada)

- [x] E1: anotar as chegadas por fila no item do dia (domínio).
- [x] E2: `unitDayMetrics`, com a tabela de casos (domínio).
- [ ] E3: a ação `view_unit_metrics`, a AD-095, as specs e a rota `GET /v1/panel/units/:unitId/metrics?date=`.
- [ ] E4: o dia simulado de ontem no `dev:seed`.
- [ ] DS2 e DS3: o grupo "Gestão" no menu e a tela "Resumo do dia".

## Decidido na execução

- Quem não conferiu a identidade e o lançamento removido saem num grupo próprio, "outras saídas", para a soma fechar.
- Falta conta a do encerramento e a de dois pulos. Antes, o plano contava os pulos só no dia aberto.
- Quem foi chamado em casa em alguma fila fica fora da média por pessoa. As filas em que a espera foi medida ainda entram nas barras por serviço.
- Quem é remanejado para outra sessão do mesmo dia conta nas duas: como remanejado na primeira e como entrada na segunda.

## Fica de fora

- O registro de eventos e o CSV (T8.8), a comparação entre dias e a visão da rede inteira.
