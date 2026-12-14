import { eq } from "drizzle-orm";
import database from "infra/database";
import { municipality } from "infra/database/central/schema/municipality";
import { ApiError } from "infra/errors";
import { listFeatures, setFeature } from "infra/tenant/features";
import orchestrator from "tests/orchestrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let slug: string;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  ({ slug } = await orchestrator.createMunicipality());
});
afterAll(() => orchestrator.dropMunicipalities());

const stored = async () =>
  (await database.select({ f: municipality.features }).from(municipality).where(eq(municipality.slug, slug)))[0]?.f;

describe("AD-096: recurso ligado por município", () => {
  it("nasce sem nenhum; ligar duas vezes guarda uma; desligar tira", async () => {
    expect(await stored()).toEqual([]);
    await setFeature(database, slug, "indicators", true);
    await setFeature(database, slug, "indicators", true);
    expect(await stored()).toEqual(["indicators"]);
    expect((await listFeatures(database)).find((m) => m.slug === slug)?.features).toEqual(["indicators"]);
    await setFeature(database, slug, "indicators", false);
    expect(await stored()).toEqual([]);
  });

  it("município que não existe → not_found", async () => {
    await expect(setFeature(database, "nao-existe-xyz", "indicators", true)).rejects.toEqual(
      new ApiError(404, "not_found"),
    );
  });
});
