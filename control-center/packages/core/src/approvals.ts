// §6 approvals. An approval is bound to the SHA-256 of the exact action (action_hash):
// any material change produces a different hash, so the old approval no longer matches.
// One-time: consumed on use. Expired, rejected, revoked or consumed approvals never match.

import { newId, type Sql, type SqlValue } from "./sql";
import { Forbidden, type Actor, type Clock } from "./types";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "expired" | "consumed" | "revoked";

/** §6: what the owner sees before deciding. */
export interface ApprovalDetails {
  action: string;
  reason: string;
  target: string;
  data: Record<string, unknown>;
  cost: number;
  risk: string;
  alternatives: string[];
  artifactVersion?: string;
}

export interface Approval {
  id: string;
  agentId: string;
  actionHash: string;
  details: ApprovalDetails;
  status: ApprovalStatus;
  createdAt: number;
  expiresAt: number;
  decidedAt?: number;
  decidedBy?: "owner";
}

export interface ApprovalConfig {
  /** How long the owner's passkey step-up stays fresh (D-03, operational value D-12). */
  stepUpWindowMs: number;
}

export function assertFreshOwner(actor: Actor, now: number, windowMs: number): void {
  if (actor.kind !== "owner") throw new Forbidden("owner_only", "רק הבעלים רשאי לבצע פעולה זו");
  if (actor.stepUpAt === undefined || now - actor.stepUpAt > windowMs || actor.stepUpAt > now) {
    throw new Forbidden("step_up_required", "נדרש אימות מפתח גישה מחדש");
  }
}

function fromRow(r: Record<string, SqlValue>): Approval {
  return {
    id: String(r.id),
    agentId: String(r.agent_id),
    actionHash: String(r.action_hash),
    details: JSON.parse(String(r.details)),
    status: r.status as ApprovalStatus,
    createdAt: Number(r.created_at),
    expiresAt: Number(r.expires_at),
    decidedAt: r.decided_at === null ? undefined : Number(r.decided_at),
    decidedBy: r.decided_by === null ? undefined : "owner",
  };
}

export class ApprovalStore {
  constructor(private sql: Sql, private clock: Clock, private cfg: ApprovalConfig) {}

  private expireDue() {
    this.sql.exec("UPDATE approvals SET status = 'expired' WHERE status IN ('pending','approved') AND expires_at <= ?", this.clock.now());
  }

  get(id: string): Approval | undefined {
    this.expireDue();
    const r = this.sql.exec("SELECT * FROM approvals WHERE id = ?", id)[0];
    return r ? fromRow(r) : undefined;
  }

  list(limit = 200): Approval[] {
    this.expireDue();
    return this.sql.exec("SELECT * FROM approvals ORDER BY created_at DESC LIMIT ?", limit).map(fromRow);
  }

  /** Returns the open pending request for this hash, or creates one. */
  request(agentId: string, actionHash: string, details: ApprovalDetails, ttlMs: number): Approval {
    this.expireDue();
    const open = this.sql.exec("SELECT * FROM approvals WHERE action_hash = ? AND status = 'pending' LIMIT 1", actionHash)[0];
    if (open) return fromRow(open);
    const now = this.clock.now();
    const id = newId("apr");
    this.sql.exec(
      "INSERT INTO approvals (id, agent_id, action_hash, details, status, created_at, expires_at) VALUES (?,?,?,?, 'pending', ?, ?)",
      id,
      agentId,
      actionHash,
      JSON.stringify(details),
      now,
      now + ttlMs,
    );
    return this.get(id)!;
  }

  decide(actor: Actor, id: string, decision: "approve" | "reject"): Approval {
    const now = this.clock.now();
    assertFreshOwner(actor, now, this.cfg.stepUpWindowMs);
    const a = this.get(id);
    if (!a) throw new Forbidden("approval_not_found");
    if (a.status !== "pending") throw new Forbidden("approval_not_pending", `status=${a.status}`);
    this.sql.exec(
      "UPDATE approvals SET status = ?, decided_at = ?, decided_by = 'owner' WHERE id = ? AND status = 'pending'",
      decision === "approve" ? "approved" : "rejected",
      now,
      id,
    );
    return this.get(id)!;
  }

  /** An approved, unexpired, unconsumed approval for exactly this hash. */
  findUsable(actionHash: string): Approval | undefined {
    this.expireDue();
    const r = this.sql.exec("SELECT * FROM approvals WHERE action_hash = ? AND status = 'approved' LIMIT 1", actionHash)[0];
    return r ? fromRow(r) : undefined;
  }

  isRejected(actionHash: string): boolean {
    return this.sql.exec("SELECT 1 FROM approvals WHERE action_hash = ? AND status = 'rejected' LIMIT 1", actionHash).length > 0;
  }

  /** Atomic: true only for the one caller that turns approved → consumed. */
  consume(id: string): boolean {
    this.expireDue();
    return this.sql.exec("UPDATE approvals SET status = 'consumed' WHERE id = ? AND status = 'approved' RETURNING id", id).length === 1;
  }

  /** Withdraws one request that was not used yet (pending, or approved but not applied). */
  revoke(id: string): boolean {
    return this.sql.exec("UPDATE approvals SET status = 'revoked' WHERE id = ? AND status IN ('pending','approved') RETURNING id", id).length === 1;
  }

  /** §6: turning an agent off voids its open approvals; turning it back on does not restore them. */
  revokeForAgent(agentId: string): number {
    return this.sql.exec("UPDATE approvals SET status = 'revoked' WHERE agent_id = ? AND status IN ('pending','approved') RETURNING id", agentId).length;
  }
}
