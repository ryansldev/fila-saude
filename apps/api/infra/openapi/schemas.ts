import { ERROR_CODES } from "@fila-saude/domain";
import { errorSchema } from "@fila-saude/schemas/errors";
import { UUID_PATTERN } from "infra/config/common";
import z from "zod";

// DOC4: grupos da referência da API, por quem usa a rota.
export const TAGS = {
  municipality: "Município",
  patient: "Paciente",
  panel: "Painel",
  tv: "TV",
  system: "Sistema",
} as const;

// PD-15: o município no caminho (`/v1/municipalities/:slug/…`); o `requireTenant` entra sozinho
// nessas rotas (hook do plugin do tenant).
export const slugParams = z.object({ slug: z.string().describe("Município (ex.: exemplo)") });

// Id no caminho (uuid sem conferir a versão); malformado responde 404 (ver `compilers.ts`).
export const idSchema = z.string().regex(UUID_PATTERN).describe("uuid");

type ErrorCodes = Partial<Record<400 | 401 | 403 | 404 | 409 | 422 | 429 | 503, readonly string[]>>;

// PD-22: o corpo de erro, um componente só na referência (`#/components/schemas/ApiError`).
const apiErrorSchema = errorSchema.meta({ id: "ApiError" });

// PD-22: respostas de erro da rota, com os códigos possíveis em cada status (os mapas se somam).
export function apiErrors(...maps: ErrorCodes[]) {
  const byStatus = new Map<string, string[]>();
  for (const map of maps) {
    for (const [status, codes] of Object.entries(map))
      byStatus.set(status, [...new Set([...(byStatus.get(status) ?? []), ...codes])]);
  }
  return Object.fromEntries(
    [...byStatus].map(([status, codes]) => [
      status,
      { description: codes.join(", "), content: { "application/json": { schema: apiErrorSchema } } },
    ]),
  );
}

// Os 409 que a própria API lança (fora as recusas do domínio): `error-codes.test.ts` falha se um novo
// ficar de fora.
const API_CONFLICTS = [
  "birth_date_verified",
  "cpf_in_use",
  "desk_not_allowed",
  "email_in_use",
  "last_manager",
  "limit_per_account",
  "linked_only",
  "login_in_use",
  "municipality_exists",
  "outdated_version",
  "own_account_cpf",
  "person_has_account",
  "person_mismatch",
  "own_access",
  "pre_registration_checked",
  "pre_registration_not_needed",
  "pre_registration_required",
  "prefix_in_use",
  "role_name_in_use",
  "fixed_role",
  "private_session",
  "referral_coming_soon",
  "remove_self",
  "queue_has_entries",
  "session_has_patients",
  "session_channel_slots",
  "session_open",
  "session_path",
  "slots_below_taken",
  "room_in_use",
  "room_not_entered",
  "room_not_yours",
  "room_occupied",
  "take_over_limit",
  "unit_has_entries",
  "unit_has_sessions",
];

// PD-22: os códigos de 409: as recusas do domínio (`Result` com erro), as da API e `duplicate` (dois
// pedidos iguais ao mesmo tempo, ou a pessoa já inscrita). A referência lista todos em cada rota que
// pode dar 409 (DA5).
export const CONFLICT_CODES: readonly string[] = [...new Set([...ERROR_CODES, ...API_CONFLICTS, "duplicate"])].sort();

// PD-15: erros do `requireTenant`.
export const TENANT_ERRORS: ErrorCodes = { 400: ["municipality_mismatch"], 404: ["unknown_municipality"] };

// Id malformado no caminho.
export const PATH_ID_ERRORS: ErrorCodes = { 404: ["not_found"] };

// PD-33: a sessão do paciente (cookie no navegador, bearer no app nativo).
export const PATIENT = [{ patientBearer: [] }, { patientCookie: [] }];

// Os mapas abaixo são `ErrorCodes`: a rota soma todos numa chamada só de `apiErrors` (duas chamadas
// espalhadas na mesma `response` apagariam os códigos do mesmo status).
export const PATIENT_ERRORS: ErrorCodes = { 401: ["not_authenticated"] };

// Rotas do paciente dentro do município.
export const PATIENT_IN_MUNICIPALITY_ERRORS: ErrorCodes[] = [TENANT_ERRORS, PATIENT_ERRORS];

// Comandos do paciente sobre uma entrada (`entries/:entryId/…`).
export const entryParams = slugParams.extend({ entryId: idSchema });
export const ENTRY_COMMAND_ERRORS: ErrorCodes[] = [
  ...PATIENT_IN_MUNICIPALITY_ERRORS,
  { 404: ["not_found"], 409: CONFLICT_CODES },
];

// Inscrição e lista de espera pelo app (a pessoa por CPF tem limite, AD-065).
export const sessionParams = slugParams.extend({ sessionId: idSchema });
export const SIGN_UP_ERRORS: ErrorCodes[] = [
  ...PATIENT_IN_MUNICIPALITY_ERRORS,
  {
    400: ["invalid_input"],
    404: ["not_found"],
    409: CONFLICT_CODES,
    429: ["cpf_lookup_limit"],
  },
];

// O painel e a TV acham o município só pelo Host (sem caminho): não há `municipality_mismatch`.
export const HOST_TENANT_ERRORS: ErrorCodes = { 404: ["unknown_municipality"] };

// T1.9: a sessão do painel (cookie `fila-painel`).
export const PANEL = [{ panelCookie: [] }];

// O login do painel (hook no `preValidation`, `infra/panel/guard.ts`) e a permissão da ação (PD-41).
const PANEL_ERRORS: ErrorCodes = { 401: ["not_authenticated"], 403: ["no_permission"] };

// Ids no caminho do painel (`units/:unitId`, `sessions/:sessionId`…).
export function idParams<const K extends string>(...names: K[]) {
  return z.object(Object.fromEntries(names.map((n) => [n, idSchema])) as Record<K, typeof idSchema>);
}

type PanelRoute = {
  summary: string;
  params?: z.ZodType;
  querystring?: z.ZodType;
  body?: z.ZodType;
  response: Record<number, z.ZodType>;
  errors?: ErrorCodes;
};

// Schema de uma rota do painel: tag, segurança e os erros comuns (município, login, permissão, id
// malformado e entrada inválida) somados aos da rota.
export function panelSchema<const S extends PanelRoute>(route: S) {
  const { errors, response, ...rest } = route;
  const input = route.body || route.querystring ? { 400: ["invalid_input"] } : {};
  return {
    ...rest,
    tags: [TAGS.panel],
    security: PANEL,
    response: {
      ...response,
      ...apiErrors(HOST_TENANT_ERRORS, PANEL_ERRORS, route.params ? PATH_ID_ERRORS : {}, input, errors ?? {}),
    } as S["response"],
  } as Omit<S, "errors">;
}

// Resposta sem corpo (204).
export const NO_CONTENT = z.null().describe("Sem corpo");

// RN-TV-02: o token que a TV ganha ao se registrar (Authorization: Bearer).
export const TV = [{ tvBearer: [] }];
