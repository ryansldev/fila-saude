import { queueInputSchema, queueSchema } from "@fila-saude/schemas/queues";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFIGURE } from "infra/config/common";
import { createQueue, listQueues } from "infra/config/queues";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { canConfigureUnit } from "infra/panel/guard";
import z from "zod";

export default async function (app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>();
  const params = idParams("unitId");
  const create = panelSchema({
    summary: "Criar serviço na unidade",
    params,
    body: queueInputSchema,
    response: { 201: queueSchema },
    errors: { 404: ["not_found"] },
  });
  typed.post("/", { config: { action: CONFIGURE }, schema: create }, async (req, reply) =>
    reply.status(201).send(await createQueue(await panelContext(req), req.params.unitId, req.body)),
  );
  const list = panelSchema({ summary: "Serviços da unidade", params, response: { 200: z.array(queueSchema) } });
  typed.get("/", { preHandler: canConfigureUnit, schema: list }, async (req) =>
    listQueues(await panelContext(req), req.params.unitId),
  );
}
