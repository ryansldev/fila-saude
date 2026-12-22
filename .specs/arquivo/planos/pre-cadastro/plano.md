# Pré-cadastro (fatia 5): plano

Regras em [identidade](../../../specs/identidade/spec.md) (RN-PRE), [fila-do-dia](../../../specs/fila-do-dia/spec.md) (RN-FILA-05) e [lista-espera](../../../specs/lista-espera/spec.md) (RN-LE-01). Decisão: AD-111.

## O que você decidiu (2026-12-22)

- Quando pedir: "Só entra depois de enviar".
- A foto depois de conferida: "Apagar ao conferir".
- Quem não tem celular: "Junto com o Balcão, depois".

## Partes

1. Domínio e contratos: quando a unidade exige, o ID de 6 caracteres, os dados enviados.
2. API: tabela, foto cifrada, envio pelo app, exigência na inscrição, na lista e no QR, conferência na recepção, apagar a foto.
3. App: dados e foto no fim das perguntas, tela do ID, pendência no QR, lista na conta.
4. Painel: foto e dados na gaveta, conferir pelo ID, ligar e desligar na unidade.

## Fica de fora

- Cadastro e foto pela recepção (RN-PRE-06): junto com o Balcão.
- "Uma unidade por vez" (RN-PRE-05) e revogar um cadastro validado.
- Prazo para apagar a foto de quem enviou e nunca foi conferido: espera o D5.

## Decidido na execução

- **Cartão SUS:** o número é opcional e a foto dele não é pedida. A Lei 14.534/2023 faz do CPF número suficiente e proíbe exigir outro.
- **Ordem no app:** as perguntas de saúde vêm antes do pré-cadastro, para quem está em emergência ver o SAMU sem fotografar nada.
- **A foto fica cifrada no banco do município**, não em disco (muda a PD-32): some na mesma gravação da conferência.
- **"Não confere"** também apaga a foto; a pessoa envia de novo.
- **Conferir pelo ID**, fora da fila: sem isso, a unidade que só atende quem tem vínculo não teria como validar ninguém.
- **Criança sem documento com foto** usa a certidão de nascimento.
- **A foto sai só da câmera**, sem galeria.
- **Vínculo** ("Só quem já foi conferido") entrou junto, com a chave no painel: a pessoa envia, passa na recepção e só depois se inscreve.
