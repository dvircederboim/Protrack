export * from "./types";
export * from "./hash";
export * from "./audit";
export * from "./approvals";
export * from "./budget";
export * from "./idempotency";
export * from "./policy";
export * from "./adapters";
export * from "./agents";
export * from "./tasks";
export * from "./gate";

import { AdapterRegistry } from "./adapters";
import { AgentRegistry, ControlState } from "./agents";
import { ApprovalStore } from "./approvals";
import { AuditLog } from "./audit";
import { BudgetLedger, RateCounter } from "./budget";
import { Gate } from "./gate";
import { IdempotencyStore } from "./idempotency";
import { MemoryAlerts, type Clock, type Env } from "./types";

/**
 * Operational values are passed in, never defaulted here: they are owner decisions (D-12).
 * The values used in tests are test values only.
 */
export interface CoreOptions {
  env: Env;
  clock: Clock;
  stepUpWindowMs: number;
  actionApprovalTtlMs: number;
  changeApprovalTtlMs: number;
  budgetWarnAt: number;
}

export function createCore(o: CoreOptions) {
  const alerts = new MemoryAlerts();
  const audit = new AuditLog(o.clock);
  const approvals = new ApprovalStore(o.clock, { stepUpWindowMs: o.stepUpWindowMs });
  const budget = new BudgetLedger(o.clock, alerts, { warnAt: o.budgetWarnAt });
  const rates = new RateCounter(o.clock);
  const idem = new IdempotencyStore();
  const adapters = new AdapterRegistry(o.env);
  const control = new ControlState(o.clock, { stepUpWindowMs: o.stepUpWindowMs }, audit);
  const agents = new AgentRegistry(o.clock, { stepUpWindowMs: o.stepUpWindowMs, changeApprovalTtlMs: o.changeApprovalTtlMs }, approvals, budget, audit);
  const gate = new Gate({ env: o.env, clock: o.clock, control, agents, approvals, budget, rates, idem, adapters, audit, alerts, actionApprovalTtlMs: o.actionApprovalTtlMs });
  return { alerts, audit, approvals, budget, rates, idem, adapters, control, agents, gate };
}

export type Core = ReturnType<typeof createCore>;
