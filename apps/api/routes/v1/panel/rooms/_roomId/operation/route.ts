import { roomOperationSchema } from "@fila-saude/schemas/queue";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { liveTopics, unitTopic } from "infra/live/scope";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { roomOperation } from "infra/queue/room";

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Tela da estação",
    params: idParams("roomId"),
    response: { 200: roomOperationSchema },
    errors: { 404: ["not_found"] },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .get("/", { schema }, async (req, reply) =>
      roomOperation(await panelContext(req), req.params.roomId, (unitId) => liveTopics(reply, [unitTopic(unitId)])),
    );
}
