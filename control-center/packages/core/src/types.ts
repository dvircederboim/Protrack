// Shared types for the control-center core.
// The core is pure logic behind storage interfaces, so it runs the same in tests
// (in-memory stores) and on Cloudflare (D1 / Durable Object stores, phase D).

export type Env = "dev" | "test" | "staging" | "prod";

/** §6: agent operating modes. */
export type AgentMode = "off" | "paused" | "simulation" | "active";

/** §9: personal, business and customer data are separate spaces. */
export type DataSpace = "personal" | "business" | "customers";

/**
 * Who performs an action. Only the owner approves, changes policy or creates agents.
 * `stepUpAt` is when the owner last confirmed with a passkey (D-03). Passkey verification
 * itself lives in the API layer; the core only checks that it is fresh.
 */
export type Actor =
  | { kind: "owner"; stepUpAt?: number }
  | { kind: "agent"; agentId: string }
  | { kind: "system"; name: string };

/**
 * How a policy treats an action:
 * - allow: internal, no approval (still budget-checked)
 * - preapproved: allowed under an owner-approved standing policy, within constraints
 * - approval: needs a dedicated one-time approval bound to the exact action
 */
export type Decision = "allow" | "preapproved" | "approval";

export interface ActionRule {
  action: string;
  decision: Decision;
  constraints?: {
    /** Only these targets are allowed (e.g. approved social accounts). */
    targets?: string[];
    /** At most this many executions per Asia/Jerusalem day. */
    maxPerDay?: number;
  };
}

/** §9 policies(id, version, allowed_actions, denied_actions, limits). Default: deny. */
export interface Policy {
  rules: ActionRule[];
  denied: string[];
  spaces: DataSpace[];
}

/** Everything an agent asks the gate to do. Model output only ever becomes one of these. */
export interface ActionRequest {
  taskId: string;
  agentId: string;
  /** "<adapter>.<verb>", e.g. "social.publish", "model.generate", "memory.read". */
  action: string;
  target: string;
  params: Record<string, unknown>;
  space: DataSpace;
  artifactVersion?: string;
  estimatedCost: number;
  idempotencyKey: string;
}

export type BlockReason =
  | "kill_switch"
  | "agent_unknown"
  | "agent_off"
  | "agent_paused"
  | "policy_denied"
  | "not_allowed"
  | "space_denied"
  | "target_not_allowed"
  | "rate_limit"
  | "approval_rejected"
  | "approval_race"
  | "budget"
  | "no_adapter"
  | "idempotency_conflict"
  | "in_progress";

export type GateResult =
  | { status: "executed"; output: unknown; cost: number; simulated: boolean }
  | { status: "blocked"; reason: BlockReason; detail?: string }
  | { status: "approval_required"; approvalId: string; actionHash: string }
  | { status: "duplicate"; previous: StoredOutcome }
  | { status: "failed"; kind: "transient" | "permanent"; error: string }
  | { status: "unknown_outcome"; error: string };

export interface StoredOutcome {
  status: "succeeded" | "failed_permanent" | "unknown";
  output?: unknown;
  error?: string;
}

export interface Alert {
  id?: number;
  kind: "approval_request" | "budget_warning" | "budget_stop" | "unknown_outcome" | "security" | "escalation" | "policy_block" | "approval_stale" | "reply_cap";
  severity: "info" | "warning" | "critical";
  message: string;
  ref?: string;
  at: number;
}

export interface AlertSink {
  notify(alert: Alert): void;
}

export class MemoryAlerts implements AlertSink {
  readonly items: Alert[] = [];
  notify(alert: Alert) {
    this.items.push(alert);
  }
}

export interface Clock {
  now(): number;
}

export class FakeClock implements Clock {
  constructor(private t = Date.UTC(2026, 11, 18, 8, 0, 0)) {}
  now() {
    return this.t;
  }
  advance(ms: number) {
    this.t += ms;
  }
  set(t: number) {
    this.t = t;
  }
}

export const systemClock: Clock = { now: () => Date.now() };

/** Thrown for operations the core refuses (wrong actor, missing approval, invalid transition). */
export class Forbidden extends Error {
  constructor(public code: string, message?: string) {
    super(message ? `${code}: ${message}` : code);
    this.name = "Forbidden";
  }
}
