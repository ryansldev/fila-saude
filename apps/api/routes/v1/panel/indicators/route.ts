import { indicatorsQuerySchema, networkIndicatorsSchema } from "@fila-saude/schemas/unit";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { ApiError } from "infra/errors";
import { panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { require } from "infra/panel/guard";
import { networkIndicators } from "infra/queue/indicators";

// AD-096, IND-04: os Indicadores da rede no período. Sem unidade, só passa quem tem a permissão no município (a gestão da SMS).
const canView = require("view_unit_metrics");

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Indicadores da rede no período",
    querystring: indicatorsQuerySchema,
    response: { 200: networkIndicatorsSchema },
    errors: { 404: ["not_found"] },
  });
  app.withTypeProvider<ZodTypeProvider>().get("/", { preHandler: canView, schema }, async (req) => {
    if (!req.tenant) throw new ApiError(404, "not_found");
    return networkIndicators(await panelContext(req), req.query, req.tenant.timeZone);
  });
}
