---
name: verificar-spec
description: Confere uma feature pronta contra o que foi pedido (plano, regras RN, decisões, protótipo da tela), com verificadores que não escreveram o código. Use depois do commit da última task da feature (uma vez, não a cada fatia), ou quando o usuário pedir "verifica contra a spec".
---

# Verificar contra a spec

É a única revisão de fora: as tasks fecham com o portão e a revisão própria (`fechar-task`). Este passo pergunta **o que foi pedido foi entregue, e os testes provam isso?** Quem escreveu o código não verifica; quem verifica não corrige.

## 1. Montar a lista do que foi pedido

Do plano (a feature inteira), anote cada item que a pessoa notaria e cada regra citada:

- o "pronto quando" de cada task;
- as regras `RN-…` que a feature cria ou muda (na spec da capacidade);
- as decisões `AD-…` e as provisórias (`SL…`, `DA…`) que ela diz seguir;
- o protótipo aprovado de cada tela (`.specs/features/design-system/…` e o artifact);
- os passos do `roteiro-v01.md` que ela toca.

## 2. Juntar as provas

- `npm run specs:proofs -- <regras ou o arquivo do plano>`: qual teste prova cada regra.
- Rode o portão build. Prova vermelha volta para a implementação antes de verificar.
- Anote o intervalo de commits da feature (`<primeiro>^..HEAD`).
- Fatia com tela: suba o painel (`npm run dev`) e anote, para cada estado do protótipo, como chegar nele (que conta, que clique).

## 3. Verificadores novos (em paralelo)

Nenhum recebe o seu raciocínio nem o histórico da implementação.

**Regras** (sempre). Um subagente novo (`general-purpose`) recebe a lista do passo 1, os caminhos da spec, do plano e do design, a saída do `specs:proofs` e o intervalo de commits. Peça:

> Para cada item, abra o teste que o prova e diga se ele **falharia se o item fosse falso**: afirma o valor que a regra fixa, nos casos que ela nomeia? Olhe com mais cuidado onde errar custa mais: valor devolvido, condição, limite deslocado de um, ordem, filtro. Confira em especial: ao sair de um estado, toda referência a ele é limpa; a precedência segue a ordem real, não o número da senha; a contagem fecha em todo caminho de entrada e saída. Para duas regras, tente valores que nem a spec nem os testes nomeiam (o outro lado do limite, lista vazia, lista grande) em testes descartáveis, e apague-os. Aponte regras que o diff toca e que nenhum item nomeia. Não corrija nada. Devolva `Item | Teste | Cumpre (sim, ou "não: motivo")` e `Achado | Evidência | Correção sugerida`; sem achados, "nenhum", com uma linha sobre o que foi sondado.

**Telas** (quando a feature muda tela com protótipo aprovado). Outro subagente novo recebe só o protótipo de cada tela, o "como chegar" de cada estado e o endereço do painel; não recebe o diff nem os testes. Ele usa o navegador (skill `claude-in-chrome`) para abrir o painel **na largura do protótipo**, chegar em cada estado e tirar a própria foto (a do autor não vale). Peça:

> Para cada foto, primeiro liste tudo o que o protótipo desenha (região, botão, rótulo, frase, pílula, marca de estado, arranjo), uma linha cada; depois marque cada linha **igual** ou **difere**, dizendo o que a tela mostra no lugar. Difere é: botão faltando ou a mais, arranjo, texto (o texto do protótipo vale letra por letra; os dados de exemplo não), desenho (borda, selo, barra) ou render (sobreposto, cortado, ilegível, componente que o resto do painel não usa). Espaçamento, tom e peso de fonte exatos são nota, não diferença. Uma diferença faz a tela **diverge**; senão **confere**. As diferenças já aprovadas pelo usuário (na decisão da tela) não contam. Não corrija nada.

Sem navegador disponível, a verificação de telas fica para o usuário no roteiro, e o relatório diz isso.

## 4. Uma rodada de correção

- Corrija **todos** os achados numa passada só, pelo TDD (teste falhando primeiro), cada um num commit à parte; o teste novo leva o ID da regra no título.
- Achado que pede uma regra nova vira RN nova na spec; decida pelo padrão ou pelo espírito das decisões e ponha na lista "Decidi sem perguntar" do relatório. Uma regra aprovada não se muda calada: isso vai ao usuário.
- Rode de novo as provas (`specs:proofs` e o portão). Telas: um verificador novo refaz só as fotos que divergiram e só as linhas que diferiam. **Não há terceira rodada:** o que ainda falha vai para o usuário.

## 5. Registrar

No plano, no fim, uma linha **Verificada (data):** quantos itens cumprem, quantas telas conferem, os achados e o commit que fechou cada um, e o que ficou para o usuário. O plano vai para o arquivo junto com o resto; nenhum arquivo novo de verificação. Achados que se repetem em features diferentes viram item da `fechar-task` ou da `fechar-desenho`.
