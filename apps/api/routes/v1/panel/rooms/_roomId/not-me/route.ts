import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFLICT_CODES, idParams, NO_CONTENT, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { notMe } from "infra/queue/occupancy";
import { OPERATE } from "infra/queue/room";

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Avisar que não foi você que saiu da sala",
    params: idParams("roomId"),
    response: { 204: NO_CONTENT },
    errors: { 404: ["not_found"], 409: CONFLICT_CODES },
  });
  app.withTypeProvider<ZodTypeProvider>().post("/", { config: { action: OPERATE }, schema }, async (req, reply) => {
    await notMe(await panelContext(req), req.params.roomId);
    return reply.status(204).send(null);
  });
}
