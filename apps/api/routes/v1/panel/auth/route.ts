import type { FastifyInstance, FastifyRequest } from "fastify";
import { buildAuth } from "infra/auth/fastify";
import { tenantAuth } from "infra/auth/panel";
import { staffUser } from "infra/panel/session";
import { leaveRoomsOnSignOut } from "infra/queue/occupancy";

function tenantOf(req: FastifyRequest) {
  if (!req.tenant) throw new Error("exigirTenant deixou passar sem tenant");
  return req.tenant;
}

// PD-39: auth do painel no host do município (`/v1/panel/auth/*`).
export default async function (app: FastifyInstance) {
  buildAuth(
    app,
    "",
    (req) => {
      const t = tenantOf(req);
      return tenantAuth(t.slug, t.db);
    },
    {
      preHandler: async (req) => {
        await app.requireTenant(req);
        // Logout consciente: sai das salas antes; com alguém chamado, recusa (409 `room_has_call`) e segue logado.
        if (req.method !== "POST" || !req.url.split("?")[0]?.endsWith("/sign-out")) return;
        const user = await staffUser(req);
        if (user) await leaveRoomsOnSignOut(tenantOf(req).db, user.id, Date.now());
      },
      usernameField: "login",
    },
  );
}
