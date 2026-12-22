import { type ZodType, z } from "zod";
import { ApiError } from "@/lib/api";

// Mensagens dos schemas em português, as mesmas da API.
z.config(z.locales.pt());

const MESSAGES: Record<string, string | ((e: ApiError) => string)> = {
  no_connection: "Sem conexão com o servidor. Tente de novo.",
  not_authenticated: "Sua sessão expirou. Entre de novo.",
  no_permission: "Você não tem permissão para isso.",
  not_found: "Não encontrado. Recarregue a página.",
  invalid_input: "Confira os campos destacados.",
  last_manager: "Esta é a última pessoa na gestão do município: ela não pode perder essa função.",
  own_access: "Você não muda o seu próprio acesso. Peça a outra pessoa da gestão.",
  role_name_in_use: "Já existe uma função com esse nome.",
  fixed_role: "Esta função é fixa: não muda nem sai da lista.",
  login_in_use: "Este login já está em uso.",
  prefix_in_use: "Este prefixo já está em uso nesta unidade.",
  session_open: "Há sessão aberta desta fila. Espere ela encerrar.",
  session_channel_slots: "Há sessão planejada ou aberta com vagas deste caminho de chegada. Tire as vagas dele antes.",
  session_path: "Há sessão planejada ou aberta com este caminho. Ajuste as salas dela antes.",
  queue_has_entries: (e) =>
    `Este serviço tem ${String(e.data?.activeEntries ?? "algumas")} entradas ativas. O modo só muda sem entradas.`,
  regulated_queue: "Fila regulada não tem sessão pública.",
  room_busy: "A estação está aberta. Feche-a antes de arquivar.",
  outdated_version: "A sessão mudou desde que você abriu. Recarregue a página.",
  slots_below_taken: (e) => `As vagas não podem ficar abaixo das ${String(e.data?.taken ?? "")} já ocupadas.`,
  forbidden_transition: "Não dá para fazer isso no estado atual da sessão.",
  session_has_patients: "Há pacientes nesta sessão. Ela não pode ser cancelada agora.",
  unit_has_sessions: "A unidade tem sessões planejadas ou abertas. Cancele ou encerre antes de remover.",
  unit_has_entries: (e) =>
    `A unidade tem ${String(e.data?.activeEntries ?? "")} pacientes na lista de espera. Não dá para remover agora.`,
  remove_self: "Você não pode remover você mesmo da equipe.",
  room_has_call: 'Há paciente chamado. Finalize o atendimento ou marque "Não compareceu" antes.',
  outside_place_required: "Escreva para onde a pessoa vai.",
  invalid_destination: "Esse destino não vale mais para esta fila. Atualize a página e escolha de novo.",
  room_paused: 'A estação está em pausa. Toque em "Voltar agora" para chamar de novo.',
  pause_has_waiting: "Quem chegou no prazo ainda não foi chamado. Escolha atender antes de pausar ou pausar agora.",
  session_break: "A sessão está no intervalo entre as faixas de horário. A estação volta a chamar no fim dele.",
  pause_during_outage:
    "A unidade está sem sinal e em modo manual. Pause depois que o sinal voltar, ou feche a estação.",
  closes_session:
    'Outra estação acabou de fechar: esta agora é a última aberta do atendimento, e fechá-la encerra a sessão. Toque em "Fechar a estação" de novo para confirmar.',
  closes_queue:
    'Outra estação acabou de fechar: esta agora é a última aberta da triagem, e fechá-la fecha a triagem de hoje. Toque em "Fechar a estação" de novo para confirmar.',
  entry_closed: "A triagem desta sessão está fechada: não entra gente nova até ela reabrir.",
  room_already_paused: "A estação já tem uma pausa. Volte ou desmarque a pausa antes de pausar de novo.",
  pause_back_before_start: "A volta precisa ser depois do início da pausa e de agora.",
  reason_required: "Escreva o motivo.",
  room_in_use: "A estação está em uma sessão planejada ou aberta. Tire-a dessas sessões antes.",
  room_occupied: (e) => {
    const name = String(e.data?.name ?? "Outra pessoa");
    if (e.data?.reason === "serving") return `${name} está atendendo nesta sala. Não dá para assumir agora.`;
    if (e.data?.reason === "paused") return `A sala de ${name} está em pausa. Não dá para assumir uma sala em pausa.`;
    if (e.data?.reason === "idle")
      return `A tela de ${name} está parada há ${String(e.data?.idleMin ?? 30)} min. Toque em "Assumir mesmo assim" para assumir a sala.`;
    return `${name} está nesta sala. Libera para assumir com 30 min parada; antes, peça para ${name} sair.`;
  },
  room_not_entered: 'Entre na sala antes de chamar. Toque em "Trocar de sala".',
  room_not_yours: (e) => `${String(e.data?.name ?? "Outra pessoa")} está nesta sala agora. Troque de sala.`,
  take_over_limit: "Você já assumiu 3 salas na última hora. Para outra, fale com a coordenação.",
  session_closed: "Nenhuma sessão aberta para isso agora.",
  none_eligible: "Ninguém aguardando na unidade.",
  invalid_code: "Código não encontrado ou vencido. Confira o código que aparece na TV.",
  duplicate: "Já existe um registro igual. Recarregue a página.",
};

/** Texto para a pessoa a partir de qualquer erro da chamada. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    // A API explica o caso quando sabe mais (ex.: "Essa pessoa já não está disponível"); o texto do
    // painel é a reserva para o mesmo código sem explicação.
    if (e.userMessage) return e.userMessage;
    const m = MESSAGES[e.error];
    if (typeof m === "function") return m(e);
    if (m) return m;
  }
  return "Não foi possível concluir. Tente de novo.";
}

export type SendingErrors = { general: string | null; fields: Record<string, string> };

/**
 * 400 com campos vira erro por campo; o resto, mensagem geral. Cada chave vale também para as
 * chaves "de cima" (`time.1.0.opens` aparece em `time.1.0`), para chegar a algum campo da tela;
 * erro na raiz (`_`) vira a mensagem geral.
 */
export function sendingErrors(e: unknown): SendingErrors {
  if (e instanceof ApiError && e.status === 400 && e.fields) {
    const fields: Record<string, string> = {};
    let general: string | null = null;
    for (const [k, v] of Object.entries(e.fields)) {
      const msg = v[0] ?? "inválido";
      if (k === "_") {
        general = msg;
        continue;
      }
      const parts = k.split(".");
      for (let n = parts.length; n >= 1; n--) {
        const key = parts.slice(0, n).join(".");
        if (!(key in fields)) fields[key] = msg;
      }
    }
    return { general, fields };
  }
  return { general: errorMessage(e), fields: {} };
}

/**
 * Valida no navegador com o mesmo schema da API, antes de enviar: o erro aparece no campo na hora,
 * sem ida ao servidor. `null` = pode enviar.
 */
export function validateClient(schema: ZodType, data: unknown): SendingErrors | null {
  const r = schema.safeParse(data);
  if (r.success) return null;
  const fields: Record<string, string[]> = {};
  for (const p of r.error.issues) {
    const key = p.path.length > 0 ? p.path.join(".") : "_";
    fields[key] = [...(fields[key] ?? []), p.message];
  }
  return sendingErrors(new ApiError(400, "invalid_input", undefined, fields));
}
