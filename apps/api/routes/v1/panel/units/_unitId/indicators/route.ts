import { indicatorsQuerySchema, indicatorsSchema } from "@fila-saude/schemas/unit";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { require } from "infra/panel/guard";
import { unitIndicators } from "infra/queue/indicators";
import { requireFeature } from "infra/tenant/features";

// AD-096: os Indicadores da unidade no período, para a gestão da SMS (todas) e o gerente da unidade (a dele).
const canView = require("view_unit_metrics", { unit: (req) => (req.params as { unitId: string }).unitId });

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Indicadores da unidade no período",
    params: idParams("unitId"),
    querystring: indicatorsQuerySchema,
    response: { 200: indicatorsSchema },
    errors: { 404: ["not_found"] },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .get("/", { preHandler: [requireFeature("indicators"), canView], schema }, async (req) =>
      unitIndicators(await panelContext(req), req.params.unitId, req.query),
    );
}
