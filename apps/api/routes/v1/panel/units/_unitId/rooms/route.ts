import { roomInputSchema, roomListItemSchema, roomSchema } from "@fila-saude/schemas/room";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFIGURE } from "infra/config/common";
import { createRoom, listRooms } from "infra/config/rooms";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { canConfigureUnit } from "infra/panel/guard";
import z from "zod";

export default async function (app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>();
  const params = idParams("unitId");
  const create = panelSchema({
    summary: "Criar estação na unidade",
    params,
    body: roomInputSchema,
    response: { 201: roomSchema },
    errors: { 404: ["not_found"] },
  });
  typed.post("/", { config: { action: CONFIGURE }, schema: create }, async (req, reply) =>
    reply.status(201).send(await createRoom(await panelContext(req), req.params.unitId, req.body)),
  );
  const list = panelSchema({ summary: "Estações da unidade", params, response: { 200: z.array(roomListItemSchema) } });
  typed.get("/", { preHandler: canConfigureUnit, schema: list }, async (req) =>
    listRooms(await panelContext(req), req.params.unitId),
  );
}
