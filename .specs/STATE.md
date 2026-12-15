# STATE

Só onde estamos e o próximo passo; o histórico está no `git log`. Mantenha curto (ver "Limpeza" no `CLAUDE.md` da raiz).

## Onde estamos (2026-12-14)

- **v0.1 na `main`** (PR #33, fatias 0 a 4). Falta a fatia 5 (pré-cadastro).
- **Docs públicas da API na `main`** (PR #34; AD-066 a AD-069): guias e a referência da API v1 em `/docs` do `apps/web`, gerada das rotas (`npm run docs:openapi`).
- **Revisão de UI com o design system em andamento.** Feitas no painel: Agendamento, Atendimentos do dia, QR de entrada e unidade no menu, Estação (com "Compareceu"), TV. No app: página da unidade, entrar, criar conta, aba "hoje" (bilhete), mapa das unidades, inscrição (com a relação para outra pessoa), tela da fila (A + C) e check-in pelo QR. Designs em [features/design-system/](features/design-system/). **Site:** a página inicial nova (protótipo 5) e a lista de espera de quem decide (AD-094) na PR #54, falta a sua revisão ([plano](arquivo/planos/site/plano-pagina-inicial.md)).
- **Testes (2026-12-10):** API 618, domínio 710, painel 321, app 209, schemas 100, design 9, web 8; lint limpo. **Processo (AD-092, AD-093):** a IA decide com critério e lista o que decidiu ("Decidi sem perguntar") no relatório da entrega; perguntas só de produto, todas no começo; `/code-review` antes de cada commit.

## Esperando você

- **Indicadores do gestor**: feitos ([plano arquivado](arquivo/planos/indicadores/plano.md)), sem flag; o Resumo do dia saiu. Falta você clicar a tela (com `npm run dev:seed`) e o merge da PR da feature.

- Clicar no [roteiro](features/mvp-filas/roteiro-v01.md) os formulários com erro por campo (cadastro, login, unidade, sessão), porque todas as rotas mudaram por dentro; revisar DA1 a DA12 em [decisoes-para-revisar](features/mvp-filas/decisoes-para-revisar.md).
- Revisar as decisões provisórias em [decisoes-para-revisar](features/mvp-filas/decisoes-para-revisar.md) (I1–I8, I10, DS, QU, ES, TV, AU, EN, CA, HO, IN, NC, CP). Tentativas de login e captcha prontos (AD-062 a AD-065; valores de partida, a reajustar com o piloto). Alinhamento de 2026-11-19: aprovadas na AD-070; as que você comentou (G9/G10, H4, I10, E3, P1, DA1…) estão anotadas no topo do arquivo, sem mudança no código.
- **Turnstile:** widget criado (2026-11-18); as chaves estão no seu cofre. No deploy de produção, `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` na API, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` no painel e `EXPO_PUBLIC_TURNSTILE_SITE_KEY` no app. Em dev seguem as chaves de teste.
- **Push no Android na `main`** (PR #35; AD-071 a AD-074). **Na produção, a API só depois do app novo instalado** (o canal do push mudou para `avisos`). iOS pede o `bundleIdentifier` e a conta da Apple.
- **RV7, perder a vez e queda percebida na `main`** (PRs #36 a #38; AD-075, AD-076). Confirmar a leitura da lei com o advogado (D5). Fonte do sinal e sinal parado julgado por fonte e no giro na `main` (PRs #39 e #40, QP7).
- **Na `main`:** pausa e fechar a estação (PR #47; AD-077 a AD-080), aviso único (PR #48; AD-081), tempo real (PR #49; AD-082 a AD-084) e salas genéricas, fatias 1 a 6 (PR #50; AD-085 a AD-090).

## Próximo passo

Ordem aprovada (você, 2026-12-09, pela matriz de Eisenhower; o critério de urgência é a demo do teste de acesso às prefeituras até 31/01/2027):

1. **Horário da unidade** e o tipo "unidade mista", em `feat/unit-hours` (RN-HOR-01..08, AD-091): pronto, verificado e com o roteiro clicado por você (2026-12-13) ([plano arquivado](arquivo/planos/mvp-filas/plano-horario.md)). Na `main` (PR #51).
2. **Encaminhar para fora da unidade** (AD-088, RN-CHAM-04): em `feat/refer-outside`, saída da `feat/indicators` ([plano](features/encaminhar-fora/plano.md)). Código e testes prontos; falta o `/qa` no navegador (as portas 3000 e 5432 estão com outros projetos) e a PR, depois do merge da PR #63.
3. **Revisão de UI de alto nível**, por partes: o site na PR #54 (falta a sua revisão); depois o app, o painel e a TV.
4. **Duas chamadas** (substitui a PA5): todos recebem 2 "venha agora"; decisões fechadas em 2026-12-09, [protótipo dos textos](https://claude.ai/artifact/T7VwoouCGRycqSEFQzk1yw); falta o plano.
5. **Salas:** a fatia 7 (transferência) e a limpeza do [plano](features/mvp-filas/plano-salas.md).
6. **Segurança** (AD-086: pentest simulado, stress e correções). Vira urgente com um piloto assinado.
7. **Pré-cadastro** (fatia 5). Vira urgente se a unidade do piloto exigir.
8. **Canais de entrada** (fatia 8 das salas): espera a D6.

## Fora do código

- **Parceiro do piloto:** contatos, sem acordo. Pré-requisito de D4, D5, D6, D7, D9.
- **Discoveries:** D1 WebSocket no app, D2 notificação ao vivo, D3 TV smart; D4 operação da UBS; D5 jurídico e LGPD; D6 regulação e CADSUS; D7 contratação; D8 validação clínica do questionário; D9 teste de uso do protótipo; D10 publicação nas lojas. Detalhes em [tasks](features/mvp-filas/tasks.md#discoveries-e-spikes).
- **Licença (AD-052):** AGPL-3.0 aplicada; falta CLA no GitHub e revisão do advogado (D5/D7).
- **Adiado:** extensão SISREG, depois do piloto, junto com a integração da regulação (D6).
- **Google Maps no Android, fora do v0.1** (G12): sem a chave, a aba de unidades mostra só a lista (o suporte ao mapa fica no código). Para ligar: pré-pagamento no Google Cloud (ou conta da empresa), chave restrita a `br.com.filasaude.app` com o SHA-1 `08:8F:08:50:CC:01:9D:66:33:97:0B:B3:2D:14:D3:C1:EB:DC:17:2F`, em `GOOGLE_MAPS_ANDROID_API_KEY` (EAS e `apps/mobile/.env.local`).
