---
name: fechar-desenho
description: Checagem antes de pedir a aprovação de um desenho ou plano de feature: requisitos implícitos, cada frase do pedido com destino, estados e gestos de cada tela, e o formato das tasks. Use ao terminar o desenho de uma feature ou fatia, antes de apresentar o plano ao usuário.
---

# Fechar o desenho

O desenho segue o método de sempre (uma pergunta por vez, com cena concreta de cada caminho e protótipo publicado). Esta lista roda **antes de pedir a aprovação**. Fatos se procuram no código; decisões se perguntam ao usuário, nunca se supõem.

O tamanho manda no quanto: **mudança pequena** (até 3 arquivos, uma frase) pula esta skill, mas o que houver para decidir ainda é perguntado antes; **média** (menos de 10 tasks) faz os passos 1 a 3 só no que aparece, e o 6 e o 7 sempre; **grande** faz tudo, com resposta para cada item.

## 1. Requisitos implícitos

Para a feature (não para o sistema inteiro), cada ponto vira uma regra, uma pergunta ao usuário ou "não se aplica, porque …". Em feature grande, nenhum fica em branco.

1. **Entrada e limites:** o que é válido, tamanhos, valores máximos.
2. **Falha no meio:** o que acontece se a ação cai no meio (metade gravada, aviso não saiu).
3. **Repetição:** toque duplo, pedido repetido pela rede, aviso que não pode sair duas vezes.
4. **Permissão e abuso:** quem pode, quem não pode, limite de uso por pessoa.
5. **Concorrência e ordem:** duas pessoas agindo ao mesmo tempo (duas salas chamando a mesma pessoa), a ordem entre elas.
6. **Ciclo de vida:** quando o dado vence, expira, é apagado ou arquivado.
7. **Registro:** o que vai para a auditoria e o que a coordenação precisa ver depois.
8. **Dependência externa fora do ar:** push, captcha, integradora, internet da unidade.
9. **Transições de estado:** cada estado novo entra nos contratos (`packages/domain`); ao sair de um estado, **toda referência** que outros registros têm a ele naquele estado é limpa; quem passa na frente é decidido pela **ordem real**, nunca por um atalho (o número da senha).

## 2. Cada frase do pedido tem destino

Releia o que o usuário pediu (as mensagens dele e os comentários nos protótipos), frase por frase. Cada frase cai em: uma regra (RN ou item do plano), uma linha de **Fora deste plano**, ou uma pergunta. Nada vira suposição: o que ninguém decidiu entra na lista de decisões (passo 6). Nenhum requisito é inventado aqui.

## 3. Telas

Para cada tela que a feature cria ou muda:

- **Estados:** vazia, carregando, com erro, sem permissão, sem conexão. Cada um tem o que mostrar.
- **Tamanho e rolagem:** as larguras (painel no computador da unidade, TV, celular), o que rola e o que fica parado em lista longa.
- **Cada botão:** quem toca, o que acontece e o que a tela mostra depois. O que apaga ou não tem volta pede confirmação.
- **Passo a passo:** cada passo exige os anteriores; um passo não se conclui antes da hora e deixa o fluxo preso.
- **O protótipo aprovado é contrato:** textos copiados letra por letra (os dados de exemplo não); sair dele é decisão do usuário, perguntada com recomendação e registrada. Tela sem protótipo leva o resultado esperado, não o layout; o layout segue o design system.

## 4. Riscos no código

Ao ler o código que a feature toca, anote o que é frágil, inseguro, lento ou sem teste, com `arquivo:linha` e como a feature lida com isso. "Nenhum" vale.

## 5. Formato das tasks no plano

Cada fatia é uma lista de tasks em ordem. Cada task:

```
- [ ] **T3 · O nome do que entrega**
  - Onde: os arquivos (um pedaço só: uma função, uma rota, uma tela)
  - Depende de: T1, T2 (nunca de uma fatia depois)
  - Regras: RN-EST-01, SL24
  - Pronto quando: itens de sim ou não, com os valores da regra
  - Testes: unitário | integração | nenhum (só configuração)
  - Portão: rápido | completo | build
```

Confira antes de apresentar:

- **Uma entrega por task.** Arquivos de camadas diferentes (domínio, API, painel) na mesma task: divida.
- **Os testes vão na task que cria o código**, nunca "testes depois".
- **"Depende de" bate com a ordem**: ninguém depende de uma task mais à frente.
- **A última task de cada fatia** tem portão build.

Mais de ~8 tasks: ofereça a execução em lotes (skill `executar-em-lotes`) ao apresentar o plano.

## 6. Tudo o que decidir, numa lista só

Antes do plano, junte **toda** decisão em aberto que os passos 1 a 5 acharam: regra, texto, limite, comportamento de botão, escopo, ordem, branch. Nenhuma é tomada pela IA, nem as "pequenas" e nem as que parecem óbvias (como a fase de discussão da tlc-spec-driven).

- Junte a lista inteira primeiro (diga quantas são), mas pergunte **uma por vez**: cada pergunta com a cena concreta de cada caminho, o desenho de cada opção num protótipo publicado que mostra só ela, e a recomendação (a primeira opção). Respondida, troque o quadro pela próxima.
- Fato que o código responde não é pergunta: procure e escreva.
- Resposta que abre outra dúvida entra na fila, até não sobrar nenhuma.
- As respostas entram no plano em **O que você decidiu**, com as palavras do usuário e a data. "Você decide" só vale se ele disse, e fica escrito assim.

## 7. Apresentar e parar

Com tudo decidido, apresente o plano e pare. "Aprovado" só se escreve com as palavras do usuário e a data. Nada se executa antes. Por isso, cace aqui tudo o que é de produto: na execução não se pergunta mais. O que aparecer lá se resolve pelo padrão de mercado ou pelo espírito do que foi decidido e fica em "Decidido na execução"; só para se for impossível seguir (contradiz uma decisão aprovada ou muda o escopo). Comportamento com padrão conhecido nunca vira pergunta, nem aqui.
