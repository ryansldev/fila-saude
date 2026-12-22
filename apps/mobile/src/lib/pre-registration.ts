import { samePerson } from "@fila-saude/domain";
import { type MyPreRegistration, type PreRegistrationInput, validSusCard } from "@fila-saude/schemas/pre-registration";
import type { SignUpInput } from "@fila-saude/schemas/queue";
import { ApiError } from "./api";

export type PreRegistrationNeed = { kind: "pre_registration_required" | "linked_only"; unitId: string };

/** RN-LE-01: a recusa que se resolve com o pré-cadastro, e a unidade para onde ele vai. */
export function preRegistrationNeed(err: unknown): PreRegistrationNeed | null {
  if (!(err instanceof ApiError)) return null;
  const { error, data } = err;
  if (error !== "pre_registration_required" && error !== "linked_only") return null;
  return typeof data?.unitId === "string" ? { kind: error, unitId: data.unitId } : null;
}

/** O ID de quem já enviou nesta unidade e espera a conferência: não fotografa de novo. */
export function sentCode(
  list: MyPreRegistration[],
  unitId: string,
  who: { name: string; birthDate: string } | null,
): string | null {
  const mine = list.find(
    (p) =>
      p.unitId === unitId &&
      p.state === "sent" &&
      (who ? !p.forMe && samePerson({ name: p.person, birthDate: p.birthDate }, who) : p.forMe),
  );
  return mine?.code ?? null;
}

export type AddressForm = {
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  susCard: string;
};
export const EMPTY_ADDRESS: AddressForm = {
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  susCard: "",
};

export function addressErrors(f: AddressForm): Partial<Record<keyof AddressForm, string>> {
  return {
    ...(f.postalCode.replace(/\D/g, "").length === 8 ? {} : { postalCode: "o CEP tem 8 números." }),
    ...(f.street.trim() ? {} : { street: "escreva a rua." }),
    ...(f.number.trim() ? {} : { number: 'escreva o número (ou "s/n").' }),
    ...(f.neighborhood.trim() ? {} : { neighborhood: "escreva o bairro." }),
    ...(!f.susCard.trim() || validSusCard(f.susCard)
      ? {}
      : { susCard: "confira os 15 números, ou deixe vazio: ele não é obrigatório." }),
  };
}

export function preRegistrationBody(
  forWhom: SignUpInput["forWhom"],
  f: AddressForm,
  photo: string,
): PreRegistrationInput {
  return {
    forWhom,
    address: {
      postalCode: f.postalCode.replace(/\D/g, ""),
      street: f.street.trim(),
      number: f.number.trim(),
      complement: f.complement.trim() || null,
      neighborhood: f.neighborhood.trim(),
    },
    susCard: f.susCard.replace(/\D/g, "") || null,
    // Na prévia web, a câmera devolve o endereço `data:` inteiro.
    photo: photo.replace(/^data:[^,]*,/, ""),
  };
}

/** A situação de cada pré-cadastro na aba conta. */
export const PRE_REGISTRATION_TEXT: Record<
  MyPreRegistration["state"],
  { badge: string; tone: "green" | "yellow" | "red"; text: string }
> = {
  sent: { badge: "enviado", tone: "yellow", text: "na primeira ida, mostre este ID e o documento na recepção." },
  validated: { badge: "conferido", tone: "green", text: "tudo certo nesta unidade. a foto do documento foi apagada." },
  refused: {
    badge: "não conferiu",
    tone: "red",
    text: "os dados não bateram com o documento. envie de novo na próxima inscrição.",
  },
};
