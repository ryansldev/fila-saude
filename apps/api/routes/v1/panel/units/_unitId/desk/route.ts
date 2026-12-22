import { deskInputSchema, deskOptionsSchema, deskResultSchema } from "@fila-saude/schemas/desk";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFLICT_CODES, idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { addAtDesk, deskOptions } from "infra/queue/desk";

// AD-112: a recepção inclui quem está sem o app, na fila de hoje ou na lista de espera.
export default async function (app: FastifyInstance) {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const options = panelSchema({
    summary: "Filas e listas em que a recepção pode incluir agora",
    params: idParams("unitId"),
    response: { 200: deskOptionsSchema },
    errors: { 404: ["not_found"] },
  });
  r.get("/", { schema: options }, async (req) => deskOptions(await panelContext(req), req.params.unitId));

  const add = panelSchema({
    summary: "Incluir na recepção",
    params: idParams("unitId"),
    body: deskInputSchema,
    response: { 201: deskResultSchema },
    errors: { 404: ["not_found"], 409: CONFLICT_CODES },
  });
  r.post("/", { config: { action: "add_at_desk_and_mark_attendance" }, schema: add }, async (req, reply) => {
    const result = await addAtDesk(
      await panelContext(req),
      req.params.unitId,
      req.body,
      req.tenant?.municipalityId ?? null,
    );
    return reply.status(201).send(result);
  });
}
