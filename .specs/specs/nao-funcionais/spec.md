# Requisitos não funcionais

A prefeitura é a **dona dos dados (controladora)** e a empresa é a **operadora**. Sintomas, documentos e localização são tratados como dados sensíveis.

## Dados

| Camada | Dono | O que guarda |
| --- | --- | --- |
| Central | Empresa | Catálogo de municípios e unidades (endereço, serviços, sessões públicas), identidade mínima do paciente (CPF, hash da senha, e-mail, telefone, consentimentos, nível de confiança), roteamento para o município |
| Municipal | Prefeitura | Listas de espera, questionários, requisições, cadastros e fotos de documentos, pessoas locais, filas, faltas, eventos de fila, logs de acesso e auditoria |

- **RNF-DADOS-01:** cada município tem um banco **isolado**. O mesmo software roda na nuvem da empresa (conta separada) ou na infraestrutura da prefeitura.
- **RNF-DADOS-02:** a camada central nunca recebe sintomas, documentos ou dados de fila (INV-11).
- **RNF-DADOS-03:** a prefeitura pode exportar todos os seus dados a qualquer momento. Dados armazenados no Brasil.

## LGPD (validar com o jurídico, D5)

- **RNF-LGPD-01:** a base legal provável é execução de política pública e tutela da saúde, e não só consentimento. O termo do app deve refletir isso.
- **RNF-LGPD-02:** Relatório de Impacto à Proteção de Dados (RIPD) antes da primeira implantação.
- **RNF-LGPD-03:** fotos de documentos ficam criptografadas, acessíveis só aos perfis autorizados, e **cada visualização é registrada**.
- **RNF-LGPD-04:** a foto do documento é apagada quando a recepção confere a pessoa (AD-111); o prazo para apagar a de quem enviou e nunca foi conferido fica para o D5.
- **RNF-LGPD-05:** minimização: o questionário guarda respostas estruturadas, sem texto livre.
- **RNF-LGPD-06:** o paciente pode ver, corrigir e pedir exclusão dos seus dados pelo app, respeitadas as obrigações legais da prefeitura.

## Segurança

- **RNF-SEG-01:** QR de entrada assinado, com validade curta e uso vinculado à conta.
- **RNF-SEG-02:** token da TV revogável; token da estação vinculado ao usuário logado.
- **RNF-SEG-03:** limite de tentativas no login e nas APIs públicas.
- **RNF-SEG-04:** auditoria de toda ação do painel (quem, o quê, quando; motivo, quando exigido).

## Desempenho e confiabilidade

- **RNF-DES-01:** do clique em Chamar próximo até a senha aparecer na TV e o push sair: meta de até 3 s.
- **RNF-DES-02:** TV e app reconectam sozinhos após queda de internet e recuperam o estado atual.
- **RNF-DES-03:** o app funciona em redes lentas e celulares de entrada.

## Acessibilidade e inclusão

- **RNF-ACE-01:** app com textos simples, fonte ajustável, contraste adequado e compatível com leitores de tela.
- **RNF-ACE-02:** todo fluxo do paciente tem equivalente pela recepção para quem não tem app.

## Métricas

- **RNF-MET-01:** os eventos de fila (check-in, "Vou sair", chamada, atendido, pulo, falta) são gravados com horário, sem dado clínico, e o gestor exporta em CSV, por sessão: espera dentro da unidade, % de pacientes pelo app e faltas.
- **RNF-MET-02:** o painel mostra à gestão da SMS (todas as unidades e a rede somada) e ao gerente da unidade (a dele) os **Indicadores** de um período (atalhos ou De/Até, até 366 dias), comparados com o período anterior de mesmo tamanho (num dia só, o mesmo dia da semana anterior), calculados na hora dos dias das sessões que começaram nas datas locais do período (AD-096): a espera média dentro da unidade por pessoa (a de cada fila vai da última chegada nela até a última chamada nela; quem foi chamado antes de chegar fica fora da média, contado à parte), atendidos, % de desistência e de faltas com a tendência, quem entrou e como saiu (somando quem entrou) e a % pelo app; com hoje no período, o que acontece agora; e as seções de procura (dia × hora), serviço, quem atendemos, antecedência, equipe e salas, o sistema e vagas e agenda. Dado que não existia nos dias mostra "sem medida", nunca zero. Só números agregados, sem nome nem dado clínico.
- **RNF-MET-03:** o painel "Indicadores" mostra à gestão da SMS (a rede e cada unidade) e ao gerente da unidade (a dele) os números de um período escolhido (atalhos como Hoje, Esta semana, Este mês, Últimos 90 dias, ou De/Até), comparados com o período anterior de mesmo tamanho, **calculados na hora dos dias das sessões já gravados** (AD-096). Indicador sem dado nesses dias mostra "sem medida", nunca zero. Só números agregados, sem nome nem dado clínico. Enquanto a flag `indicators` do município está desligada, a tela e as rotas não existem para ele.
  *Decisões: AD-029, AD-042, AD-095.*
