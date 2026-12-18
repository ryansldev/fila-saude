# Plano: duas chamadas para todos

Origem: proposta sua de 2026-12-09, no lugar da PA5 ("vamos alterar pra que todo usuário tenha 2 chamadas. não resolve melhor o problema?"). Muda a AD-076 e a RN-ETA-06. Protótipo dos textos aprovado: [Textos das duas chamadas](https://claude.ai/artifact/T7VwoouCGRycqSEFQzk1yw), opção A. Branch `feat/two-calls`, saída da `main`.

## O que você decidiu (2026-12-09)

- **Q1 = B:** perdeu o 1º prazo, perde a vez e vai para o fim (como hoje). Quando a vez chega de novo, recebe a 2ª chamada, a "última chamada"; se não vier, sai da fila com falta na hora. Urgência confirmada não vai para o fim: a última chamada sai logo depois do 1º prazo.
- **Q2 = A:** a última chamada tem o mesmo prazo de chegada da unidade (padrão 30 min); a queda estende como hoje.
- **Q3 = A:** contas separadas: 2 prazos em casa e 2 "Não compareceu" na sala (a regra dos pulos não muda).
- **Q4 = A** ("segue com a A"): as 2 chances em casa valem por etapa (cada fila do caminho). Se crescerem demais com as salas, limitar depois com dados do piloto.
- **Q5 = B:** "Vou sair" não zera a conta da etapa; quem já perdeu um prazo nela recebe, quando a vez voltar, a última chamada, com o motivo no texto.
- **Q6 = A** ("segue com a A"): textos do protótipo. O 1º aviso fica como hoje, terminando em "senão vai para o fim da fila"; a 2ª se chama "última chamada" e diz "se não vier, você sai da fila de hoje". A saída da fila usa o texto do 2º "Não compareceu" ("você saiu da fila de hoje… fale com a recepção"), sem falar em "falta".

## O desenho

1. **Domínio** (`packages/domain`, TDD).
   - O registro do "venha agora" (`day.comeNow`) passa a guardar mais de um aviso por item e fila, e marca a última chamada (`last`). Vale o aviso mais recente; a conta das chances olha todos os da fila.
   - **1º prazo perdido**, mesma condição de hoje (a vez chegou, fora de queda, sem urgência): sai o push "você perdeu a vez" e a pessoa ganha já o próximo número. Ela vai para o fim ainda em casa, quem estava atrás anda, e ela volta a contar no fim da fila. Se chegar antes da última chamada, entra com esse número, sem ir para o fim de novo.
   - **Última chamada:** quando o tempo estimado cai abaixo do prazo de novo, sai o "venha agora" marcado como último. Ele também sai depois do "Vou sair" de quem já perdeu um prazo na etapa, com o motivo no texto.
   - **Urgência confirmada:** no 1º prazo perdido, a última chamada sai na hora, com outro prazo inteiro e sem ir para o fim.
   - **Prazo da última chamada vencido** (pelo relógio, estendido pelas quedas, sem esperar a vez): a pessoa sai da fila com falta "não veio na última chamada" (RN-FALTA-02, anulável pela recepção como a dos pulos). A entrada vai a "Encerrada sem atendimento".
   - Os pulos na sala não mudam. O encerramento continua dando falta a quem passou do prazo e não veio.
2. **API.**
   - A varredura dos avisos tira da fila quem passou do prazo da última chamada, grava a entrada e manda o push.
   - Textos dos pushes da opção A: 1º aviso, "você perdeu a vez", última chamada (normal, de urgência e depois do "Vou sair") e "você saiu da fila de hoje".
   - A fila do app (`/mine`) diz se a pessoa foi para o fim ou está na última chamada.
3. **App.** O bilhete de cada momento, como no protótipo:
   - faixa vermelha "você foi para o fim da fila", com "quando a vez chegar de novo, mandamos a última chamada";
   - faixa amarela "última chamada!";
   - faixa vermelha "você saiu da fila" ao vencer o último prazo.
4. **Specs.** Reescrever a RN-ETA-06 (e o exemplo da RN-ORD) e citar a RN-FALTA-02; nova AD (AD-100) que muda a AD-076; contratos gerados (`npm run specs:gen`).

## Decidido na execução

- **Fim da fila no encerramento:** quem foi para o fim e não veio até o encerramento, sem ter recebido a última chamada, leva falta, como já dizia a AD-081 (perdeu o prazo e não veio). A queda registrada depois, que estenderia o 1º prazo além do encerramento, livra.
- **A falta da última chamada** entra na lista de faltas do encerramento, a mesma do alerta de faltas (RN-FALTA-03) e da contingência registrada depois (RN-CONT-03): uma queda que estendia esse prazo apaga a falta, como a do 1º prazo.
- **Indicadores:** "venha agora enviados" passa a contar cada aviso, também a última chamada e o que sai depois de "Vou sair" (antes o novo substituía o antigo). Quem não veio na última chamada conta entre as faltas.
- **App:** a última chamada tem um texto só ("chegue até 11h30 e leia o QR da TV. se não vier, você sai da fila de hoje."); o motivo (a vez voltou, urgência, depois de "Vou sair") fica no push, porque a tela não o recebe. A etiqueta de quem foi para o fim é "fim da fila", e a da última chamada, "última chamada".
- **O instante entre o prazo e a varredura:** o app já mostra "fim da fila" ou "você saiu da fila" no prazo vencido, sem esperar o giro de 5 s.
- **O push de saída** não é aviso de quem espera em casa: sai mesmo com a pessoa já fora da fila.
- **Prazo da última chamada vencido antes da varredura:** o QR e a conferência da recepção são recusados, porque a pessoa já saiu (o app já diz isso). Sem uma terceira chance.
- **Contingência registrada depois do encerramento:** a falta da última chamada cai só se a queda estendia o prazo dela; já ter passado pela triagem não a livra.
