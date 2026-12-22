import { alarmOutcome, complete, EMPTY_ANSWERS, type PartialAnswers, type Screen, screensOf } from "@fila-saude/domain";
import { type DeskInput, type DeskKnownPerson, type DeskOptions, deskInputSchema } from "@fila-saude/schemas/desk";
import { maskData, maskPhone, maskPostalCode, onlyDigits } from "@fila-saude/schemas/masks";
import { type SendingErrors, validateClient } from "./errors";

export type DeskForm = {
  withoutDocument: boolean;
  cpf: string;
  name: string;
  birthDate: string;
  phone: string;
  noFixedAddress: boolean;
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  when: "today" | "waitlist";
  /** A sessão de hoje ou a fila da lista de espera. */
  target: string;
  answers: PartialAnswers;
  /** As perguntas de várias respostas em que a recepção marcou "nenhum": contam como respondidas. */
  none: Screen[];
};

export const EMPTY_DESK: DeskForm = {
  withoutDocument: false,
  cpf: "",
  name: "",
  birthDate: "",
  phone: "",
  noFixedAddress: false,
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  when: "today",
  target: "",
  answers: EMPTY_ANSWERS,
  none: [],
};

/** Para onde dá para incluir: hoje, só sessão aberta e com vaga; as outras aparecem com o motivo. */
export function deskTargets(o: DeskOptions, when: DeskForm["when"], time: (iso: string) => string) {
  if (when === "waitlist") return o.queues.map((q) => ({ value: q.id, label: q.name }));
  return o.sessions.map((s) => {
    const detail =
      s.state === "planned"
        ? `Ainda não abriu (${time(s.start)})`
        : s.remainingSlots === null
          ? "Sem limite de vagas"
          : s.remainingSlots === 0
            ? "Sem vaga"
            : s.remainingSlots === 1
              ? "1 vaga"
              : `${s.remainingSlots} vagas`;
    return { value: s.id, label: s.queue, description: detail, disabled: s.state !== "open" || s.remainingSlots === 0 };
  });
}

export const asksAddress = (o: DeskOptions, f: Pick<DeskForm, "when" | "target">): boolean =>
  f.when === "today" ? (o.sessions.find((s) => s.id === f.target)?.asksAddress ?? o.asksAddress) : o.asksAddress;

export const isEmergency = (f: Pick<DeskForm, "answers">): boolean => alarmOutcome(f.answers.alarms) === "emergency";

/** O cadastro achado pelo CPF preenche o formulário, sem apagar o que ele não tem. */
export function fillKnown(f: DeskForm, p: NonNullable<DeskKnownPerson["person"]>): DeskForm {
  return {
    ...f,
    name: p.name,
    birthDate: p.birthDate.split("-").reverse().join("/"),
    phone: p.phone ? maskPhone(p.phone) : f.phone,
    ...(p.address
      ? {
          postalCode: maskPostalCode(p.address.postalCode),
          street: p.address.street,
          number: p.address.number,
          complement: p.address.complement ?? "",
          neighborhood: p.address.neighborhood,
        }
      : {}),
  };
}

/** O CPF mudou depois de achar alguém: o que veio do cadastro da outra pessoa sai do formulário. */
export const forgetKnown = (f: DeskForm): DeskForm => {
  const { name, birthDate, phone, postalCode, street, number, complement, neighborhood } = EMPTY_DESK;
  return { ...f, name, birthDate, phone, postalCode, street, number, complement, neighborhood };
};

const MESSAGES: Record<string, string> = {
  invalid_cpf: "CPF inválido. Confira os números.",
  invalid_phone: "Escreva o telefone com o DDD.",
  invalid_birth_date: "Data inválida. Use dia/mês/ano.",
  birth_date_in_future: "Essa data ainda não chegou.",
  birth_date_too_old: "Confira o ano.",
};

const answered = (f: DeskForm, s: Screen): boolean => {
  const a = f.answers[s];
  return Array.isArray(a) ? a.length > 0 || f.none.includes(s) : a !== null;
};

/** O corpo do envio, ou os erros por campo. A API confere tudo de novo. */
export function deskRequest(f: DeskForm, address: boolean): { body: DeskInput } | { errors: SendingErrors } {
  const typed = [f.postalCode, f.street, f.number, f.neighborhood].some((t) => t.trim() !== "");
  const cpf = f.withoutDocument ? null : onlyDigits(f.cpf);
  const body = {
    person: {
      name: f.name,
      birthDate: maskData(f.birthDate).split("/").reverse().join("-"),
      cpf: cpf || null,
      phone: f.phone.trim() ? f.phone : null,
      hasDocument: !f.withoutDocument,
      noFixedAddress: address && f.noFixedAddress,
      address:
        address && !f.noFixedAddress && typed
          ? {
              postalCode: f.postalCode,
              street: f.street,
              number: f.number,
              complement: f.complement.trim() || null,
              neighborhood: f.neighborhood,
            }
          : null,
    },
    to: f.when === "today" ? { kind: "today", sessionId: f.target } : { kind: "waitlist", queueId: f.target },
    answers: { ...f.answers, severity: f.answers.reason === "new" ? f.answers.severity : null },
  };
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(validateClient(deskInputSchema, body)?.fields ?? {}))
    fields[k] = MESSAGES[v] ?? v;
  if (!f.target) fields.to = f.when === "today" ? "Escolha o atendimento." : "Escolha a fila.";
  if (address && !f.noFixedAddress && !typed)
    fields["person.address"] = "Preencha o endereço ou marque “Sem endereço fixo”.";
  if (f.when === "waitlist" && !f.phone.trim())
    fields["person.phone"] = "Escreva um telefone para avisar da vaga. Pode ser de recado.";
  for (const s of screensOf(f.answers)) if (!answered(f, s)) fields[`answers.${s}`] = "Responda esta pergunta.";
  if (Object.keys(fields).length > 0 || !complete(f.answers))
    return { errors: { general: "Confira os campos destacados.", fields } };
  return { body: deskInputSchema.parse(body) };
}
