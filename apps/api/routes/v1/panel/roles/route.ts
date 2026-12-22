import { staffRoleInputSchema, staffRoleSchema } from "@fila-saude/schemas/user";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { ROLES } from "infra/config/common";
import { createRole, listRoles } from "infra/config/roles";
import { CONFLICT_CODES, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import z from "zod";

// RN-PERF-06: os papéis do município e as permissões de cada um.
export default async function (app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>();
  const list = panelSchema({ summary: "Funções da equipe", response: { 200: z.array(staffRoleSchema) } });
  typed.get("/", { schema: list }, async (req) => listRoles(await panelContext(req)));
  const create = panelSchema({
    summary: "Criar função",
    body: staffRoleInputSchema,
    response: { 201: staffRoleSchema },
    errors: { 409: CONFLICT_CODES },
  });
  typed.post("/", { config: { action: ROLES }, schema: create }, async (req, reply) =>
    reply.status(201).send(await createRole(await panelContext(req), req.body)),
  );
}
