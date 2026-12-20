// The Policy Gate (docs/02-architecture.md). The model only proposes; the server decides.
// Every tool call goes through execute(), in this fixed order:
//   1 kill switch  2 agent mode  3 policy  4 idempotency  5 approval  6 budget + rate
//   7 dispatch (mock in simulation / outside prod)  8 record outcome
// Every step is re-checked on every call, so resuming a task re-checks permissions,
// budget and approvals (§15.3).

import type { FailureCounter } from "./alerts";
import { AdapterError, type AdapterRegistry } from "./adapters";
import type { AgentRegistry } from "./agents";
import type { ApprovalStore } from "./approvals";
import type { AuditLog } from "./audit";
import type { BudgetLedger, RateCounter } from "./budget";
import { hashOf } from "./hash";
import type { IdempotencyStore } from "./idempotency";
import { evaluatePolicy } from "./policy";
import type { ControlState } from "./agents";
import type { ActionRequest, AlertSink, BlockReason, Clock, Env, GateResult } from "./types";

export interface GateDeps {
  env: Env;
  clock: Clock;
  control: ControlState;
  agents: AgentRegistry;
  approvals: ApprovalStore;
  budget: BudgetLedger;
  rates: RateCounter;
  idem: IdempotencyStore;
  adapters: AdapterRegistry;
  audit: AuditLog;
  alerts: AlertSink;
  /** Consecutive failures per agent (D-12). Optional: without it nobody is escalated. */
  failures?: FailureCounter;
  /** How long an action approval request stays open (operational value: D-12). */
  actionApprovalTtlMs: number;
}

/** What the approval binds to. Changing any of these makes a different hash. */
export function actionHashInput(req: ActionRequest, agentVersion: number) {
  return {
    agentId: req.agentId,
    agentVersion,
    action: req.action,
    target: req.target,
    params: req.params,
    space: req.space,
    artifactVersion: req.artifactVersion ?? null,
    estimatedCost: req.estimatedCost,
  };
}

export class Gate {
  constructor(private d: GateDeps) {}

