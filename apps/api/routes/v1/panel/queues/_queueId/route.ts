import { queueEditSchema, queueSchema } from "@fila-saude/schemas/queues";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFIGURE } from "infra/config/common";
import { editQueue } from "infra/config/queues";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Editar o serviço",
    params: idParams("queueId"),
    body: queueEditSchema,
    response: { 200: queueSchema },
    errors: { 404: ["not_found"] },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .patch("/", { config: { action: CONFIGURE }, schema }, async (req) =>
      editQueue(await panelContext(req), req.params.queueId, req.body),
    );
}
