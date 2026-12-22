import { type Answers, ageAt, conditionsMatter } from "@fila-saude/domain";
import { type DeskInput, type DeskKnownPerson, type DeskOptions, deskInputSchema } from "@fila-saude/schemas/desk";
import { maskData, maskPhone, maskPostalCode, onlyDigits } from "@fila-saude/schemas/masks";
import { validateClient } from "./errors";

type YesNo = "" | "no" | "yes";
/** As perguntas da recepção, uma por vez (AD-113). */
export type DeskStep =
  | "alarm"
  | "harm"
  | "target"
  | "person"
  | "problem"
  | "bother"
  | "stuck"
  | "groups"
  | "conditions";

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
  /** Algum sinal de emergência: não entra na fila. */
  alarm: YesNo;
  harm: YesNo;
  problem: YesNo;
  bother: YesNo;
  stuck: YesNo;
  groups: Answers["groups"];
  conditions: Answers["conditions"];
  /** As etapas que a recepção encerrou em "Continuar" ou "Nenhuma destas". */
  confirmed: DeskStep[];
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
  alarm: "",
  harm: "",
  problem: "",
  bother: "",
  stuck: "",
  groups: [],
  conditions: [],
  confirmed: [],
};

/** Para onde dá para incluir: hoje, só sessão aberta e com vaga; as outras aparecem com o motivo. */
export function deskTargets(
  o: DeskOptions,
  when: DeskForm["when"],
  time: (iso: string) => string,
): { value: string; label: string; description?: string; disabled?: boolean }[] {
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

const isoDate = (birthDate: string) => maskData(birthDate).split("/").reverse().join("-");

/** As respostas no formato do questionário do app. Sem problema novo, tudo é rotina: o motivo já é a fila. */
function answersOf(f: DeskForm): Answers {
  const fresh = f.problem === "yes";
  return {
    alarms: f.harm === "yes" ? ["self_harm"] : [],
    reason: fresh ? "new" : "exam",
    severity: !fresh ? null : f.bother !== "yes" ? "mild" : f.stuck === "yes" ? "severe" : "moderate",
    conditions: f.conditions,
    groups: f.groups,
  };
}

/**
 * As etapas, na ordem. A emergência vem antes de digitar; a fila, antes dos dados, porque decide o que é obrigatório.
 * As condições de saúde só entram quando mudam a ordem, ou na lista de espera, onde quem agenda as lê.
 */
export function deskSteps(f: DeskForm, now: number, timeZone: string): DeskStep[] {
  const steps: DeskStep[] = ["alarm", "harm", "target", "person", "problem"];
  if (f.problem === "yes") steps.push("bother");
  if (f.problem === "yes" && f.bother === "yes") steps.push("stuck");
  steps.push("groups");
  const asks =
    f.when === "waitlist" ||
    (f.birthDate.length === 10 && conditionsMatter(answersOf(f), ageAt(isoDate(f.birthDate), now, timeZone)));
  if (asks) steps.push("conditions");
  return steps;
}

/** Mudou a resposta: as perguntas que dependiam dela são feitas de novo. */
export const answerYesNo = (
  step: "alarm" | "harm" | "problem" | "bother" | "stuck",
  value: "no" | "yes",
): Partial<DeskForm> => ({
  ...(step === "problem" ? { bother: "", stuck: "" } : step === "bother" ? { stuck: "" } : {}),
  [step]: value,
});

/** Os dados só valem confirmados e sem erro: trocar a fila pode tornar o telefone ou o endereço obrigatório. */
export function stepDone(f: DeskForm, step: DeskStep, errors: Record<string, string>): boolean {
  switch (step) {
    case "alarm":
      return f.alarm === "no";
    case "target":
      return f.target !== "";
    case "person":
      return f.confirmed.includes(step) && !Object.keys(errors).some((k) => k.startsWith("person."));
    case "groups":
    case "conditions":
      return f.confirmed.includes(step);
    default:
      return f[step] !== "";
  }
}

/** O corpo do envio e o que falta, por campo. A API confere tudo de novo. */
export function deskRequest(f: DeskForm, address: boolean, steps: DeskStep[]) {
  const typed = [f.postalCode, f.street, f.number, f.neighborhood].some((t) => t.trim() !== "");
  const cpf = f.withoutDocument ? null : onlyDigits(f.cpf);
  const body: DeskInput = {
    person: {
      name: f.name,
      birthDate: isoDate(f.birthDate),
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
    // Uma condição marcada antes de mudar outra resposta não vai se a pergunta saiu da tela.
    answers: { ...answersOf(f), conditions: steps.includes("conditions") ? f.conditions : [] },
  };
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(validateClient(deskInputSchema, body)?.fields ?? {}))
    fields[k] = MESSAGES[v] ?? v;
  if (address && !f.noFixedAddress && !typed)
    fields["person.address"] = "Preencha o endereço ou marque “Sem endereço fixo”.";
  if (f.when === "waitlist" && !f.phone.trim())
    fields["person.phone"] = "Escreva um telefone para avisar da vaga. Pode ser de recado.";
  return { body, fields };
}
