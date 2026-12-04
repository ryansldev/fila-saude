# Painel: abrir uma sessão

> Desenho aprovado na conversa de 2026-12-04 (salas genéricas, AD-085). Protótipo em `.superpowers/brainstorm/filas/sessao.html` (fora do git), publicado como "Abrir uma sessão". Base: [painel-fila.md](painel-fila.md) (o mesmo jeito, uma pergunta por tela) e as decisões da [AD-085](../../decisions.md).

## Por quê

A sessão passa a abrir o **caminho inteiro** de uma fila de entrada (a Triagem abre junto a Consulta clínica, que só existe nele), com as salas de cada fila e as vagas de cada canal. Quem abre a mesma sessão toda semana não deve responder tudo de novo; quem abre pela primeira vez precisa ser guiado.

## As duas formas (as duas ficam)

- **Passo a passo:** quando a fila **nunca teve sessão**. Uma pergunta por tela, como criar a fila.
- **Resumo pronto:** quando a fila **já teve sessão**. Depois de escolher a fila, cai no resumo preenchido com a última sessão dela (a pílula "como a de seg, 30/11"); o dia vem como o próximo. Toque no que quiser mudar.

## As perguntas, na ordem

1. **Qual fila abre?** Cartões das filas de entrada; cada um diz "abre junto: Consulta clínica" ou "só esta fila" e, quando já teve sessão, "última: seg, 30/11, 07:00–11:00 e 13:00–17:00".
2. **Quando?** O dia e o horário em faixas (até 3, "+ adicionar horário", "tirar"); o vão entre duas faixas é a pausa de todas as salas. Erro na hora: "o fim vem depois do início, e as faixas não se encostam."
3. **Quais salas chamam?** Um grupo por fila do caminho (as internas com a pílula "só neste caminho"), etiquetas das salas, as da última sessão primeiro. Uma sala chama de uma fila só por vez: a que já está em outra fila do caminho, ou ocupada noutra sessão no mesmo horário, aparece apagada ("· na Consulta clínica", "· ocupada"). Se o caminho manda para filas com sessão própria, o balão avisa: "Curativo e Vacina têm sessão própria: quem vai para lá é transferido para ela."
4. **Quantas pessoas esta sessão atende?** Uma linha por canal da fila (ícone, nome, quem é) com − e + e o número digitável; embaixo, "total N pessoas" e a nota: a sobra de um canal fica livre para os outros no prazo que a fila definiu.
5. **Como se consegue vaga pelo app?** (só se a fila entra pelo app; vale só para esta sessão) **Inscrição direta** (escolhe o dia e já entra; lotou, vai para a reserva) ou **lista de espera** (o agendador encaixa). Com inscrição direta, a etiqueta "dispensar o pré-cadastro (ex.: plantão)".
6. **Tudo certo?** O resumo em grupos (o que abre; quando; quem atende, uma linha de salas por fila; quantas pessoas atende, com o total e as pílulas por canal, e a vaga pelo app). Tocar numa linha abre aquela pergunta com **cancelar** e **pronto**. **Criar sessão** (`sucesso`).

Ao criar: "sessão criada!", a fila, o dia, o horário e as vagas, com **abrir outra**.
