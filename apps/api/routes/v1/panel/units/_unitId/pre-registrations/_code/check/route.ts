import { preRegistrationCheckSchema, preRegistrationDetailsSchema } from "@fila-saude/schemas/pre-registration";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFLICT_CODES, idSchema, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { checkPreRegistration } from "infra/pre-registration";
import z from "zod";

// RN-PRE-03: a recepção confere o documento fora da fila; a foto é apagada.
export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Conferir o pré-cadastro",
    params: z.object({ unitId: idSchema, code: z.string().max(20) }),
    body: preRegistrationCheckSchema,
    response: { 200: preRegistrationDetailsSchema },
    errors: { 404: ["not_found"], 409: CONFLICT_CODES },
  });
  app
    .withTypeProvider<ZodTypeProvider>()
    .post("/", { config: { action: "verify_and_mark_attendance" }, schema }, async (req) =>
      checkPreRegistration(
        await panelContext(req),
        req.params.unitId,
        req.params.code,
        req.body,
        req.tenant?.municipalityId ?? null,
      ),
    );
}
