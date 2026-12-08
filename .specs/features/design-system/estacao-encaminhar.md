# Estação: finalizar encaminhando

> Desenho combinado na conversa de 2026-12-04 (salas genéricas, AD-085). Protótipo em `.superpowers/brainstorm/filas/estacao-encaminhar.html` (fora do git), publicado como "Estação: finalizar encaminhando". Base: [estacao.md](estacao.md) (as fases, a classificação e os botões) e [estacao-sala.md](estacao-sala.md).

## Por quê

Na fila que encaminha (a Triagem manda para a Consulta clínica, o Curativo ou a Vacina), quem atende escolhe o destino ao finalizar. Cada destino tem um estado que muda a decisão: aberto, lotado (vai para a reserva), ainda vai abrir (a pessoa fica marcada) ou encerrado. Numa policlínica, a Triagem pode mandar para 20 filas.

## O desenho

### Para onde a pessoa vai? (C: select com busca)

Escolhido no teste A/B de 2026-12-07 (A: cartões sempre à vista; B: opções em linha; **C: select com busca**). Na fase 2 ("na sua sala"), entre a classificação de risco (na fila que classifica) e os botões, o título **Para onde Ana vai?** e um campo só:

- **O campo** mostra a escolhida: o ícone num quadrado azul-claro (porta; casinha cinza em "não encaminhar"), o nome com a pílula "a mais comum" ao lado e, embaixo, "mesma sessão, mesma senha" (ou "o atendimento termina aqui"). Já vem com a mais comum.
- **Tocar abre a lista** com a busca no topo ("buscar destino", com a lupa): digitar filtra sem acento, sem maiúscula e sem espaço a mais; setas andam, Enter escolhe, Esc fecha. A escolhida tem o fundo azul-claro e o check.
- **A ordem:** a mais comum, depois a ordem da fila e, separado por uma linha, **não encaminhar** no fim. A mesma altura com 3 ou 30 destinos; não há "mais opções".
- **Sem resultado:** "Nenhum destino com esse nome. Confira o nome."
- **Embaixo do campo, só da escolhida, o que acontece:** "Ana vai para a fila Consulta médica na mesma sessão, com a mesma senha." ou "Ana não vai para outra fila: o atendimento termina aqui."

Embaixo, os botões: **Finalizar e chamar o próximo** (`principal`) e **Só finalizar** (`secundário`); na fila que classifica, desligados com "escolha a cor para finalizar" até a cor.

Descartados: A (cartões com o selo do estado, 4 à vista e "mais opções": ocupava muita altura e repetia a mesma frase); B (opções em linha); e, antes, o destino escrito no botão. Os estados do destino (lotado, abre às 13:00, encerrado) ainda não chegam ao painel: quando chegarem, viram a pílula ao lado do nome e a linha de baixo do item.

### Depois de finalizar

Uma faixa diz o que aconteceu: "T-012 Ana encaminhada à Consulta clínica, com a mesma senha e a cor amarelo."; lotado: "T-012 Ana entrou na reserva do Curativo; entra quando alguém desistir."; ainda vai abrir: "T-012 Ana fica marcada para a Vacina; entra às 13:00, com a cor verde, e recebe o “venha agora” quando a vez se aproximar."; não encaminhar: "T-012 Ana: atendimento terminado na Triagem." Com **Finalizar e chamar o próximo**, a estação já mostra o próximo chamado.
