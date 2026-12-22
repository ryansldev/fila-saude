import { deskKnownPersonSchema, deskLookupSchema } from "@fila-saude/schemas/desk";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { findAtDesk } from "infra/queue/desk";

// POST para o CPF não ir na URL (nem nos registros de acesso).
export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Buscar o cadastro pelo CPF, na recepção",
    params: idParams("unitId"),
    body: deskLookupSchema,
    response: { 200: deskKnownPersonSchema },
    errors: { 404: ["not_found"] },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .post("/", { config: { action: "add_at_desk_and_mark_attendance" }, schema }, async (req, reply) => {
      reply.header("cache-control", "no-store");
      return findAtDesk(await panelContext(req), req.params.unitId, req.body.cpf);
    });
}
