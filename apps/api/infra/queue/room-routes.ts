import { commandBodySchema, type RoomCommand, roomCommandSchema, roomOperationSchema } from "@fila-saude/schemas/queue";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { validate } from "infra/errors";
import { CONFLICT_CODES, idParams, panelSchema } from "infra/openapi/schemas";
import { panelContext } from "infra/panel/action";
import { commandInRoom, OPERATE } from "./room";

const SUMMARY: Record<RoomCommand, string> = {
  call: "Chamar o próximo",
  recall: "Chamar de novo",
  finish: "Finalizar o atendimento",
  "no-show": "Não compareceu",
  "showed-up": "Compareceu",
  "undo-showed-up": "Desfazer o compareceu",
  close: "Fechar a estação",
  reopen: "Reabrir a estação",
  pause: "Pausar a estação",
  resume: "Voltar da pausa (ou desmarcar a pausa marcada)",
  "serve-before-pause": "Atender antes de pausar (quem chegou no prazo)",
  "pause-now": "Pausar agora (quem chegou no prazo recebe a justificativa)",
};

// Uma rota por comando da estação (T3.7), todas com a mesma casca.
export function commandRoute(command: string) {
  const cmd = validate(roomCommandSchema, command);
  const schema = panelSchema({
    summary: SUMMARY[cmd],
    params: idParams("roomId"),
    // Sem corpo, o Fastify entrega `null`: o comando vale com as opções padrão.
    body: commandBodySchema.nullable(),
    response: { 200: roomOperationSchema },
    // Na triagem, chamar o próximo e finalizar fecham o chamado com a cor do risco: sem ela, 422.
    errors: {
      404: ["not_found"],
      409: CONFLICT_CODES,
      ...(cmd === "call" || cmd === "finish" ? { 422: ["classify_risk"] } : {}),
    },
  });
  return async (app: FastifyInstance) => {
    app
      .withTypeProvider<ZodTypeProvider>()
      .post("/", { config: { action: OPERATE }, schema }, async (req) =>
        commandInRoom(await panelContext(req), req.params.roomId, cmd, req.body ?? {}),
      );
  };
}
