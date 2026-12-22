import { READY_ROLES } from "@fila-saude/domain";
import { and, eq, sql } from "drizzle-orm";
import { staffUser } from "infra/database/municipal/schema/auth";
import { staffRole, userRole } from "infra/database/municipal/schema/staff";
import type { TenantTx } from "infra/database/tenants";
import orchestrator from "tests/orchestrator";
import { grant, loggedInUser, municipalityWithUnit, occupation, UNIT, unitManagerRoles } from "tests/panel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let slug: string;
let manager: string;
let unitId: string;
let otherId: string;
let managerCookie: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  ({ slug, manager, unitId } = await municipalityWithUnit());
  const other = { cookie: manager, body: { ...UNIT, name: "UBS Norte" } };
  otherId = (await orchestrator.panelRequest(slug, "POST", "/v1/panel/units", other)).body.id;
  managerCookie = (await loggedInUser(slug, manager, "gerente", unitManagerRoles(unitId))).cookie;
});
afterAll(() => orchestrator.dropMunicipalities());

type Answer = Awaited<ReturnType<typeof orchestrator.panelRequest>>;

/** Faz `change` numa transação, manda o pedido com ela ainda aberta e só a confirma com o pedido parado na trava. */
async function during(change: (tx: TenantTx) => Promise<unknown>, send: () => Promise<Answer>): Promise<Answer> {
  const db = orchestrator.municipalityDatabase(slug);
  let request: Promise<Answer> | undefined;
  await db.transaction(async (tx) => {
    await change(tx);
    let answered = false;
    request = send().finally(() => {
      answered = true;
    });
    const waiting = async () => {
      const r = await db.execute(
        sql`select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
      );
      return r.rows.length > 0;
    };
    await expect.poll(async () => answered || (await waiting()), { timeout: 5_000 }).toBe(true);
  });
  return request as Promise<Answer>;
}

const save = (id: string, body: object) =>
  orchestrator.panelRequest(slug, "PUT", `/v1/panel/users/${id}/assignments`, { cookie: managerCookie, body });

describe("RN-PERF-04: mudanças de acesso ao mesmo tempo", () => {
  it("o que outra pessoa tirou na outra unidade não volta quando o gerente salva", async () => {
    const roles = [grant("reception", unitId), grant("reception", otherId)];
    const { id } = await loggedInUser(slug, manager, "duasubs", { occupation: null, roles });
    const r = await during(
      async (tx) => {
        // Como `switchAssignments`: trava a pessoa e só então mexe nos papéis dela.
        await tx.select().from(staffUser).where(eq(staffUser.id, id)).for("no key update");
        await tx.delete(userRole).where(and(eq(userRole.userId, id), eq(userRole.unitId, otherId)));
      },
      () => save(id, { occupation: null, roles: [grant("scheduler", unitId)] }),
    );
    expect(r).toMatchObject({ status: 200, body: { roles: [grant("scheduler", unitId)] } });
  });

  it("quem foi removido no meio não ganha papel de novo", async () => {
    const { id } = await loggedInUser(slug, manager, "saiu", occupation(unitId, "reception"));
    const r = await during(
      (tx) => tx.update(staffUser).set({ removedAt: new Date() }).where(eq(staffUser.id, id)),
      () => save(id, { occupation: null, roles: [grant("scheduler", unitId)] }),
    );
    expect(r.status).toBe(404);
  });

  it("o papel que passou a cuidar da equipe no meio não é dado pelo gerente, nem na troca nem no cadastro", async () => {
    const { id } = await loggedInUser(slug, manager, "promovida", occupation(unitId, "reception"));
    const scheduler = eq(staffRole.id, READY_ROLES.scheduler.id);
    const set = (tx: Pick<TenantTx, "update">, permissions: ("schedule_waitlist" | "manage_team")[]) =>
      tx.update(staffRole).set({ permissions }).where(scheduler);
    const target = { occupation: null, roles: [grant("scheduler", unitId)] };
    const edited = await during(
      (tx) => set(tx, ["schedule_waitlist", "manage_team"]),
      () => save(id, target),
    );
    expect(edited.status).toBe(403);
    await set(orchestrator.municipalityDatabase(slug), ["schedule_waitlist"]);
    const created = await during(
      (tx) => set(tx, ["schedule_waitlist", "manage_team"]),
      () =>
        orchestrator.panelRequest(slug, "POST", "/v1/panel/users", {
          cookie: managerCookie,
          body: { login: "novata", name: "Novata", password: "senha-forte-1", ...target },
        }),
    );
    expect(created.status).toBe(403);
  });
});
