---
name: fechar-task
description: Checagem de fim de task, antes do commit: o portão (testes, lint, specs) e a revisão própria pela lista; depois, um commit só da task. Use ao terminar cada task de um plano ou fatia.
---

# Fechar uma task

Não há code review por task (nem `/code-review` nem leitura do diff por outro agente). A task fecha com o **portão** verde e a **revisão própria** abaixo; quem confere de fora é o verificador do fim da feature (`verificar-spec`). O usuário pode rodar `/code-review` quando quiser.

## 1. Antes de começar a task

Diga em três linhas: o que você supõe, **só** os arquivos que a task precisa (os do "Onde" do plano) e o "pronto quando" dela. A task depende de outra ainda aberta: faça a outra antes. Os testes da task são escritos nela, antes do código (TDD), nunca "numa task depois".

## 2. Portão

O nível vem da task no plano:

- **rápido**: os testes unitários da área (`test:domain`, `test:painel`, `test:mobile`, schemas);
- **completo**: mais os de integração da API (`npm test`, pede o Docker);
- **build**: todos os testes, `npm run lint` e, se mexeu em `.specs/`, `npm run specs:check`. É o nível da última task de cada fatia e de task sem teste (configuração, migração).

Qualquer vermelho: pare e corrija; nunca commite com o portão vermelho. Leia o resultado antes do commit (um commit não espera o teste por você). Confira que o número de testes não caiu.

## 3. Revisão própria (com o portão verde)

Testes:

- [ ] **Todo teste novo afirma algo** do que a regra pede: sem tautologia, sem "não deu erro" só, sem contar chamada de função onde o estado importa.
- [ ] **Os casos de borda da regra estão testados**, não só o caminho feliz. Em especial:
  - **os dois lados de cada limite** numérico (29 e 30 min, a última vaga e a seguinte);
  - **a contagem em todo caminho que entra e sai** de um estado (chamar, faltar, desistir, encaminhar, fechar a sala);
  - **a corrida com as duas escritas reais** (duas pessoas chamando ao mesmo tempo), não um valor velho inventado no teste.
- [ ] **Todo teste vem da spec** (RN, decisão, design aprovado), não do código; o teste que prova uma regra leva o ID no título.
- [ ] **Nenhum teste enfraquecido, apagado ou pulado** (`skip`, `todo`, asserção afrouxada). Se um teste parece errado, pare e pergunte antes de mudá-lo.

Código:

- [ ] **Regra visível roda onde os testes alcançam.** Filtrar, ordenar, contar e decidir estado são regras: ficam em `packages/domain` ou na API (ou em `lib/` no painel, `src/lib` no app), nunca só dentro de um componente.
- [ ] **Sem desvio da spec nem decisão nova.** Se a task pede algo que o plano e a spec não decidiram, não pergunte: resolva pelo padrão de mercado ou pelo espírito das decisões, anote no plano em "Decidido na execução" (o quê e por quê, uma linha) e conte no relatório do fim, na lista "Decidi sem perguntar". Pare só se for impossível seguir (contradiz uma decisão aprovada ou muda o escopo).
- [ ] **Só os arquivos da task.** Nada de "já que estou aqui": bug achado vai para o usuário ou vira task; melhoria vai para o plano como ideia adiada; código morto que não é seu é citado, não apagado.
- [ ] **Simples:** um sênior acharia complicado demais? Sem abstração de uso único nem opção que ninguém pediu. Se sim, simplifique e rode o portão de novo.
- [ ] **Segue os padrões** do código vizinho e as regras do `CLAUDE.md` (design system, nomes, textos).
- [ ] **Sem código que a sua mudança deixou órfão** e sem arquivo temporário.

## 4. Um commit por task

- Marque a task como feita no plano **antes** do commit, no mesmo commit.
- O commit tem o código e os testes **desta** task e nada mais: nunca duas tasks juntas.
- Mensagem pelas regras do `CLAUDE.md`, dizendo o que foi feito, não o que estava planejado. O hook `commit-msg` (commitlint) recusa título fora do padrão, acima de 100 caracteres ou sem corpo; não use `--no-verify`.
- Correção que o verificador do fim da feature pedir é um commit à parte.
- Push só com o ok do usuário.
