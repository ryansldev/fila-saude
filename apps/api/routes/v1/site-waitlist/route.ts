import { siteWaitlistSignupSchema } from "@fila-saude/schemas/site-waitlist";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { SlidingLimit } from "infra/auth/attempts";
import { ipKey } from "infra/auth/ip";
import database from "infra/database";
import { siteWaitlistSignup } from "infra/database/central/schema/site-waitlist";
import { ApiError } from "infra/errors";
import { apiErrors, TAGS } from "infra/openapi/schemas";
import z from "zod";

// AD-094: inscrições por IP em uma hora (o formulário é público, sem conta nem captcha).
const signups = new SlidingLimit({ name: "site-waitlist", max: 10, windowMs: 3_600_000 });

// AD-094: lista de espera do site, só de quem decide pela saúde do município; o mesmo e-mail atualiza a linha.
export default async function (app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().post(
    "/",
    {
      schema: {
        tags: [TAGS.system],
        summary: "Lista de espera do site",
        body: siteWaitlistSignupSchema,
        response: {
          201: z.object({ status: z.literal("ok") }),
          ...apiErrors({ 400: ["invalid_input"], 429: ["site_waitlist_limit"] }),
        },
      },
    },
    async (req, reply) => {
      if (!(await signups.take(ipKey(req.ip), Date.now())))
        throw new ApiError(
          429,
          "site_waitlist_limit",
          undefined,
          "Muitas inscrições deste endereço em pouco tempo. Tente de novo mais tarde.",
        );
      const { email, name, role, city, phone = null } = req.body;
      const values = { name, role, city, phone, updatedAt: new Date() };
      await database
        .insert(siteWaitlistSignup)
        .values({ email, ...values })
        .onConflictDoUpdate({ target: siteWaitlistSignup.email, set: values });
      return reply.status(201).send({ status: "ok" as const });
    },
  );
}
