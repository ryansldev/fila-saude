import { roomEditSchema, roomSchema } from "@fila-saude/schemas/room";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFIGURE } from "infra/config/common";
import { archiveRoom, editRoom } from "infra/config/rooms";
import { CONFLICT_CODES, idParams, NO_CONTENT, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";

export default async function (app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>();
  const params = idParams("roomId");
  const edit = panelSchema({
    summary: "Editar a estação",
    params,
    body: roomEditSchema,
    response: { 200: roomSchema },
    errors: { 404: ["not_found"] },
  });
  typed.patch("/", { config: { action: CONFIGURE }, schema: edit }, async (req) =>
    editRoom(await panelContext(req), req.params.roomId, req.body),
  );
  const archive = panelSchema({
    summary: "Arquivar a estação",
    params,
    response: { 204: NO_CONTENT },
    errors: { 404: ["not_found"], 409: CONFLICT_CODES },
  });
  typed.delete("/", { config: { action: CONFIGURE }, schema: archive }, async (req, reply) => {
    await archiveRoom(await panelContext(req), req.params.roomId);
    return reply.status(204).send(null);
  });
}
