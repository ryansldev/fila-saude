import { okSchema, signUpInputSchema } from "@fila-saude/schemas/queue";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { patientOf } from "infra/auth/patient-session";
import { apiErrors, idSchema, PATIENT, SIGN_UP_ERRORS, slugParams, TAGS } from "infra/openapi/schemas";
import { checkWaitlist } from "infra/queue/waitlist";

// Como a da sessão: na escolha de "para quem", recusa já o que a entrada na lista recusaria, sem gravar.
export default async function (app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/",
    {
      preValidation: [app.requirePatient],
      schema: {
        tags: [TAGS.patient],
        summary: "Conferir a entrada na lista antes do questionário",
        security: PATIENT,
        params: slugParams.extend({ queueId: idSchema }),
        body: signUpInputSchema.pick({ forWhom: true }),
        response: { 200: okSchema, ...apiErrors(...SIGN_UP_ERRORS) },
      },
    },
    async (req) => {
      const { db, patient } = patientOf(req);
      return checkWaitlist(db, patient, req.params.queueId, req.body.forWhom, Date.now());
    },
  );
}
