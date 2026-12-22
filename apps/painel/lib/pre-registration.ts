import type { PreRegistrationDetails } from "@fila-saude/schemas/pre-registration";

const day = (iso: string) => iso.split("-").reverse().join("/");

const addressText = ({
  street,
  number,
  complement,
  neighborhood,
  postalCode,
}: NonNullable<PreRegistrationDetails["address"]>) =>
  `${[street, number, complement].filter(Boolean).join(", ")}. ${neighborhood}, CEP ${postalCode.replace(/^(\d{5})(\d{3})$/, "$1-$2")}`;

/** O que a recepção compara com o documento e confirma com a pessoa, cada dado com o seu rótulo. */
export function preRegistrationFacts(
  d: Pick<PreRegistrationDetails, "birthDate" | "cpf" | "phone" | "address" | "susCard">,
): [string, string][] {
  return [
    ["Nascimento", day(d.birthDate)],
    ["CPF", d.cpf ? d.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : "Não informado"],
    ["Telefone", d.phone ? d.phone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3") : "Não informado"],
    ...(d.susCard ? ([["Cartão SUS", d.susCard]] as [string, string][]) : []),
    ["Endereço", d.address ? addressText(d.address) : "Não informado"],
  ];
}

/** O que dizer de um pré-cadastro já conferido; `null` enquanto falta conferir. */
export const checkedText = (state: PreRegistrationDetails["state"], atDesk = false): string | null =>
  state === "validated"
    ? atDesk
      ? "Já conferido nesta unidade."
      : "Já conferido nesta unidade. A foto do documento foi apagada."
    : state === "refused"
      ? atDesk
        ? "Não conferiu. Para voltar à fila, inclua a pessoa de novo na recepção."
        : "Não conferiu. A pessoa precisa enviar de novo pelo app."
      : null;
