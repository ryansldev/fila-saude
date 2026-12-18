# Plano: revisão de UI do painel do gestor (Indicadores)

> Branch `feat/manager-journey-ui`. Primeira parte da revisão de UI de alto nível (você, 2026-12-18: "jornada da demo", começando pelo painel do gestor). Protótipo aprovado ([canvas](https://claude.ai/artifact/6bPQvUjWZ3y38NQN1w3MGe); você: "bem melhor").

## O que você decidiu

- **Jornada da demo**, não cara nova: a cara do painel fica; muda o que quebra a história.
- **Começa pelo painel do gestor** (critério de quem decide a compra), antes do app e da TV.
- **O "agora" de cada unidade, sem nomes** ("Agora sem nomes"): quantos esperam, as salas chamando e a espera de hoje, por unidade, para a gestão da SMS. A SMS continua sem ver "Atendimentos do dia" (LGPD).
- **Os 3 cartões de "Próximo passo" viram um só, no fim** ("Um cartão no fim"): "Em breve".
- **Resumo no topo** ("Protótipo com resumo no topo"): uma frase com a conclusão e 4 números (atendidos, espera, faltas, pelo app) com a comparação; embaixo, a rede numa barra por unidade e as seções com título que já diz a resposta, com atalhos.

## Tarefas

1. **API:** na rede, cada unidade traz o seu `now` (nulo sem hoje no período). Teste primeiro.
2. **Regra da tela em `lib/`** (com teste): a frase do resumo, a ordem da rede e as unidades sem dado juntas numa linha.
3. **Tela:** resumo, agora por unidade, rede em barras, atalhos, seções com títulos, "Em breve" no fim. Sai a aba "No período / Agora" do cartão lateral.
4. **Limpeza:** `STATE.md`, `docs:openapi`, este plano para o arquivo.

## Decidido na execução

- Os 4 números do topo mantêm a tendência, num gráfico pequeno, para não perder a do período (IND-03).
- Desistências saíram do topo e ficaram no "O que aconteceu com quem entrou", em "Quem atendemos".
- "Pelo app" que sobe é bom (verde), em pontos.
- No agora da rede, "chamando" (verde) com sala chamando e "sem sala chamando" (amarelo) com gente esperando e nenhuma sala chamando; nenhum limite inventado de espera alta.
- O gerente da unidade vê o agora só da unidade dele, no lugar do agora da rede.
- A unidade sem ninguém no período sai das barras e vai para uma linha só; escolhê-la continua pelo menu.
- Sai a frase de leitura de cada cartão (a frase do topo diz o mesmo) e o código dela.

- Seletor de unidade no cabeçalho, ao lado do período (protótipo A); a comparação da rede fica só leitura.
- Visual "sóbrio" (direção 1 do protótipo, entre 3 com base em Linear, Stripe e Vercel), só nos Indicadores: fonte Geist (já carregada no painel), pesos 500/600, bordas finas, cinza com o azul da marca de destaque, variação em texto colorido, "Agora" e comparação em tabela, abas sublinhadas (`LineTabs` no kit). O resto do painel segue como está.
## Fora

- O painel em celular: o menu lateral não recolhe em telas estreitas (é do layout geral, não desta tela).
- App do paciente e TV: as próximas partes da revisão.
