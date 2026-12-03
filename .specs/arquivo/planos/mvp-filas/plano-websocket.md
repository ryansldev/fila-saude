# Plano: tempo real por WebSocket e o giro na hora

> Combinado na conversa de 2026-12-01 (D1, PE4). Branch `feat/websocket`, uma PR só no fim. Executado em 2026-12-01 (AD-082; as escolhas provisórias em WS1 a WS6). Revisto em 2026-12-02 pensando em recursos (AD-082): ping de 25 s com 20 s de espera, aviso por unidade, a TV pelo vencimento do QR e a hora do giro fora do dia.

## Por quê

O painel, a TV e o app já buscam a tela de novo a cada 2 a 3 s, então uma chamada chega em até 3 s. Mas o que depende do relógio ("venha agora", "perdeu a vez", a pausa que começa) só muda no giro do sistema, que roda a cada minuto: o "perdeu a vez" do prazo das 15:12:50 sai às 15:13:40. E a TV ou a estação que cai só aparece na faixa "sem sinal" depois de 2 a 3 min, porque a aba em segundo plano consulta devagar.

## O que você decidiu

- **WebSocket puro** (sem Socket.IO). A pesquisa de 2026-12-01: o bloqueio de `wss` vem da inspeção de HTTPS na rede da unidade (Squid com ssl_bump, Fortinet, Sophos), não de uma regra contra WebSocket; o app do paciente está fora dessa rede; a TV e a estação, se a rede barrar, voltam à consulta de hoje (o pior caso é igual a hoje). A VPS por município não muda isso.
- **O giro na hora**: o prazo que vence às 15:12:50 vale às 15:12:50, não no próximo minuto.

## Como fica

**Giro a cada 5 s.** A varredura passa de 1 min para 5 s (cada município tem a sua VPS; ~2 transações/s com 10 sessões abertas). O "venha agora", o "perdeu a vez", a pausa que começa e a volta saem com até 5 s de atraso. O push sai no mesmo giro.

**Aviso de mudança.** Toda gravação do dia de uma sessão (`inSession`) que muda algo que alguém vê (a fila, as chamadas, as pausas, os avisos; não a hora do giro nem o sinal) faz `NOTIFY` no banco do município. A API escuta (`LISTEN`) os municípios com alguém conectado.

**Canal `/v1/live`.** O cliente conecta e diz qual tela quer (`{"watch": "/v1/panel/stations/…/operation"}`, com o token quando for a TV ou o app). O servidor monta a tela **com a mesma rota HTTP de hoje** (mesma autenticação, mesmo formato, mesmo sinal de vida) e a manda; a cada aviso de mudança do município, monta de novo e manda se mudou. Só as telas da lista: a estação, a fila do dia, a TV, os alertas de sinal e o "meus" do app.

**Ping.** A cada 15 s o servidor manda `ping` e o cliente responde `pong`; cada `pong` remonta a tela (é o sinal de vida da TV e da estação, como a consulta de hoje, e atualiza o que muda com o tempo). Sem `pong` em 2 pings, o servidor fecha; sem mensagem em 40 s, o cliente reconecta. A aba em segundo plano responde na hora (mensagem não é atrasada como o timer).

**Reconexão e plano B.** O cliente reconecta com espera crescente (1, 2, 4… até 30 s) e, enquanto não conecta, volta à consulta de hoje. Ao voltar para o primeiro plano, o app reconecta na hora.

**Alerta de sinal mais rápido (AS1).** Com o ping, a TV e a estação dão sinal a cada ~15 s mesmo em segundo plano: o alerta passa de 2 min (TV) e 3 min (estação) para 1 min e 90 s. (Feito: só a TV, 1 min; a estação ficou em 3 min, WS4.)

**PE4.** O sinal que parou pouco antes de a pausa começar: a queda que seria confirmada dentro da pausa fica guardada e é confirmada na volta, com início no último sinal (quem estava a caminho no fim do prazo espera em contingência, não vai para o fim).

## Fatias (TDD em cada uma)

1. **Giro a cada 5 s e aviso de mudança.** Intervalo da varredura; `NOTIFY` no `inSession` quando o dia visível ou as entradas mudam (a regra do que é "visível" no domínio); teste de que o giro sem mudança não avisa.
2. **Canal `/v1/live` na API.** `@fastify/websocket`; a lista de telas; a tela montada pela rota HTTP (`inject` com o cookie, o Host e o token); `LISTEN` por município; ping e pong; fecha com 4401 sem autenticação e 4404 fora da lista. Testes com o `WebSocket` do Node contra o app real.
3. **Painel e TV.** Um gancho só (`useLive`) no lugar do `useQuery` da estação, da fila do dia, da TV e da faixa de sinal, com a reconexão e o plano B; as partes puras (espera, mensagens) com teste.
4. **App.** O mesmo no "meus" (aba hoje e bilhete); reconecta ao voltar para o primeiro plano; as partes puras em `src/lib` com teste.
5. **Alerta mais rápido e PE4.** Os limites do alerta (AS1) e a queda guardada até a volta da pausa, no domínio, com teste.
6. **Limpeza.** `plan.md` (PD-07, §8 e PD-11 com o giro de 5 s), a spec (RN-SES-05, RN-SES-07, RN-ETA-03), as decisões novas, a página de docs da API, o `STATE.md` e este plano no arquivo.

## Fora deste plano

- O canal de mão dupla (as ações continuam por HTTP).
- A TV smart (D3) e a notificação ao vivo na tela de bloqueio (D2).
- As medições de rede móvel ruim e do app em segundo plano (D1) ficam para você, no celular, com o roteiro da PR.
