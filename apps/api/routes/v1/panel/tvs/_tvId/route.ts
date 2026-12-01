import { tvRefSchema, tvRenameSchema } from "@fila-saude/schemas/tv";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { CONFIGURE } from "infra/config/common";
import { idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { renameTv, revokeTv } from "infra/tv/tv";

// RN-TV-01: revogada, a TV volta à tela de pareamento.
export default async function (app: FastifyInstance) {
  const schema = panelSchema({
    summary: "Revogar a TV",
    params: idParams("tvId"),
    response: { 200: tvRefSchema },
    errors: { 404: ["not_found"] },
  });
  const typed = app.withTypeProvider<ZodTypeProvider>();
  typed.delete("/", { config: { action: CONFIGURE }, schema }, async (req) =>
    revokeTv(await panelContext(req), req.params.tvId),
  );
  // AS3: o nome que aparece no alerta de sinal.
  const rename = panelSchema({
    summary: "Dar nome à TV",
    params: idParams("tvId"),
    body: tvRenameSchema,
    response: { 200: tvRefSchema },
    errors: { 404: ["not_found"] },
  });
  typed.patch("/", { config: { action: CONFIGURE }, schema: rename }, async (req) =>
    renameTv(await panelContext(req), req.params.tvId, req.body.name),
  );
}
