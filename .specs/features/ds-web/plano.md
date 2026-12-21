# Plano: o design system completo da web (painel, TV e site)

> Branch `feat/design-system-web`. Pedido seu (2026-12-19): "vamos fazer o DS completo do Fila Saúde pra poder aplicar. [...] Nao só um protótipo, mas o DS efetivamente feito e BEM feito. Todo o DS vai ser construido com base no shadcn e totalmente customizado. Vamos comecar desde os principios e componentes mais básicos até o mais complexos." Base de hoje: [design.md](../design-system/design.md) (AD-102).

## O que você decidiu

- **Alcance: "Web num pacote só".** Painel, TV e site usam um pacote shadcn compartilhado. O app segue os mesmos tokens e princípios, com o kit dele alinhado (sem trocar para shadcn de React Native). (AD-103)
- **Identidade: "Revisitar com protótipos".** Antes de qualquer componente, uma rodada de direções visuais publicadas (paleta, tipografia, cantos, relevo, densidade). A escolhida vira os tokens: "B" (AD-104). Nas direções (2026-12-19): "troca a Geist pela Inter", então números, dados e texto pequeno ficam em Inter, no lugar da Geist do AD-102 ([canvas](https://claude.ai/artifact/K65jfXStebTM7hy9ssCEHk)).
- **Vitrine: "Página no site".** Uma rota `/design-system` no `apps/web`, ao lado das `/docs`, montada com os componentes reais: variações, estados e o código para copiar. (AD-103)
- **Vitrine só em dev, com cara de docs** (2026-12-20): "deixe a página de design-system somente disponível em dev"; o layout segue a referência que você mandou (topo com busca e abas, menu lateral por grupo, trilha, "Nesta página" à direita), uma página por assunto. Sobre os componentes: "não está consistente visualmente".
- **Entrega: "DS + troca nas telas".** Uma PR (AD-099) com o DS completo e todas as telas do painel, da TV e do site já usando só ele. O layout de cada página não muda; o redesenho de cada tela vem depois, em features próprias. (AD-103)

## Tarefas (dos princípios aos componentes mais complexos)

0. **Direção visual (pergunta visual, com protótipo publicado).** Três direções sobre a mesma tela real (Indicadores e a estação), cada uma com paleta, tipografia, cantos, relevo e densidade. Você escolhe uma ou mistura. Pontos fixos que valem para qualquer uma: contraste AA, foco visível, as cinco cores do Manchester (AD-058), o Dr. Lino só em fundo branco ou cinza-claro.
1. **Princípios.** Uma página curta (no `design.md` e na vitrine): para quem é cada superfície (equipe, TV a 3 m, site), hierarquia, densidade, tom das mensagens, movimento (AD-102 e o `MOTION`), acessibilidade.
2. **Tokens completos em `packages/design`**, fonte única: cor (neutros em escala, marca, estados, risco), tipografia (escala com Nunito e Geist), espaço, raio, relevo e sombra, movimento, camadas e larguras. Saídas geradas: as variáveis CSS que o shadcn lê (`--background`, `--primary`…) e os valores do app. Teste junto: o contraste AA de cada par texto e fundo, e o CSS gerado em dia.
3. **O pacote `packages/ui`.** Componentes shadcn (base-nova, Base UI) trazidos para o pacote e customizados pelos tokens, com `cva` para variações. Painel e site passam a importar dele. O teste `design-system.test.ts` passa a valer para os dois apps: nenhum `<button>` fora do pacote, nenhum componente de UI fora dele.
4. **Primitivos:** Button (e só ícone), Link, Input, Textarea, Label, Field (erro por campo), Checkbox, Radio, Switch, Select, Combobox, Badge e pílula, Avatar, Separator, Skeleton, Spinner, Tooltip, Kbd.
5. **Compostos:** Card, Dialog, AlertDialog, Sheet, Popover, Menu, Tabs e Segmented, Toast, Table, Alert e faixa de aviso, estado vazio, Calendar e seletor de data, seletor de período, seletor de unidade, busca e filtros, paginação.
6. **Padrões de página:** a casca (menu lateral, cabeçalho, PageHeader), cartão de número (o dos Indicadores), base dos gráficos (cores e eixos), formulário (layout, erro, envio), item de lista. Peças do domínio sobre os primitivos: pílula de risco, cartão de sala, QR de entrada, Dr. Lino, a grade da TV.
7. **Vitrine `/design-system`** no site: princípios, tokens (cores com o contraste, tipografia, espaço) e cada componente com as variações, os estados (foco, desabilitado, erro, carregando) e o código.
8. **Troca nas telas:** painel, TV e site usam só o pacote. Somem `apps/painel/components/ui/` e `apps/web/components/ui/`, e o código órfão. O app alinha cores, tipografia, cantos e movimento pelos tokens novos, sem trocar o kit.
9. **Fechamento:** os testes de todas as superfícies, `/review`, `/qa` (painel, TV, site e vitrine), `/gstack-ship`, este plano para o arquivo e o `STATE.md`.

## Decidido na execução

- **Uma medida por tipo de peça** (página "Medidas" da vitrine): controle com 36 px (compacto 32, grande 44), texto de 14 px, canto de 8 px; superfície com 10 px; pílula com 6 px. Abas, segmentado, botão só de ícone e o botão dentro da busca entraram nessa régua.
- **Uma borda para todo controle**, inclusive o botão secundário: `neutral-500`, clareado para `#868f9b`, que ainda passa 3:1 no branco, no fundo da página e no rodapé (testado). Desabilitado igual em todos: fundo cinza-claro e esmaecido.
- **Em produção, a vitrine é 404 sem nada do conteúdo:** o layout, as páginas e o título checam o ambiente, e as páginas não são geradas no build.
- **Gatilho com `render={<Button/>}` só em componente de cliente.** Numa página de servidor, o botão chega pronto ao gatilho e perde o texto. Marcar o botão como cliente resolveria, mas aí `icon={Icone}` deixaria de funcionar em página de servidor (e o nome das props precisa seguir o do painel e do app). A vitrine segue isso; a regra vale na troca das telas (tarefa 8).
- **Pílulas arredondadas:** as de estado com um ponto antes da palavra; as de risco com fundo claro na cor do Manchester, o ponto na cor cheia e o texto escuro (a cor chapada fica para a TV, se ela pedir).
- **Avisos:** cartão branco com uma barra de 4 px na cor do estado e o ícone na mesma cor; título escuro, descrição em cinza.
- **Logo e Dr. Lino no pacote** (`brand.tsx`), já na tarefa 6: o topo da vitrine usa o logo, e o estado vazio, o Dr. Lino.
- **`buttonVariants` direto num link** (sem o componente `Button`) não funde as classes: a borda transparente da base saiu da base e foi para as variações de texto, para o secundário mostrar a borda também num `<a>`.
- **As `/docs` no estilo limpo** (seu pedido, 2026-12-20): ver [docs.md](../design-system/docs.md). Os títulos seguem em minúsculas, como estão no conteúdo.
- **A vitrine e a casca só com peças do kit** (seu pedido, 2026-12-20: "não está reutilizando os componentes do próprio DS"): um só modelo de abas (o `Tabs` do kit) no topo das docs e da vitrine, nas páginas e nos blocos de código das docs; o segmentado virou a variante `segmented` do `ToggleGroup`, com a mesma cara. Trilha com o novo `Breadcrumb` do kit (está na página Navegação e filtros), cartões, molduras de tabela e anterior/próxima com o `Card`, buscas com o `InputGroup`, caixa, bolinha e chave com o `Field` e o `FieldLabel`. Fica feito à mão só o que o kit não tem: o menu lateral, o "Nesta página" e as amostras de cor.
- **Botão de contorno vermelho com borda vermelha** (era cinza com texto vermelho e parecia quebrado, no gatilho da confirmação e no "Remover"). O cartão de exemplo mostra uma fila inteira (o estado numa pílula, três números e os próximos a chamar, com a ação no rodapé): o exemplo justifica o cartão.
- **Paginação no modelo da sua referência** (a primeira linha da imagem): à esquerda, "Linhas por página" e "Página 1 de 25"; à direita, anterior e próxima com borda e poucos números (a primeira, a vizinha e a última), só texto, a atual em azul claro. Sem botões de primeira e última página.
- **Padrões de página (tarefa 6) como peças do kit**, cada uma com a sua página no novo grupo "Padrões" da vitrine: `Shell`, `NavMenu`/`NavItem` e `PageHeader` (o menu das docs já usa o `NavItem`, então nada do menu lateral fica mais feito à mão), `Stat` e `StatGroup`, `Trend` e `Meter` (só tokens `chart-*`, uma série por gráfico), `RiskPicker`, `RoomCard`, `EntryQr`, `TvBoard`. O formulário e o item de lista viraram padrão com as peças que já havia: o `Item` ganhou o estado escolhido (`aria-current`, azul claro) e a reação ao mouse quando é botão.
- **O QR de entrada desenhado no kit** (`lib/qr.ts`, com o teste que lê o código com um leitor de verdade): o painel continua com a cópia dele até a troca das telas (tarefa 8), quando ela sai. O kit ganhou a suíte própria no CI (`npm run test:ui`).
- **A TV em `cqw`** (largura da grade) em vez de `vw`: na TV dá no mesmo, e a vitrine mostra a grade inteira numa moldura 16:9.
- **O `EntryQr` recebe o conteúdo e não conta o tempo:** a barrinha vem pronta (`remaining`); a conta pelo relógio do servidor fica no painel. A sala de outra pessoa não é botão, e o "assumir mesmo assim" fica fora do cartão.
- **Troca nas telas (tarefa 8), feita.** Painel, TV, site e 404 usam só o `@fila-saude/ui`; sumiram `components/ui/` dos dois apps, o logo próprio de cada um, o `components.json` (componente novo vai para o kit) e o `tokens.css` antigo com o gerador. Os testes `design-system.test.ts` do painel e do site proíbem `<button>` e a pasta `components/ui/`.
- **Peças do painel que viraram do kit**, com a cara sóbria: `Segmented` (sobre o `ToggleGroup` segmentado, com o tom verde e vermelho de "aberta/fechada"), `SearchField`, `Filters`, `PeriodPicker`, `UnitPicker`, `OptionCard`, `TagToggle`, `SummaryRow`, `SearchSelect` (o destino na Estação), `ItemButton` e o balão do Dr. Lino (`Bubble`). A etiqueta de ligar mostra o porquê entre parênteses, sem "·".
- **Avisos no `Toaster` do kit (sonner)**, com `notify.ok` (6 s) e `notify.info` (8 s): o mesmo texto troca o antigo e no máximo 3 ficam à vista (AD-087, com os testes de antes).
- **As telas trocaram a cara pelo mapa de classes**, sem mexer no layout: borda grossa embaixo virou 1 px, cantos de 16 a 20 px viraram 10 px, pesos 800/900 viraram 600, as cores fixas e as escalas slate/amber/emerald/red viraram os tokens (neutro, marca, estados). Senha e número em Inter com algarismos de mesma largura (`ds-num`), sem fonte mono.
- **A TV pareada é a `TvBoard` do kit**; o painel só formata a hora no fuso da unidade. A Estação usa o `RoomCard`, a `Badge` da fila e o botão secundário para trocar de sala; a classificação usa o `RiskPicker` (o ícone "sugerida pelo app" voltou a ser lido pelo leitor de tela).
- **O site (landing do AD-094) mantém o layout**: botões e campos do kit, as cores do `web.css`, texto em Inter e o nome da marca em Nunito; o CSS da página guarda só tamanho e posição (`.btn`).
- **O app alinha pelos tokens sem trocar o kit**: a marca e o movimento já eram os mesmos; os estados (fundo e texto de sucesso, aviso e erro) agora têm uma fonte só (`COLOR`), com os valores da web, que passam no teste de contraste. O resto do app (Nunito, relevo, minúsculas) fica como está.
- **As telas montadas com as peças do kit, não só com as cores** (depois do teste do usuário: "ainda falta muito pro DS ser aplicado"). Menu lateral no `Shell`/`NavMenu`/`NavItem` (com o `ShellUser` novo), topo no `PageHeader`, cartões no `Card`, faixas no `Alert`, pílulas no `Badge`, linhas no `Item`, vazio no `Empty`, resumo dos Indicadores no `StatGroup`/`Stat`, barras no `Meter`, carregando no `Skeleton`; a cópia do gráfico de tendência saiu do painel (fica a do kit). Um teste novo no painel proíbe peça desenhada à mão: canto junto de borda, fundo ou sombra numa classe.
- **Peças novas no kit para o que o painel tinha à mão**: `Ticket` (a senha), `StatusDot` (o ponto de "sessão aberta"), `Steps` (o "como funciona" do QR), `Columns` (as faixas de idade), `ItemMedia variant="tile"` (o quadrado do ícone), `Meter` nos tons da marca e escuro, e `wall.tsx` (código de pareamento e aviso da TV, passos, etiquetas e nota do QR do paciente, que crescem com a tela). Estão na vitrine.
- **Prioridade na fila é pílula azul (info)**, "fora da unidade" é amarela e "a mais comum" é azul; o selo de agendamento do painel (`scheduling/badge`) deu lugar ao `Badge` do kit.

## Riscos

- **Tamanho:** a troca nas telas toca quase todo o painel. Na ordem acima, cada tarefa fica verde antes da próxima. Se a demo de 31/01/2027 apertar, o que não estiver pronto fica na branch (AD-099, sem feature flag).
- **Mudança de cara a cinco semanas da demo:** a direção da tarefa 0 é escolhida por você, vendo as telas reais.

## Fora

- Redesenho do layout das telas (features próprias, depois).
- App com shadcn de React Native.
- Modo escuro e temas por município (o token deixa isso possível, mas não entra).
