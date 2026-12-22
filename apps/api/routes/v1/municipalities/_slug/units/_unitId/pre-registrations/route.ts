import {
  myPreRegistrationSchema,
  PHOTO_MAX_BASE64,
  preRegistrationInputSchema,
} from "@fila-saude/schemas/pre-registration";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { patientOf } from "infra/auth/patient-session";
import { apiErrors, idSchema, PATIENT, SIGN_UP_ERRORS, slugParams, TAGS } from "infra/openapi/schemas";
import { sendPreRegistration } from "infra/pre-registration";

// RN-PRE-01: os dados e a foto do documento, para si ou para outra pessoa. A foto não entra em log.
export default async function (app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/",
    {
      // No `onRequest`, e não no `preValidation`: sem conta, a API recusa antes de ler a foto.
      onRequest: [app.requirePatient],
      bodyLimit: PHOTO_MAX_BASE64 + 64 * 1024,
      schema: {
        tags: [TAGS.patient],
        summary: "Enviar o pré-cadastro na unidade",
        security: PATIENT,
        params: slugParams.extend({ unitId: idSchema }),
        body: preRegistrationInputSchema,
        response: {
          201: myPreRegistrationSchema,
          ...apiErrors(...SIGN_UP_ERRORS, { 429: ["pre_registration_limit"] }),
        },
      },
    },
    async (req, reply) => {
      const { db, patient } = patientOf(req);
      const r = await sendPreRegistration(db, patient, req.params.unitId, req.body, Date.now());
      return reply.code(201).send(r);
    },
  );
}
