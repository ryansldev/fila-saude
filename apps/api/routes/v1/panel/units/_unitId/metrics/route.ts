import { unitMetricsQuerySchema, unitMetricsSchema } from "@fila-saude/schemas/unit";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { require } from "infra/panel/guard";
import { unitMetrics } from "infra/queue/metrics";

// RNF-MET-02 (AD-095): o resumo do dia, para a gestão da SMS (todas as unidades) e o gerente da unidade (a dele).
const canView = require("view_unit_metrics", { unit: (req) => (req.params as { unitId: string }).unitId });

export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Resumo do dia da unidade",
    params: idParams("unitId"),
    querystring: unitMetricsQuerySchema,
    response: { 200: unitMetricsSchema },
    errors: { 404: ["not_found"] },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .get("/", { preHandler: canView, schema }, async (req) =>
      unitMetrics(await panelContext(req), req.params.unitId, req.query.date),
    );
}
