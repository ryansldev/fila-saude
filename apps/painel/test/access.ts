import { accessOf, type Occupation, READY_ROLE_LIST, READY_ROLES, type ReadyRole } from "@fila-saude/domain";

/** As permissões de quem tem este papel, como o `GET /me` devolve. */
export const access = (role: ReadyRole, unitId: string | null, occupation: Occupation | null = null) =>
  accessOf({ occupation, roles: [{ roleId: READY_ROLES[role].id, unitId }] }, READY_ROLE_LIST);
