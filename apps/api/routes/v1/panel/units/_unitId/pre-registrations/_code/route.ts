import { preRegistrationDetailsSchema } from "@fila-saude/schemas/pre-registration";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { idSchema, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { viewPreRegistration } from "infra/pre-registration";
import z from "zod";

// RNF-LGPD-03: cada abertura fica na auditoria, e o navegador não guarda a foto.
export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Ver o pré-cadastro pelo ID de atendimento",
    params: z.object({ unitId: idSchema, code: z.string().max(20) }),
    response: { 200: preRegistrationDetailsSchema },
    errors: { 404: ["not_found"] },
  });
  app.withTypeProvider<ZodTypeProvider>().get("/", { schema }, async (req, reply) => {
    reply.header("cache-control", "no-store");
    return viewPreRegistration(await panelContext(req), req.params.unitId, req.params.code);
  });
}
