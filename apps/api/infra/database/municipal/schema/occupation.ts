import { pgEnum } from "drizzle-orm/pg-core";

// RN-PERF-07: a profissão (alinhada ao vínculo CBO no CNES), da pessoa e das filas que ela atende.
export const occupation = pgEnum("occupation", [
  "physician",
  "nurse",
  "nursing_technician",
  "dentist",
  "oral_health_assistant",
  "community_health_agent",
  "pharmacist",
  "psychologist",
  "physiotherapist",
  "nutritionist",
  "social_worker",
]);