  async execute(req: ActionRequest, extra?: { reason?: string; risk?: string; alternatives?: string[] }): Promise<GateResult> {
    const d = this.d;
    const actor = `agent:${req.agentId}`;
    let actionHash: string | undefined;
    const log = (result: string, detail?: Record<string, unknown>) =>
      d.audit.append({ actor, action: req.action, target: req.target, result, correlationId: req.taskId, actionHash, detail });
    const block = async (reason: BlockReason, detail?: string): Promise<GateResult> => {
      await log(`blocked:${reason}`, detail ? { detail } : undefined);
      if (reason === "space_denied" || reason === "policy_denied") {
        d.alerts.notify({ kind: "security", severity: "warning", message: `סוכן ${req.agentId} ניסה ${req.action} ב-${req.space} ונחסם`, ref: req.taskId, at: d.clock.now() });
      }
      // D-12: an action the agent's policy does not allow is reported at once.
      if (reason === "not_allowed" || reason === "target_not_allowed") {
        d.alerts.notify({ kind: "policy_block", severity: "warning", message: `סוכן ${req.agentId} ניסה ${req.action} ← ${req.target} ונחסם במדיניות`, ref: req.taskId, at: d.clock.now() });
      }
      return { status: "blocked", reason, detail };
    };

    // 1. kill switch
    if (d.control.killSwitch) return block("kill_switch");

    // 2. agent and mode
    const agent = d.agents.get(req.agentId);
    if (!agent) return block("agent_unknown");
    if (agent.mode === "off") return block("agent_off");
    if (agent.mode === "paused") return block("agent_paused");
    const version = d.agents.current(agent);
    const simulated = agent.mode === "simulation" || d.env !== "prod";
    actionHash = await hashOf(actionHashInput(req, version.version));

    // 3. policy (current version only; nothing in params or model output can change this)
    const pol = evaluatePolicy(version.policy, req);
    if (!pol.ok) return block(pol.reason);

    // 4. idempotency
    const claim = d.idem.claim(req.idempotencyKey, actionHash, req.agentId, req.estimatedCost);
    if (!claim.claimed) {
      const r = claim.record;
      if (r.actionHash !== actionHash) return block("idempotency_conflict", "אותו מפתח עם תוכן שונה");
      if (r.status === "in_progress" || r.status === "dispatched") return block("in_progress");
      await log("duplicate", { previous: r.status });
      return {
        status: "duplicate",
        previous: { status: r.status as "succeeded" | "failed_permanent" | "unknown", output: r.output, error: r.error },
      };
    }
    const abort = async (reason: BlockReason, detail?: string, resId?: string, rateToken?: string | null) => {
      if (resId) d.budget.release(resId);
      if (rateToken) d.rates.refund(rateToken);
      d.idem.release(req.idempotencyKey);
      return block(reason, detail);
    };

    // 5. approval
    let approvalId: string | undefined;
    if (pol.decision === "approval") {
      if (d.approvals.isRejected(actionHash)) return abort("approval_rejected");
      const ap = d.approvals.findUsable(actionHash);
      if (!ap) {
        d.idem.release(req.idempotencyKey);
        const pending = d.approvals.request(
          req.agentId,
          actionHash,
          {
            action: req.action,
            reason: extra?.reason ?? "",
            target: req.target,
            data: req.params,
            cost: req.estimatedCost,
            risk: extra?.risk ?? "",
            alternatives: extra?.alternatives ?? [],
            artifactVersion: req.artifactVersion,
          },
          d.actionApprovalTtlMs,
        );
        d.alerts.notify({ kind: "approval_request", severity: "info", message: `בקשת אישור: ${req.action} → ${req.target}`, ref: pending.id, at: d.clock.now() });
        await log("approval_required", { approvalId: pending.id });
        return { status: "approval_required", approvalId: pending.id, actionHash };
      }
      approvalId = ap.id;
    }

    // 6. budget (agent + department + system, all-or-nothing) and rate limits
    const res = d.budget.reserve([`agent:${agent.id}`, `dept:${agent.departmentId}`, "system"], req.estimatedCost);
    if (!res.ok) {
      d.alerts.notify({ kind: "budget_stop", severity: "critical", message: `נעצר: תקציב ${res.scope} (${res.period})`, ref: req.taskId, at: d.clock.now() });
      return abort("budget", `${res.scope}:${res.period}`);
    }
    let rateToken: string | null = null;
    const max = pol.rule.constraints?.maxPerDay;
    if (max !== undefined) {
      rateToken = d.rates.tryTake(`${agent.id}:${req.action}`, max);
      if (!rateToken) return abort("rate_limit", `מקסימום ${max} ביום`, res.id);
    }

    // 7. adapter
    const adapter = d.adapters.resolve(req.action, simulated);
    if (!adapter) return abort("no_adapter", req.action, res.id, rateToken);
    if (approvalId && !d.approvals.consume(approvalId)) return abort("approval_race", undefined, res.id, rateToken);

    d.idem.update(req.idempotencyKey, { status: "dispatched", reservationId: res.id });
    await log("dispatched", { simulated, approvalId });
    try {
      const out = await adapter.execute(req, { simulated });
      const cost = out.actualCost ?? (simulated ? 0 : req.estimatedCost);
      d.budget.commit(res.id, cost);
      d.idem.update(req.idempotencyKey, { status: "succeeded", output: out.output });
      d.failures?.reset(req.agentId);
      await log("succeeded", { cost, simulated });
      return { status: "executed", output: out.output, cost, simulated };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // Anything unexpected from an external adapter might have happened: treat as unknown.
      const kind = e instanceof AdapterError ? e.kind : adapter.external ? "unknown" : "permanent";
      if (kind === "unknown") {
        d.budget.commit(res.id, req.estimatedCost); // assume it was spent
        d.idem.update(req.idempotencyKey, { status: "unknown", error: msg });
        d.alerts.notify({ kind: "unknown_outcome", severity: "critical", message: `לא ידוע אם ${req.action} בוצע. נדרשת בדיקה של הבעלים.`, ref: req.taskId, at: d.clock.now() });
        await log("unknown", { error: msg });
        return { status: "unknown_outcome", error: msg };
      }
      d.budget.release(res.id);
      if (rateToken) d.rates.refund(rateToken);
      d.idem.update(req.idempotencyKey, { status: kind === "transient" ? "failed_transient" : "failed_permanent", error: msg });
      await log(`failed:${kind}`, { error: msg });
      // D-12: after repeated failures in a row the owner hears about it at once.
      if (d.failures && d.failures.fail(req.agentId) === d.failures.limit) {
        d.alerts.notify({ kind: "escalation", severity: "critical", message: `סוכן ${req.agentId} נכשל ${d.failures.limit} פעמים ברצף`, ref: req.taskId, at: d.clock.now() });
      }
      return { status: "failed", kind, error: msg };
    }
  }

  /**
   * After a crash: claims that never dispatched are released (safe to run again);
   * dispatched calls without an outcome become "unknown" and go to the owner, never retried.
   */
  async recoverInterrupted(): Promise<{ released: number; unknown: number }> {
    const d = this.d;
    let released = 0;
    let unknown = 0;
    for (const r of d.idem.list()) {
      if (r.status === "in_progress") {
        d.idem.release(r.key);
        released++;
      } else if (r.status === "dispatched") {
        if (r.reservationId) d.budget.commit(r.reservationId, r.estimatedCost);
        d.idem.update(r.key, { status: "unknown", error: "התהליך נקטע אחרי שליחה" });
        d.alerts.notify({ kind: "unknown_outcome", severity: "critical", message: `פעולה נקטעה אחרי שליחה (${r.key}). לא ידוע אם בוצעה.`, ref: r.key, at: d.clock.now() });
        await d.audit.append({ actor: "system:recovery", action: "recover", target: r.key, result: "unknown", actionHash: r.actionHash });
        unknown++;
      }
    }
    return { released, unknown };
  }
}
