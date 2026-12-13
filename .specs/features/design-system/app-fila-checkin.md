# App: a tela da fila e o "cheguei na unidade"

> Desenho combinado na conversa de 2026-11-26 (revisão de UI do app); construído em 2026-12-13 ([plano arquivado](../../arquivo/planos/design-system/plan-app-fila-checkin.md)). Protótipo em `.superpowers/brainstorm/fila-checkin/publicar.html` (fora do git) e no [artifact](https://claude.ai/artifact/DZCRuxcb8XaDhfBPojUs4V): na fila, o caminho **A + C**; no check-in, a proposta única com a revisão 3. Base: [design.md](design.md) e [app-hoje.md](app-hoje.md) (o bilhete).

## Por quê

**Fila (`fila/[entryId]`).** No topo, três pílulas e um selo antes do que importa. A senha fica num bloco colorido diferente do bilhete da aba "hoje", então tocar no bilhete leva a uma tela com outra cara. O "o que fazer agora" é um parágrafo grande e solto. O "seu caminho hoje" repete o estado ("na fila · agora"). E há até três ações de texto vermelhas no rodapé.

**Check-in.** O resultado é só uma faixa colorida, sem a senha nem a posição. O "não achamos sua senha" não diz qual é a unidade certa.

## Objetivo

Na fila: a mesma cara do bilhete da aba "hoje", com o dia inteiro à vista. No check-in: depois de ler o QR, saber na hora a senha, a posição e o que fazer.

## A tela da fila (A + C)

- **Topo:** o serviço como título e uma linha só com a unidade e, se for de outra pessoa da conta, "para Ana Souza". Sem pílulas nem selo.
- **O caminho do dia é a estrutura (C):**
  - as etapas feitas viram uma linha com ✓ ("inscrição feita");
  - a etapa de agora é **o bilhete da aba "hoje" (A)**, ligado ao caminho por um trilho azul à esquerda. Ele traz a faixa com o que fazer ("você está na fila", "na fila da triagem", "você está na unidade" no verde da chamada), a senha enorme e, embaixo, dois quadros: a posição ("5º") e o tempo ("~40 min");
  - as próximas etapas ficam com o círculo tracejado e uma frase curta ("atendimento: quando chamarem a senha na TV"; com triagem, "consulta: depois da triagem, cerca de 1 h").
- **O Dr. Lino** diz o próximo passo num balão ("pode esperar em casa. avisamos a hora de sair."), sobre fundo branco.
- **O "⋯" do bilhete** abre a gaveta com as ações raras, só as que valem na situação: vou sair um pouco, meus sintomas pioraram, não vou poder ir. Saem os botões de texto vermelhos do rodapé.
- **Rodapé:** o botão da situação, como no bilhete: em casa, **cheguei: ler o QR** (`principal`); na recepção, **ler o QR de novo** (`secundario`); com a data marcada, **vou, confirmar**; na unidade, nenhum.
- **Avisos desligados:** uma linha amarela curta com "ligar", não um bloco.

## "Cheguei na unidade" (check-in)

- **Lendo o QR:** a tela toda azul-escura, inclusive a barra do topo. O título é "aponte para o QR da TV" e o subtítulo branco, "fica na TV da sala de espera ou na recepção.". A moldura usa cantos de mira no lugar do quadrado branco. **não consigo ler o QR** (`branco`, porque o `texto` some no fundo escuro) abre a ajuda (falar com a recepção).
- **Resultados:** fundo cinza-claro da aba "hoje" em toda a tela (topo e rodapé também, sem linhas divisórias); os cartões brancos com borda e relevo para não se misturarem com o fundo; o Dr. Lino em cima, sobre o cinza-claro; títulos curtos e linhas equilibradas (nenhuma palavra sozinha na última linha).
  - **Chegou:** "você chegou, Bruno!" leva o nome de **quem está com o celular**. Logo abaixo: "o atendimento é para **Ana Souza**." (quando é de outra pessoa da conta) e "agora é com a TV.". Depois vêm o bilhete verde "você está na unidade" com a senha e a pílula "3º na fila, cerca de 20 min", e o aviso "quando a senha aparecer na TV, é a sua vez. avisamos aqui também.". Botão **ver minha fila**.
  - **Passe na recepção:** "é só na primeira vez. / nas próximas, basta ler o QR." e o cartão "leve para mostrar": um documento com foto de quem vai ser atendido (o nome dele) e a senha. Botão **ver minha fila**.
  - **Senha não achada:** o título é "sua senha não é desta unidade", com "este QR é da UBS Vila Nova. / o seu atendimento é na UBS Centro.". Uma linha leva o atendimento de hoje até o mapa da unidade certa. Botão **ler de novo** e a frase "na dúvida, fale com a recepção.". Sem senha em lugar nenhum hoje: "nenhuma senha aqui agora".

## Restrições

- TDD na lógica nova (o que vai na faixa, as etapas do caminho, os textos do check-in) em `src/lib`.
- Botões do kit; nenhum `<Pressable` fora de `src/components/ui.tsx`. O Dr. Lino só sobre branco ou o cinza-claro.
- Nomes com a primeira letra maiúscula (`properName`/`firstName`); os textos não supõem o gênero de ninguém ("para Ana Souza", "foto de Ana Souza").
