/**
 * Matriz de permissões (RN-PERF-01..03, `specs/permissoes`) como dados.
 * `text` é a linha da spec, sem alteração. Em `permissions`, a célula é `true` ("✓"),
 * `{ caveat: "x" }` ("✓ (x)") ou `{ text: "x" }` (texto sem ✓, como "só ao aplicar no balcão");
 * `cellText` devolve o texto exato da spec. Permissão ausente = não dá a ação.
 * As permissões se somam: `can` junta as da pessoa.
 */

/** RN-PERF-06: as permissões que a gestão municipal combina nos papéis. A ordem é a da tela. */
export const GRANTABLE = [
  "receive_patients",
  "schedule_waitlist",
  "call_patients",
  "manage_sessions",
  "configure_unit",
  "view_metrics",
  "manage_team",
] as const;
export type GrantablePermission = (typeof GRANTABLE)[number];

/** Dos papéis fixos do município (`staff.ts`): nenhum papel criado as tem. */
export type MunicipalPermission = "manage_municipality" | "regulate";
/** Da profissão, para quem tem `call_patients` (`OCCUPATIONS`): nenhum papel as dá. */
export type OccupationPermission = "classify_risk" | "nursing_answers" | "refer_outside";
export type Permission = GrantablePermission | MunicipalPermission | OccupationPermission;

/**
 * PD-46 / AD-085: a ressalva de `operate_calls`: chama quem tem uma profissão que a fila da sala aceita
 * naquela hora (a fila que classifica aceita só o enfermeiro, RN-PERF-05). A API confere pela fila da sessão aberta.
 */
export const OPERATE_CAVEAT = "a fila da sala aceita a profissão";

/** RN-PERF-04: a ressalva de `register_staff`: `canRegister` e `mergeAssignments` conferem a pessoa. */
export const TEAM_CAVEAT = "da própria unidade, sem quem cuida da equipe";

export type Action =
  | "create_units_and_rules"
  | "manage_roles"
  | "register_staff"
  | "view_adjustments_report"
  | "export_metrics_csv"
  | "view_unit_metrics"
  | "configure_queues_sessions_rooms_tv"
  | "open_cancel_close_session"
  | "print_day_list"
  | "create_entry"
  | "validate_referral"
  | "allocate_confirm_refuse_for_patient"
  | "register_regulated"
  | "confirm_risk_level"
  | "refer_outside"
  | "add_at_desk_and_mark_attendance"
  | "verify_and_mark_attendance"
  | "reset_access"
  | "verify_or_remove_priority"
  | "give_priority"
  | "not_verified"
  | "block_hijacked_account"
  | "void_no_show"
  | "register_contingency"
  | "view_documents"
  | "view_questionnaire_answers"
  | "view_life_risk_answer"
  | "operate_calls";

export type Cell = true | { caveat: string } | { text: string };

export type MatrixRow = {
  action: Action;
  text: string;
  permissions: Partial<Record<Permission, Cell>>;
};

