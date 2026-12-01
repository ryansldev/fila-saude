# App: os avisos (o sininho)

> Desenho combinado na conversa de 2026-11-26 (revisão de UI do app). Protótipo em `.superpowers/brainstorm/avisos/publicar.html` (fora do git): **A e B juntos**. Base: [design.md](design.md) e [app-hoje.md](app-hoje.md) (o sininho do topo).

## Por quê

- Os avisos de exemplo diziam "fila saúde · agora" (o "Info · Info"), e o sino amarelo grande disputava atenção com eles.
- Ligados ou desligados, a tela mostrava os mesmos exemplos falsos; com os avisos ligados, virava um beco sem saída com "voltar".
- Com os avisos desligados nos ajustes, a tela só dizia "ligue nos ajustes", sem o caminho.
- O sininho aparece em todas as telas com conta, mas não mostrava os avisos que já chegaram.

A "agenda" não é mais uma tela (o link antigo abre a aba "unidades") e fica fora daqui.

## O desenho

### O sininho abre a caixa de avisos (B)

- Título "avisos" e, ao lado, o estado: pílula verde **ligados**; desligados, uma faixa amarela curta ("avisos desligados", com **ligar**) que abre os estados de A.
- A lista dos avisos que já chegaram à conta, do mais novo para o mais antigo, separada por dia ("hoje", "ontem", a data). Cada aviso é um cartão com relevo: o ícone na cor do tipo (venha agora em azul, sua vez em verde, confirmar em cinza), o título, a hora ("13h41") e o texto do push.
- Tocar num aviso abre o atendimento dele (a tela da fila); o "confirme" abre a confirmação.
- Sem avisos ainda: o Dr. Lino e "quando a fila andar, os avisos aparecem aqui."
- Fundo cinza-claro da aba "hoje", com o topo e o rodapé no mesmo cinza.

### Os estados dos avisos (A)

- **Pedir** (logo depois de entrar, uma vez só, antes do pedido do celular): o Dr. Lino com o balão "deixa que eu te aviso a hora de sair!". Embaixo, os dois exemplos (venha agora, é a sua vez, com "agora" no lugar da hora; desde a AD-080 o "venha agora" é o único aviso de saída), o título "ligue os avisos" e "chegam com o app fechado e não mostram nada sobre a sua saúde.". No rodapé, "na próxima tela, toque em “permitir”.", **ligar os avisos** (`principal`) e **agora não** (`texto`).
- **Ligados:** "seus avisos estão ligados" e a lista do que avisamos (a hora de vir, com o "venha agora", quando for a sua vez, a data para confirmar), sem exemplos falsos. A pílula "ligados neste celular". Dentro da caixa, isso é o detalhe da pílula **ligados**.
- **Desligados nos ajustes:** "seus avisos estão desligados", "sem eles, você pode perder a hora de sair de casa." e o cartão amarelo "como ligar" em três passos (toque em **abrir os ajustes**, entre em **notificações**, ligue **permitir notificações**). Botões **abrir os ajustes** (`principal`) e **agora não** (`texto`).

## Funcionalidade nova

A caixa de avisos precisa de uma rota da API que liste os avisos da conta (eles já ficam na tabela `notice`, com o título, o texto, o tipo e a hora), paginada pelos mais recentes, com o atendimento de cada um para o toque. O texto mostrado é o mesmo do push (RN-NOT-01: só ação e local, nunca sintoma).

## Restrições

- TDD na lógica (o agrupamento por dia, o ícone e a cor por tipo, o estado no topo) em `src/lib`.
- Botões do kit; nenhum `<Pressable` fora de `src/components/ui.tsx`. O Dr. Lino só sobre branco ou o cinza-claro.
