import { todayListSchema } from "@fila-saude/schemas/queue";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { liveTopics, unitTopic } from "infra/live/scope";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { todayList } from "infra/queue/panel";

// Fila do dia (caminho C): a unidade inteira, para quem é da equipe dela (F1).
export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Fila do dia da unidade",
    params: idParams("unitId"),
    response: { 200: todayListSchema },
    errors: { 404: ["not_found"] },
  });
  app.withTypeProvider<ZodTypeProvider>().get("/", { schema }, async (req, reply) => {
    liveTopics(reply, [unitTopic(req.params.unitId)]);
    return todayList(await panelContext(req), req.params.unitId);
  });
}
