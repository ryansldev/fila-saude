# Painel: criar, editar e duplicar uma fila

> Desenho aprovado na conversa de 2026-12-04 (salas genéricas, AD-085). Protótipo em `.superpowers/brainstorm/filas/publicar.html` (fora do git), publicado como "Nova fila, passo a passo". Base: [design.md](design.md) e as decisões da [AD-085](../../decisions.md).

## Por quê

Com as salas genéricas (AD-085) não há mais etapa fixa de triagem e atendimento: o que a fila é (por onde se entra, se classifica risco, quem atende, para onde manda) vira configuração. São muitas escolhas para quem monta a unidade uma vez e quase nunca mexe; num formulário único, as dependências entre elas (classificação de risco só com enfermeiro, fila interna sem senha própria) ficariam escondidas.

## A lista

Uma tabela num cartão, como a Equipe e as Sessões, com "nova fila" no topo e as filas em dois grupos: **A pessoa entra por aqui** (com a letra da senha) e **Só por encaminhamento** (internas, sem letra própria). Cada linha mostra o caminho nos dois sentidos: "como chega" traz os caminhos de fora e o nome das filas que encaminham para ela; "depois", os destinos, com o mais comum primeiro. Fila que espera encaminhamento e não é destino de nenhuma outra ganha o aviso "Nenhuma fila encaminha". Editar e duplicar ficam no menu de três pontos.

## O desenho

No jeito Duolingo, como o cadastro do app: **uma pergunta por tela**, o Dr. Lino perguntando num balão (sobre o branco), barra de progresso com "n de m", **X** para sair sem salvar, **voltar** e **continuar** no rodapé (Enter continua). Um elogio curto ("boa!") ao continuar; som sintetizado, que o botão de alto-falante desliga (guardado no navegador); confete ao criar. Sem animação com "reduzir movimento".

Cada tipo de resposta tem o seu controle: **cartões com marcação** (várias opções com explicação e exemplo), **cartões de escolha única**, **etiquetas** (várias opções curtas) e **segmentos** (uma de poucas).

### As perguntas, na ordem

1. **Por onde quer começar?** (só em "nova fila") Modelos Triagem, Consulta clínica, Curativo e Vacina, cada um com a frase do que traz, ou **começar do zero**. O modelo vai direto ao resumo.
2. **Qual o nome desta fila?** Nome (sugestões em chips) e descrição opcional ("ajuda a pessoa a saber se é aqui que ela deve entrar").
3. **Como as pessoas chegam até aqui?** Cartões com marcação: pelo app, pelo balcão, pela regulação, encaminhada por outra fila (cada um com o exemplo). Com o app marcado, o segmento "pelo app, a pessoa precisa mostrar o papel da requisição?" (não / sim, manda a foto). Só "encaminhada" marcada: o balão explica que é uma **fila interna** (não aparece no app). Mais de um caminho: o balão avisa que as vagas se dividem ao abrir a sessão.
4. **Até quando cada caminho guarda as vagas dele?** (só com mais de um caminho) Um segmento por caminho: até a abertura, até 24 h antes, até 3 dias antes. Depois do prazo, a sobra vai para quem precisar.
5. **Qual a letra da senha?** (não aparece na fila interna) 1 a 3 letras, com a prévia "T-001". Única na unidade.
6. **Esta fila tem classificação de risco?** Com / sem. Com: o balão cita a Resolução Cofen 661/2021 (só o enfermeiro atende) e sugere a fila **Acolhimento** para o técnico.
7. **Quem atende nesta fila?** (pulada com classificação de risco, que fixa o enfermeiro) Etiquetas das ocupações.
8. **Para onde a pessoa vai depois?** "O atendimento termina aqui" ou "vai para outra fila"; nesse caso, etiquetas das filas de destino e, com mais de uma, o segmento "qual já vem marcada?" (a mais comum; quem atende troca na hora). O balão lembra: destino lotado vai para a reserva; destino que não abriu fica marcado até abrir.
9. **Quanto tempo leva cada pessoa, em média?** Número com − e +, e chips 5/10/15/20/30 min ("só o ponto de partida da previsão").
10. **Tudo certo?** O resumo.

### O resumo

Em grupos (o que é; quem chega; quem atende; depois daqui), uma linha por resposta com ícone, rótulo e valor (pílulas para listas, "+N" com a lista ao passar o mouse quando não cabem). Tocar numa linha abre aquela pergunta sozinha, com **cancelar** e **pronto**, e volta ao resumo. "Quem atende" com classificação de risco fica travada, com a pílula "fixo pela classificação de risco". Rodapé: **criar fila** (`sucesso`); com modelo, **trocar o modelo**. Sem a letra da senha, o botão diz "falta a letra da senha".

Ao criar: o Dr. Lino comemora, "fila criada!", "Na sessão você escolhe as salas e divide as vagas entre os caminhos.", com **voltar para as filas** e **abrir uma sessão**.

### Editar e duplicar

- **Editar** abre direto no resumo ("o que você quer mudar na Triagem?"); cada linha alterada ganha a pílula "alterado". Rodapé: **descartar** (`texto`, só com mudança) e **salvar N alterações** (desligado como "nada alterado"). Ao salvar: "As mudanças valem a partir da próxima sessão."
- **Duplicar** copia a fila e cai no resumo pedindo só a letra nova da senha.
