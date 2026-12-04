# Estação: finalizar encaminhando

> Desenho combinado na conversa de 2026-12-04 (salas genéricas, AD-085). Protótipo em `.superpowers/brainstorm/filas/estacao-encaminhar.html` (fora do git), publicado como "Estação: finalizar encaminhando". Base: [estacao.md](estacao.md) (as fases, a classificação e os botões) e [estacao-sala.md](estacao-sala.md).

## Por quê

Na fila que encaminha (a Triagem manda para a Consulta clínica, o Curativo ou a Vacina), quem atende escolhe o destino ao finalizar. Cada destino tem um estado que muda a decisão: aberto, lotado (vai para a reserva), ainda vai abrir (a pessoa fica marcada) ou encerrado. Numa policlínica, a Triagem pode mandar para 20 filas.

## O desenho

### Para onde a pessoa vai? (A: sempre à vista)

Na fase 2 ("na sua sala"), entre a classificação de risco (na fila que classifica) e os botões, o cartão **para onde a Ana vai?**, "já vem marcada a mais comum. troque se for outro destino.", com os destinos em cartões de escolha única. Cada cartão (rodadas de 2026-12-04):

- **Linha do título:** a bolinha da escolha à esquerda, o nome e, na mais comum, a pílula "a mais comum" **ao lado do nome, sem quebrar linha** (o nome corta com reticências se faltar espaço).
- **Selo do estado, com ícone e cor**, embaixo do nome (rodada A; a B, ícone grande e cartão na cor do estado, ficou de fora):
  - **aberta:** check, verde;
  - **lotado: reserva:** pessoas, laranja;
  - **abre às 13:00:** relógio, azul;
  - **encerrado:** círculo cortado, cinza preenchido, com o cartão apagado e sem escolher;
  - **termina aqui** (não encaminhar): casinha, "a pessoa vai para casa", em contorno neutro (fundo branco, borda cinza, tinta escura), para não se confundir com o encerrado.
- **Embaixo, só a consequência**, sem repetir o selo: "mesmo caminho da Triagem", "sessão própria, 4 vagas livres", "entra na reserva do Curativo", "fica marcada e entra quando abrir", "a sessão de hoje já encerrou", "ex.: só orientação".
- **O marcado** fica branco, com a borda azul (embaixo, o azul mais escuro) e um anel azul-claro em volta; o fundo não muda, para a cor do estado continuar legível.
- **A ordem não muda ao marcar:** a mais comum e depois a ordem da fila. Só o destino marcado pela busca ou por "mais opções" ocupa o 3º lugar quando a lista volta a 4 cartões.

Embaixo, os botões de hoje: **Finalizar e chamar o próximo** (`principal`) e **só finalizar** (`texto`); na fila que classifica, desligados com "escolha a cor para finalizar" até a cor.

Descartado (B): o destino escrito no botão ("Encaminhar à Consulta clínica e chamar o próximo") com "outro destino" abrindo a lista: mais curto, mas escondia o lotado e o encerrado até abrir a lista.

### Muitos destinos

- **Só 4 cartões:** a mais comum, mais dois destinos e **não encaminhar** (sempre no 4º lugar). **mais opções (17)** (`secundario`, compacto) carrega o resto, 12 por vez.
- **Com mais de 4 opções, a busca** "buscar destino", com a lupa, acima dos cartões: sem acento e sem maiúscula; Esc apaga; até 12 resultados, com "mais opções"; sem resultado, "nenhum destino com “xyz”. confira o nome ou apague a busca."
- Quem busca e marca Cardiologia vê, ao apagar a busca, Consulta clínica, Curativo, Cardiologia (no 3º lugar) e não encaminhar.

### Depois de finalizar

Uma faixa diz o que aconteceu: "T-012 Ana encaminhada à Consulta clínica, com a mesma senha e a cor amarelo."; lotado: "T-012 Ana entrou na reserva do Curativo; entra quando alguém desistir."; ainda vai abrir: "T-012 Ana fica marcada para a Vacina; entra às 13:00, com a cor verde, e recebe o “venha agora” quando a vez se aproximar."; não encaminhar: "T-012 Ana: atendimento terminado na Triagem." Com **Finalizar e chamar o próximo**, a estação já mostra o próximo chamado.
