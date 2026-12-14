# Plano: página inicial do site e lista de espera

> Branch `feat/site-home`. Protótipo aprovado: o **protótipo 5** ([artifact](https://claude.ai/artifact/XV5N1JWpdj6JZbstvMMmwE)); o 6, com todos os ajustes da crítica, foi recusado ("prefiro o primeiro. esse de agora tá zoado").

## O que você decidiu

- **A página** é o protótipo 5 (você, 2026-12-13: "MUITO melhor", depois "prefiro o primeiro… pode seguir e implemente"):
  - página clara, sem o azul-noite em excesso;
  - a TV branca aprovada é a imagem da abertura;
  - a comparação "a mesma manhã" usa só horários do exemplo da spec, e nada fala de calçada ou madrugada (você: "de onde voce tirou que se espera na calcada?");
  - "ver o antes e depois" é um botão secundário do kit;
  - o Dr. Lino aparece uma vez só, como o guia.
- **A lista de espera é só para quem decide a compra** (você: "fila de espera é só pra quem é decisor de compra"); o paciente tem a sua seção. Não há preço.
- **Os dados do formulário vão para o banco da API** (você, 2026-12-13: "Banco da API"): uma rota pública grava a inscrição no banco central, e a consulta é pelo banco, por enquanto sem tela.
- **A frase "Usamos esses dados só para falar com você sobre a Fila Saúde." fica** embaixo do formulário.

## Tarefas (um commit cada)

1. **Contrato da inscrição** (`packages/schemas/waitlist.ts`): os campos nome, cargo, município e UF, e-mail e WhatsApp opcional; os cargos; as mensagens de erro em pt-BR. Testes primeiro.
2. **API** `POST /v1/waitlist`:
   - grava na tabela `waitlist_signup` do banco central (migração 0002), uma linha por e-mail, e a mesma pessoa de novo atualiza a linha;
   - limita a 10 inscrições por hora por IP;
   - libera o CORS só para a origem do site (`SITE_ORIGIN`);
   - teste de integração e a referência da API (`npm run docs:openapi`).
3. **Página inicial** em `apps/web`:
   - as seções do protótipo 5 com os componentes do site;
   - o formulário chama a API, com o erro embaixo de cada campo e a confirmação;
   - a TV encaixada pela largura;
   - os componentes antigos da landing saem.
4. **Limpeza:** a AD nova em `decisions.md`, o `STATE.md`, este plano para o arquivo.

## Decidido na execução

- O botão do kit no tamanho do protótipo (54 px), maior que o do painel.
- Envio que falha por rede ou erro do servidor mostra "Não deu para enviar agora. Tente de novo em alguns minutos." embaixo do formulário.
- O rodapé ganha espaço no celular, para a barra fixa não cobrir os links.
- A inscrição inválida não conta no limite por hora; só a que chega certa.
- O título e a descrição do site (busca e redes) passam a falar com quem decide.
- Saem os componentes antigos da página e o pacote de animação que só eles usavam.
