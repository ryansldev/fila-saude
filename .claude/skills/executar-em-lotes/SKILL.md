---
name: executar-em-lotes
description: Executa um plano grande em lotes de ~7 tasks, cada lote num subagente novo, um depois do outro. Use quando um plano aprovado tem mais de ~8 tasks e o usuário aceitar os lotes; nunca sem ele aceitar.
---

# Executar em lotes

Em plano longo, o contexto da sessão enche e a qualidade cai. Os lotes dão a cada parte um agente com contexto limpo; quem orquestra é você.

## 1. Oferecer, nunca abrir sozinho

Com o plano aprovado e mais de ~8 tasks, ofereça uma vez: "são N tasks; faço em L lotes de até 7, um agente por lote, ou sigo aqui?". Diga o custo: cada lote começa do zero e relê o que precisa. Sem o "sim", siga na sessão.

## 2. Montar os lotes

- ~7 tasks por lote, **fatias inteiras**: nunca divida uma fatia entre dois lotes. Fatia com mais de ~10 tasks: divida o plano num ponto de dependência real antes.
- Os lotes rodam **um depois do outro**, nunca em paralelo (mesmo banco de teste, mesma branch).

## 3. Cada lote

Abra um subagente novo (`general-purpose`) e passe:

- o caminho do plano e quais tasks (`T5 a T11`);
- que leia o `CLAUDE.md`, a skill `fechar-task` e as specs que as tasks citam;
- que faça cada task pelo `fechar-task` (TDD, portão, revisão própria, um commit por task), sem push;
- que **não abra outros agentes** e **pare na primeira task que não fechar**, sem pular para a próxima;
- que não pergunte nada: decide pelo padrão ou pelo espírito das decisões, anota no plano em "Decidido na execução" e devolve a lista; só para se for impossível seguir (contradiz uma decisão aprovada ou muda o escopo).

Peça de volta um resumo curto: tasks feitas, o hash de cada commit, o número de testes antes e depois, desvios da spec e o que ficou aberto.

## 4. Entre um lote e outro

- Confira com `git log` que os commits existem e com o portão build que tudo está verde.
- Lote que parou: decida corrigir (aqui ou num lote só com isso) ou levar ao usuário, **antes** do próximo lote.
- Pergunta devolvida: leve ao usuário e espere.

## 5. No fim

Depois do último lote, a `verificar-spec` da feature, como sempre (aqui, não num lote).
