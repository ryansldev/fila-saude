import { enteredRoomSchema, enterRoomSchema } from "@fila-saude/schemas/queue";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFLICT_CODES, idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { enterRoom } from "infra/queue/occupancy";
import { OPERATE } from "infra/queue/room";

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Entrar na sala (ou assumir a parada há 30 min)",
    params: idParams("roomId"),
    body: enterRoomSchema,
    response: { 200: enteredRoomSchema },
    errors: { 404: ["not_found"], 409: CONFLICT_CODES },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .post("/", { config: { action: OPERATE }, schema }, async (req) =>
      enterRoom(await panelContext(req), req.params.roomId, req.body.takeOver, req.body.auto),
    );
}
