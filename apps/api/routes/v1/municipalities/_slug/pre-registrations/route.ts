import { myPreRegistrationSchema } from "@fila-saude/schemas/pre-registration";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { patientOf } from "infra/auth/patient-session";
import { apiErrors, PATIENT, PATIENT_IN_MUNICIPALITY_ERRORS, slugParams, TAGS } from "infra/openapi/schemas";
import { myPreRegistrations } from "infra/pre-registration";
import z from "zod";

// RN-PRE-02 / RNF-LGPD-06: os pré-cadastros que a conta enviou, com o ID de atendimento.
export default async function (app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/",
    {
      preValidation: [app.requirePatient],
      schema: {
        tags: [TAGS.patient],
        summary: "Meus pré-cadastros no município",
        security: PATIENT,
        params: slugParams,
        response: { 200: z.array(myPreRegistrationSchema), ...apiErrors(...PATIENT_IN_MUNICIPALITY_ERRORS) },
      },
    },
    async (req) => {
      const { db, patient } = patientOf(req);
      return myPreRegistrations(db, patient.patientId);
    },
  );
}
