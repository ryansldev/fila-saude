import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFIGURE } from "infra/config/common";
import { idParams, NO_CONTENT, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { releaseRoom } from "infra/queue/occupancy";

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Liberar a sala (gestão da unidade): tira quem está nela",
    params: idParams("roomId"),
    response: { 204: NO_CONTENT },
    errors: { 404: ["not_found"] },
  });
  app.withTypeProvider<ZodTypeProvider>().post("/", { config: { action: CONFIGURE }, schema }, async (req, reply) => {
    await releaseRoom(await panelContext(req), req.params.roomId);
    return reply.status(204).send(null);
  });
}
