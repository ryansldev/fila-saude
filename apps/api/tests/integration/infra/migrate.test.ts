import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { READY_ROLES } from "@fila-saude/domain";
import { sql } from "drizzle-orm";
import database from "infra/database";
import { migrateDatabase } from "infra/database/migrate";
import env from "infra/env";
import { Client, escapeIdentifier } from "pg";
import { LAST_MUNICIPAL, MIGRATIONS_MUNICIPAL } from "tests/migrations";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// PD-19: cada arquivo cria os próprios bancos com nome único e derruba no afterAll.
const dbName = `fila_t_${Date.now().toString(36)}migrar`;
const tenantUrl = env.TENANT_DATABASE_URL_TEMPLATE.replace("{database}", dbName);

function serverUrl() {
  const url = new URL(env.DATABASE_URL);
  url.pathname = "/postgres";
  return url.toString();
}

async function connected<T>(url: string, fn: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function centralTables() {
  const result = await database.execute<{ table_name: string }>(sql`
    select table_name from information_schema.tables where table_schema = 'public'
  `);
  // Ordena no JS para não depender da collation do banco.
  return result.rows.map((row) => row.table_name).sort();
}

describe("migrateDatabase", () => {
  let centralBeforeTables: string[] = [];
  let firstVersion = "";

  beforeAll(async () => {
    centralBeforeTables = await centralTables();
    await connected(serverUrl(), (client) => client.query(`create database ${escapeIdentifier(dbName)}`));
  });

  afterAll(async () => {
    await connected(serverUrl(), (client) =>
      client.query(`drop database if exists ${escapeIdentifier(dbName)} with (force)`),
    );
  });

  it("PD-16: migrateDatabase cria as tabelas municipais num banco vazio", async () => {
    const { version } = await migrateDatabase(tenantUrl, "municipal");
    firstVersion = version;
    expect(version).toBe(LAST_MUNICIPAL);

    await connected(tenantUrl, async (tenant) => {
      const columns = await tenant.query<{
        column_name: string;
        data_type: string;
        is_nullable: string;
      }>(
        `select column_name, data_type, is_nullable
         from information_schema.columns
         where table_schema = 'public' and table_name = 'local_person'`,
      );
      const byName = Object.fromEntries(
        columns.rows.map((c) => [c.column_name, { kind: c.data_type, null: c.is_nullable === "YES" }]),
      );
      expect(byName).toEqual({
        id: { kind: "uuid", null: false },
        name: { kind: "text", null: false },
        birth_date: { kind: "date", null: false },
        cpf: { kind: "text", null: true },
        patient_id: { kind: "text", null: true },
        phone: { kind: "text", null: true },
        document_verified_by: { kind: "text", null: true },
        document_verified_at: { kind: "timestamp with time zone", null: true },
        created_at: { kind: "timestamp with time zone", null: false },
      });

      // Índice único parcial: várias pessoas sem CPF convivem, o mesmo CPF duas vezes não.
      await tenant.query(
        "insert into local_person (name, birth_date) values ('Ana', '1990-01-01'), ('Bia', '1991-02-02')",
      );
      await tenant.query(
        "insert into local_person (name, birth_date, cpf) values ('Caio', '1980-03-03', '12345678909')",
      );
      await expect(
        tenant.query("insert into local_person (name, birth_date, cpf) values ('Davi', '1981-04-04', '12345678909')"),
      ).rejects.toThrow(/duplicate key/);
    });
  });

  it("PD-16: migrar de novo não muda nada", async () => {
    const { version } = await migrateDatabase(tenantUrl, "municipal");
    expect(version).toBe(firstVersion);

    await connected(tenantUrl, async (tenant) => {
      const applied = await tenant.query("select 1 from drizzle.__drizzle_migrations");
      expect(applied.rowCount).toBe(MIGRATIONS_MUNICIPAL);
      const people = await tenant.query("select 1 from local_person");
      expect(people.rowCount).toBe(3);
    });
  });

  it("INV-11: schema municipal não cria tabela no central", async () => {
    const afterTables = await centralTables();
    expect(afterTables).toEqual(centralBeforeTables);
    expect(afterTables).not.toContain("local_person");
  });

  it("PD-16: journal sem migrations dá erro claro", async () => {
    const folder = await mkdtemp(path.join(tmpdir(), "fila-journal-"));
    try {
      await mkdir(path.join(folder, "meta"));
      await writeFile(
        path.join(folder, "meta", "_journal.json"),
        JSON.stringify({ version: "7", dialect: "postgresql", entries: [] }),
      );
      await expect(migrateDatabase(tenantUrl, "municipal", { folder })).rejects.toThrow(
        /nenhuma migração no journal de municipal/,
      );
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
  async function withFakeMigration(createdAt: number, fn: () => Promise<void>) {
    const insert = "insert into drizzle.__drizzle_migrations (hash, created_at) values ('fora', $1)";
    await connected(tenantUrl, (client) => client.query(insert, [createdAt]));
    try {
      await fn();
    } finally {
      await connected(tenantUrl, (client) =>
        client.query("delete from drizzle.__drizzle_migrations where hash = 'fora'"),
      );
    }
  }

  it("NC2: banco com migração anterior ao journal (conjunto antigo) é recusado com mensagem clara", () =>
    withFakeMigration(1, () => expect(migrateDatabase(tenantUrl, "municipal")).rejects.toThrow(/recrie o banco/)));

  it("NC2: banco à frente do código (migração mais nova que o journal) não manda recriar", () =>
    withFakeMigration(Date.now() + 86400_000, async () => {
      const r = await migrateDatabase(tenantUrl, "municipal").catch((e: Error) => e);
      expect(r instanceof Error ? r.message : "").not.toMatch(/recrie/);
    }));
});

describe("AD-110: ocupações e funções viram profissão e papéis", () => {
  const name = `${dbName}papeis`;
  const url = env.TENANT_DATABASE_URL_TEMPLATE.replace("{database}", name);
  let before: string;

  // O conjunto como era antes dos papéis: o journal cortado na 0011.
  beforeAll(async () => {
    before = await mkdtemp(path.join(tmpdir(), "fila-migrations-"));
    const real = fileURLToPath(new URL("../../../infra/database/municipal/migrations", import.meta.url));
    await cp(real, before, { recursive: true });
    const file = path.join(before, "meta", "_journal.json");
    const journal = JSON.parse(await readFile(file, "utf8")) as { entries: { idx: number }[] };
    journal.entries = journal.entries.filter((e) => e.idx <= 11);
    await writeFile(file, JSON.stringify(journal));
  });
  afterAll(async () => {
    await rm(before, { recursive: true, force: true });
    await connected(serverUrl(), (c) => c.query(`drop database if exists ${escapeIdentifier(name)} with (force)`));
  });

  it("cada pessoa fica com o papel de mesmo alcance; com duas profissões, a migração para", async () => {
    await connected(serverUrl(), (c) => c.query(`create database ${escapeIdentifier(name)}`));
    await migrateDatabase(url, "municipal", { folder: before });
    const U = "11111111-1111-4111-8111-111111111111";
    await connected(url, async (c) => {
      await c.query(`insert into unit (id, name, time_zone) values ($1, 'UBS', 'America/Sao_Paulo')`, [U]);
      for (const id of ["enf", "rec", "acs", "sms", "dois"])
        await c.query("insert into staff_user (id, name, email) values ($1, $1, $1)", [id]);
      await c.query(
        `insert into unit_link (user_id, unit_id, occupation) values
          ('enf', $1, 'nurse'), ('enf', $1, 'reception'), ('rec', $1, 'reception'), ('acs', $1, 'community_health_agent'),
          ('dois', $1, 'nurse'), ('dois', $1, 'physician')`,
        [U],
      );
      await c.query(
        `insert into user_role (user_id, role, unit_id) values
          ('enf', 'unit_manager', $1), ('rec', 'scheduler', $1), ('sms', 'sms_management', null)`,
        [U],
      );
      await c.query(
        `insert into queue (unit_id, name, average_time_min, occupations) values ($1, 'Fila', 10, '{reception,nurse}')`,
        [U],
      );
    });
    await expect(migrateDatabase(url, "municipal")).rejects.toThrow();
    await connected(url, (c) => c.query("delete from unit_link where user_id = 'dois' and occupation = 'physician'"));
    await migrateDatabase(url, "municipal");
    await connected(url, async (c) => {
      const people = await c.query("select id, occupation::text from staff_user order by id");
      expect(people.rows).toEqual([
        { id: "acs", occupation: "community_health_agent" },
        { id: "dois", occupation: "nurse" },
        { id: "enf", occupation: "nurse" },
        { id: "rec", occupation: null },
        { id: "sms", occupation: null },
      ]);
      const roles = await c.query("select user_id, role_id, unit_id from user_role");
      const key = (user: string, role: keyof typeof READY_ROLES, unit: string | null) =>
        `${user} ${READY_ROLES[role].id} ${unit}`;
      expect(roles.rows.map((r) => `${r.user_id} ${r.role_id} ${r.unit_id}`).sort()).toEqual(
        [
          key("dois", "care", U),
          key("enf", "care", U),
          key("enf", "reception", U),
          key("enf", "unit_manager", U),
          key("rec", "reception", U),
          key("rec", "scheduler", U),
          key("sms", "sms_management", null),
        ].sort(),
      );
      const queue = await c.query("select occupations::text from queue");
      expect(queue.rows).toEqual([{ occupations: "{nurse}" }]);
    });
  });
});
