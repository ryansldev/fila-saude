# Identidade, conta e pré-cadastro

O paciente tem **uma conta central** (CPF + senha), válida em qualquer município. A confiança na identidade é por nível: a conta nasce não verificada e é verificada quando alguém confere o documento com foto. O pré-cadastro é feito **uma vez por unidade**. Discovery: [discovery-identidade](../../features/mvp-filas/discovery-identidade.md).

## Conta e login

**RN-ID-01 · Login e recuperação**
O SISTEMA DEVE autenticar com CPF + senha, validando o CPF pelos dígitos verificadores, sem SMS nem segundo fator no MVP. O e-mail é obrigatório na conta. QUANDO o paciente pedir recuperação de senha, O SISTEMA DEVE enviar um código ao e-mail cadastrado; como alternativa, a recepção confere o documento e redefine o acesso.
*Decisões: AD-019.*

**RN-ID-02 · Um CPF, uma conta**
QUANDO alguém tentar criar conta com um CPF já usado, O SISTEMA DEVE recusar e orientar a procurar a recepção para contestar.

**RN-ID-03 · Usurpação**
A recepção PODE vincular a identidade à pessoa presencialmente (documento com foto) e bloquear uma conta usurpada. Conta bloqueada não loga.

**RN-ID-04 · Senha**
O SISTEMA DEVE exigir política mínima de senha, guardá-la com hash forte e bloquear temporariamente após tentativas seguidas de erro do mesmo login e do mesmo IP; passado um teto de erros no login, somando os IPs, DEVE pedir captcha.
*Decisões: AD-063, AD-064, AD-065.*

**RN-ID-05 · Nível de confiança**
A conta nasce **não verificada** e já pode entrar na lista de espera e se inscrever em sessão pública; o agendador vê "identidade não verificada" na ficha. QUANDO a recepção conferir o documento com foto, O SISTEMA DEVE marcar a conta como **verificada** para todas as unidades e para sempre, registrando quem verificou, quando e por qual método (presencial; gov.br depois do piloto, opcional por município).
*Decisões: AD-017, AD-054.*
- *Dado* Ana com conta não verificada que teve o check-in recusado, *quando* a recepção confere o documento e marca a presença, *então* a conta fica verificada e ela não passa mais por isso em nenhuma unidade.

**RN-ID-06 · Falta sem identidade comprovada**
QUANDO uma falta for de conta não verificada, O SISTEMA NÃO DEVE registrá-la no CPF. QUANDO for de pessoa atendida ainda não conferida na unidade, O SISTEMA DEVE registrá-la no responsável que marcou, se a conta dele for verificada (senão, em ninguém). Exceção: paciente lançado de serviço regulado leva a falta na própria pessoa local, pelo CPF, porque o CPF veio da regulação.
*Decisões: AD-017, AD-040.*
- *Dado* João (verificado) que marcou para "outra pessoa" com o CPF de um vizinho nunca conferido, *quando* ninguém comparece e a vez passa, *então* a falta vai para João, não para o vizinho.
- *Dado* Seu José lançado pela regulação, sem app, *quando* não comparece, *então* a falta fica na pessoa local dele, pelo CPF.

**RN-ID-07 · Robôs**
O SISTEMA DEVE limitar tentativas e exigir captcha na inscrição em sessão pública.
*Decisões: AD-017, AD-062, AD-065.*

## Pré-cadastro na unidade

**RN-PRE-01 · Dados**
Por padrão, toda unidade exige pré-cadastro; o município pode desligar por unidade (AD-053). QUANDO a unidade exigir pré-cadastro, O SISTEMA DEVE pedir: nome completo, data de nascimento, telefone (os três já vêm da conta ou do "para quem é"), endereço e foto de **documento com foto** (criança sem ele: a certidão de nascimento). O número do Cartão SUS é **opcional** e a foto dele não é pedida: o CPF basta (Lei 14.534/2023). O pedido vem depois das perguntas de saúde, antes de confirmar a inscrição, para quem está em emergência ver o SAMU antes.
*Decisões: AD-053, AD-111.*

**RN-PRE-02 · ID de atendimento**
O SISTEMA DEVE gerar um **ID de atendimento** de 6 caracteres, também em QR, sem os que se confundem ao ler (0, O, 1, I, L). Reenviar mantém o ID. Enquanto espera a conferência, só quem enviou ou a própria pessoa troca o que foi enviado.

**RN-PRE-03 · Validação**
QUANDO o paciente mostrar o ID e o documento, a recepção confere a pessoa e O SISTEMA DEVE marcar o cadastro como **validado** e **apagar a foto** na mesma gravação; fica quem conferiu e quando. SE não conferir (com motivo), a foto também é apagada e a pessoa envia de novo. A conferência é na fila (RN-FILA-05) ou, fora dela, pelo ID; o ID de quem está numa sessão aberta abre a conferência da fila, que já marca a presença. Quem foi recusado e está na fila pode ser validado ali.
*Decisões: AD-054, AD-111.*

**RN-PRE-04 · Validade**
O cadastro validado vale para todas as próximas idas àquela unidade, até ser revogado.

**RN-PRE-05 · Uma unidade por vez (transferência)**
QUANDO o município ativar "uma unidade por vez" e o cadastro for validado numa unidade nova, O SISTEMA DEVE desativar o da antiga, arquivar as entradas dela e avisar o paciente para se inscrever de novo na nova unidade, com data nova. Não há fluxo próprio de transferência. Se o paciente tiver alocação ou consulta confirmada na unidade antiga, a validação na nova só é liberada depois dessa sessão ou se ele cancelar.

**RN-PRE-06 · Sem app**
Quem está sem o app é cadastrado pela recepção, **sem foto**: ela vê o documento na hora, e o cadastro já nasce **validado**, com quem conferiu e quando. SE a pessoa não trouxe documento, a recepção marca isso, o CPF não é pedido e ela **entra na fila do mesmo jeito**; o cadastro fica por conferir, e a recepção confere depois, na gaveta da pessoa ou pelo ID de atendimento, podendo acrescentar o CPF visto no documento.
O endereço é obrigatório onde a unidade exige pré-cadastro (RN-PRE-01), sem comprovante; quem não tem endereço fixo é dispensado dele. O CPF de quem já veio preenche o formulário. O documento corrige um nome ou nascimento nunca conferido; o que já foi conferido, ou é de uma conta, não muda por aqui.
- *Dado* seu José sem celular e sem o RG, *quando* a recepção o inclui marcando "não trouxe documento", *então* ele entra presente, com senha, e o nome dele fica com "conferir documento" até alguém conferir.
*Decisões: AD-112.*