const ROWS: MatrixRow[] = [
  {
    action: "create_units_and_rules",
    text: "Criar unidades e regras do município",
    permissions: { manage_municipality: true },
  },
  {
    action: "manage_roles",
    text: "Criar, ajustar e excluir funções e as permissões delas (RN-PERF-06)",
    permissions: { manage_municipality: true },
  },
  {
    action: "register_staff",
    text: "Cadastrar a equipe no painel: profissão e funções em cada unidade (RN-PERF-04)",
    permissions: { manage_municipality: true, manage_team: { caveat: TEAM_CAVEAT } },
  },
  {
    action: "view_adjustments_report",
    text: "Ver relatório de ajustes por usuário (RN-PERF-03)",
    permissions: { manage_municipality: true },
  },
  {
    action: "export_metrics_csv",
    text: "Exportar CSV das métricas do piloto (RNF-MET-01)",
    permissions: { manage_municipality: true },
  },
  {
    action: "view_unit_metrics",
    text: "Ver os Indicadores da unidade num período: espera, atendidos, faltas e as seções (AD-095, AD-096)",
    permissions: { manage_municipality: true, view_metrics: true },
  },
  {
    action: "configure_queues_sessions_rooms_tv",
    text: "Configurar serviços, sessões, estações; parear e revogar TV",
    permissions: { configure_unit: true },
  },
  {
    action: "open_cancel_close_session",
    text: "Abrir, cancelar, encerrar sessão; mudar visibilidade",
    permissions: { manage_sessions: true },
  },
  {
    action: "print_day_list",
    text: "Imprimir a lista do dia, uso interno (RN-CONT-01)",
    permissions: { manage_sessions: true, receive_patients: true },
  },
  {
    action: "create_entry",
    text: "Criar entrada; escolher data quando remanejado de sessão pública",
    permissions: {
      schedule_waitlist: { caveat: "remarcar por quem não tem app" },
      receive_patients: true,
    },
  },
  {
    action: "validate_referral",
    text: "Validar requisição",
    permissions: { schedule_waitlist: true },
  },
  {
    action: "allocate_confirm_refuse_for_patient",
    text: "Alocar; confirmar ou recusar em nome do paciente",
    permissions: { schedule_waitlist: true },
  },
  {
    action: "register_regulated",
    text: "Lançar paciente de serviço regulado, inclusive no dia; remover lançamento não chamado (RN-ENC-06)",
    permissions: { regulate: true, schedule_waitlist: true },
  },
  {
    action: "confirm_risk_level",
    text: "Confirmar nível de risco",
    permissions: { classify_risk: true },
  },
  {
    action: "refer_outside",
    text: "Encaminhar para fora da unidade ao finalizar: UPA, hospital, maternidade, CAPS, outro serviço ou remoção pelo SAMU (RN-CHAM-04)",
    permissions: { refer_outside: true },
  },
  {
    action: "add_at_desk_and_mark_attendance",
    text: "Incluir paciente no balcão; marcar presença",
    permissions: { receive_patients: true },
  },
  {
    action: "verify_and_mark_attendance",
    text: "Verificar conta; conferir pessoa atendida; validar pré-cadastro; marcar presença na mesma ação (RN-FILA-05)",
    permissions: { receive_patients: true },
  },
  {
    action: "reset_access",
    text: "Redefinir acesso com documento conferido (RN-ID-01)",
    permissions: { receive_patients: true },
  },
  {
    action: "verify_or_remove_priority",
    text: "Conferir ou tirar prioridade legal",
    permissions: { receive_patients: true },
  },
  {
    action: "give_priority",
    text: "Dar prioridade legal, só na inclusão pelo balcão ou na 1ª presença de paciente sem app (RN-RISCO-04)",
    permissions: { receive_patients: true },
  },
  {
    action: "not_verified",
    text: '"Não conferiu" (identidade não confere) (RN-FILA-05)',
    permissions: { receive_patients: true },
  },
  {
    action: "block_hijacked_account",
    text: "Bloquear conta usurpada (RN-ID-03)",
    permissions: { receive_patients: true },
  },
  {
    action: "void_no_show",
    text: "Anular falta por 2 pulos, com motivo (RN-FALTA-02)",
    permissions: { receive_patients: true },
  },
  {
    action: "register_contingency",
    text: "Registrar período de contingência e atendidos na volta (RN-CONT-02)",
    permissions: { receive_patients: true },
  },
  {
    action: "view_documents",
    text: "Ver documentos (foto do documento, Cartão SUS)",
    permissions: { schedule_waitlist: true, receive_patients: true },
  },
  {
    action: "view_questionnaire_answers",
    text: "Ver respostas do questionário",
    permissions: { schedule_waitlist: true, receive_patients: true, nursing_answers: true },
  },
  {
    action: "view_life_risk_answer",
    text: "Ver resposta sobre pensamentos de tirar a própria vida (RN-RISCO-06)",
    permissions: {
      schedule_waitlist: true,
      receive_patients: { text: "só ao aplicar no balcão" },
      nursing_answers: true,
    },
  },
  {
    action: "operate_calls",
    text: "Chamar, rechamar, pular, finalizar",
    permissions: { call_patients: { caveat: OPERATE_CAVEAT } },
  },
];

export const MATRIX: ReadonlyArray<Readonly<MatrixRow>> = Object.freeze(
  ROWS.map((l) => Object.freeze({ ...l, permissions: Object.freeze({ ...l.permissions }) })),
);

/**
 * Alguma das permissões dá a ação? Qualquer célula preenchida conta (✓ ou ressalva). Para saber se a
 * concessão é livre ou depende de contexto ("só ao aplicar no balcão"), use `conditions`.
 */
export function can(permissions: Permission[], action: Action): boolean {
  return conditions(permissions, action) !== null;
}

/**
 * "free" se alguma permissão tem ✓ simples; senão as ressalvas/textos das que dão a ação
 * (a checar por quem chama); `null` se nenhuma dá a ação.
 */
export function conditions(permissions: Permission[], action: Action): "free" | string[] | null {
  const row = MATRIX.find((l) => l.action === action);
  if (row === undefined) return null;
  const restrictions: string[] = [];
  for (const p of permissions) {
    const cell = row.permissions[p];
    if (cell === undefined) continue;
    if (cell === true) return "free";
    restrictions.push("caveat" in cell ? cell.caveat : cell.text);
  }
  return restrictions.length > 0 ? restrictions : null;
}

/** Texto exato da célula na spec: "" (ausente), "✓", "✓ (ressalva)" ou o texto sem ✓. */
export function cellText(cell: Cell | undefined): string {
  if (cell === undefined) return "";
  if (cell === true) return "✓";
  return "caveat" in cell ? `✓ (${cell.caveat})` : cell.text;
}
