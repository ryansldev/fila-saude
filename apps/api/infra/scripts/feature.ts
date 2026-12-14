import { FEATURES, type Feature } from "@fila-saude/schemas/auth";
import database, { pool } from "infra/database";
import { ApiError } from "infra/errors";
import { listFeatures, setFeature } from "infra/tenant/features";

// AD-096: `npm run feature -- <slug> <recurso> on|off`; sem argumentos, lista o que está ligado em cada município.
async function main(args: string[]): Promise<number> {
  try {
    if (args.length === 0) {
      for (const m of await listFeatures(database)) console.log(`${m.slug}: ${m.features.join(", ") || "—"}`);
      return 0;
    }
    const [slug, feature, state] = args;
    if (!slug || !FEATURES.includes(feature as Feature) || (state !== "on" && state !== "off")) {
      console.error(`uso: npm run feature -- <slug> <${FEATURES.join("|")}> on|off`);
      return 2;
    }
    await setFeature(database, slug, feature as Feature, state === "on");
    console.log(`${feature} ${state === "on" ? "ligado" : "desligado"} em ${slug}`);
    return 0;
  } catch (error) {
    if (error instanceof ApiError) {
      console.error(`erro: ${error.code}`);
      return 1;
    }
    throw error;
  } finally {
    await pool.end();
  }
}

process.exitCode = await main(process.argv.slice(2));
