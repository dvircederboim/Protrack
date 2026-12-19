// Development values ONLY. Every operational value here is an open owner decision
// (docs/06-open-decisions.md, D-08 / D-12). They let the system run in simulation;
// they are not proposals for production.

export const DEV = {
  stepUpWindowMs: 5 * 60_000,
  // Requests stay open 3 days; after 24 hours the owner gets an alert (D-12).
  actionApprovalTtlMs: 72 * 3_600_000,
  changeApprovalTtlMs: 72 * 3_600_000,
  budgetWarnAt: 0.8,
  sessionTtlMs: 12 * 3_600_000,
  challengeTtlMs: 5 * 60_000,
  /** Simulation units per agent, not shekels. All simulated calls cost 0. */
  simBudget: { daily: 100, monthly: 1000 },
  maxAuthFailuresPerHour: 5,
} as const;
