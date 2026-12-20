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
export * from "./sql";
export * from "./alerts";

import { AdapterRegistry } from "./adapters";
import { AgentRegistry, ControlState } from "./agents";
import { ApprovalStore } from "./approvals";
import { AuditLog } from "./audit";
import { BudgetLedger, RateCounter } from "./budget";
import { Gate } from "./gate";
import { IdempotencyStore } from "./idempotency";
import { FailureCounter, SqlAlerts } from "./alerts";
import { migrate, type Sql } from "./sql";
import type { Clock, Env } from "./types";

/**
 * Operational values are passed in, never defaulted here: they are owner decisions (D-12).
 * The values used in tests are test values only.
 */
export interface CoreOptions {
  sql: Sql;
  env: Env;
  clock: Clock;
  stepUpWindowMs: number;
  actionApprovalTtlMs: number;
  changeApprovalTtlMs: number;
  budgetWarnAt: number;
  /** D-12: alert after this many failures in a row. Omit to never escalate. */
  escalateAfterFailures?: number;
}

export function createCore(o: CoreOptions) {
  const sql = o.sql;
  migrate(sql);
  const alerts = new SqlAlerts(sql);
  const audit = new AuditLog(sql, o.clock);
  const approvals = new ApprovalStore(sql, o.clock, { stepUpWindowMs: o.stepUpWindowMs });
  const budget = new BudgetLedger(sql, o.clock, alerts, { warnAt: o.budgetWarnAt });
  const rates = new RateCounter(sql, o.clock);
  const idem = new IdempotencyStore(sql);
  const adapters = new AdapterRegistry(o.env);
  const control = new ControlState(sql, o.clock, { stepUpWindowMs: o.stepUpWindowMs }, audit);
  const agents = new AgentRegistry(sql, o.clock, { stepUpWindowMs: o.stepUpWindowMs, changeApprovalTtlMs: o.changeApprovalTtlMs }, approvals, budget, audit);
  const gate = new Gate({ env: o.env, clock: o.clock, control, agents, approvals, budget, rates, idem, adapters, audit, alerts, failures: o.escalateAfterFailures ? new FailureCounter(sql, o.escalateAfterFailures) : undefined, actionApprovalTtlMs: o.actionApprovalTtlMs });
  return { sql, alerts, audit, approvals, budget, rates, idem, adapters, control, agents, gate };
}

export type Core = ReturnType<typeof createCore>;
