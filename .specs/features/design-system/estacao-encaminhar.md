# Estação: finalizar encaminhando

> Desenho combinado na conversa de 2026-12-04 (salas genéricas, AD-085). Protótipo em `.superpowers/brainstorm/filas/estacao-encaminhar.html` (fora do git), publicado como "Estação: finalizar encaminhando". Base: [estacao.md](estacao.md) (as fases, a classificação e os botões) e [estacao-sala.md](estacao-sala.md).

## Por quê

Na fila que encaminha (a Triagem manda para a Consulta clínica, o Curativo ou a Vacina), quem atende escolhe o destino ao finalizar. Cada destino tem um estado que muda a decisão: aberto, lotado (vai para a reserva), ainda vai abrir (a pessoa fica marcada) ou encerrado. Numa policlínica, a Triagem pode mandar para 20 filas.

## O desenho

### Para onde a pessoa vai? (A: sempre à vista)

Na fase 2 ("na sua sala"), entre a classificação de risco (na fila que classifica) e os botões, o cartão **para onde a Ana vai?**, "já vem marcada a mais comum. troque se for outro destino.", com os destinos em cartões de escolha única (bolinha, nome, estado):

- **A mais comum**, já marcada, com a pílula "a mais comum".
- **Mesmo caminho:** "mesmo caminho: entra na fila da Consulta clínica".
- **Sessão própria, aberta:** "sessão própria, 4 vagas livres".
- **Lotado:** pílula "lotado: reserva", "lotado: vai para a reserva".
- **Ainda vai abrir:** pílula "abre às 13:00", "abre às 13:00: fica marcada até abrir".
- **Encerrado:** apagado, sem escolher, pílula "encerrado", "a sessão de hoje já encerrou".
- **não encaminhar:** "o atendimento termina aqui (ex.: só orientação)". Fica (você, 2026-12-04): a triagem que resolve na orientação é comum, e sem essa saída a pessoa ocuparia uma vaga do médico.

Embaixo, os botões de hoje: **Finalizar e chamar o próximo** (`principal`) e **só finalizar** (`texto`); na fila que classifica, desligados com "escolha a cor para finalizar" até a cor.

Descartado (B): o destino escrito no botão ("Encaminhar à Consulta clínica e chamar o próximo") com "outro destino" abrindo a lista: mais curto, mas escondia o lotado e o encerrado até abrir a lista.

### Muitos destinos

- **Só 4 cartões:** a mais comum, mais dois destinos e **não encaminhar** (sempre no 4º lugar). **mais opções (17)** (`secundario`, compacto) carrega o resto, 12 por vez.
- **Com mais de 4 opções, a busca** "buscar destino", com a lupa, acima dos cartões: sem acento e sem maiúscula; Esc apaga; até 12 resultados, com "mais opções"; sem resultado, "nenhum destino com “xyz”. confira o nome ou apague a busca."
- A mais comum e a marcada ficam sempre no começo: quem busca e marca Cardiologia vê, ao apagar a busca, Consulta clínica, Cardiologia, Curativo e não encaminhar.

### Depois de finalizar

Uma faixa diz o que aconteceu: "T-012 Ana encaminhada à Consulta clínica, com a mesma senha e a cor amarelo."; lotado: "T-012 Ana entrou na reserva do Curativo; entra quando alguém desistir."; ainda vai abrir: "T-012 Ana fica marcada para a Vacina; entra às 13:00, com a cor verde, e recebe o “venha agora” quando a vez se aproximar."; não encaminhar: "T-012 Ana: atendimento terminado na Triagem." Com **Finalizar e chamar o próximo**, a estação já mostra o próximo chamado.
