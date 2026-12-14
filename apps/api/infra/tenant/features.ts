import type { Feature } from "@fila-saude/schemas/auth";
import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "infra/database";
import { municipality } from "infra/database/central/schema/municipality";
import { ApiError } from "infra/errors";

// AD-096: liga ou desliga um recurso atrás de flag no município. Vale nos pedidos depois do cache do catálogo.
export async function setFeature(central: Db, slug: string, feature: Feature, on: boolean): Promise<void> {
  const features = on
    ? sql`array(select distinct unnest(array_append(${municipality.features}, ${feature})) order by 1)`
    : sql`array_remove(${municipality.features}, ${feature})`;
  const done = await central
    .update(municipality)
    .set({ features })
    .where(eq(municipality.slug, slug))
    .returning({ id: municipality.id });
  if (done.length === 0) throw new ApiError(404, "not_found");
}

export function listFeatures(central: Db): Promise<{ slug: string; features: string[] }[]> {
  return central
    .select({ slug: municipality.slug, features: municipality.features })
    .from(municipality)
    .orderBy(asc(municipality.slug));
}
