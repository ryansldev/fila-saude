/** RN-TRI-02: estação de triagem só atende serviços que exigem triagem. */
export function queuesForStage<S extends { requiresTriage: boolean }>(queues: S[], stage: "triage" | "care"): S[] {
  return stage === "triage" ? queues.filter((s) => s.requiresTriage) : queues;
}
