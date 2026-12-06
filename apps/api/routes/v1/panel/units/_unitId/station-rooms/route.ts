import { stationRoomsSchema } from "@fila-saude/schemas/queue";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { stationRooms } from "infra/queue/occupancy";

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Em qual sala você está? (as salas para a estação)",
    params: idParams("unitId"),
    response: { 200: stationRoomsSchema },
    errors: { 404: ["not_found"] },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .get("/", { schema }, async (req) => stationRooms(await panelContext(req), req.params.unitId));
}
