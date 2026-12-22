import { staffRoleInputSchema, staffRoleSchema } from "@fila-saude/schemas/user";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { ROLES } from "infra/config/common";
import { editRole, removeRole } from "infra/config/roles";
import { CONFLICT_CODES, idParams, NO_CONTENT, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";

// RN-PERF-06: ajustar vale na hora para quem tem a função; excluir a tira de todos.
export default async function (app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>();
  const params = idParams("roleId");
  const errors = { 404: ["not_found"], 409: CONFLICT_CODES };
  const edit = panelSchema({
    summary: "Mudar o nome e as permissões da função",
    params,
    body: staffRoleInputSchema,
    response: { 200: staffRoleSchema },
    errors,
  });
  typed.put("/", { config: { action: ROLES }, schema: edit }, async (req) =>
    editRole(await panelContext(req), req.params.roleId, req.body),
  );
  const remove = panelSchema({ summary: "Excluir função", params, response: { 204: NO_CONTENT }, errors });
  typed.delete("/", { config: { action: ROLES }, schema: remove }, async (req, reply) => {
    await removeRole(await panelContext(req), req.params.roleId);
    return reply.status(204).send(null);
  });
}
