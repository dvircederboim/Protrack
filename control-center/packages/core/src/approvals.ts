// §6 approvals. An approval is bound to the SHA-256 of the exact action (action_hash):
// any material change produces a different hash, so the old approval no longer matches.
// One-time: consumed on use. Expired, rejected, revoked or consumed approvals never match.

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
  /** How long the owner has a passkey step-up before deciding again (D-03). */
  stepUpWindowMs: number;
}

export function assertFreshOwner(actor: Actor, now: number, windowMs: number): void {
  if (actor.kind !== "owner") throw new Forbidden("owner_only", "רק הבעלים רשאי לבצע פעולה זו");
  if (actor.stepUpAt === undefined || now - actor.stepUpAt > windowMs || actor.stepUpAt > now) {
    throw new Forbidden("step_up_required", "נדרש אימות Passkey מחדש");
  }
}

export class ApprovalStore {
  private items = new Map<string, Approval>();
  private seq = 0;

  constructor(private clock: Clock, private cfg: ApprovalConfig) {}

  private refresh(a: Approval): Approval {
    if ((a.status === "pending" || a.status === "approved") && this.clock.now() >= a.expiresAt) {
      a.status = "expired";
    }
    return a;
  }

  get(id: string): Approval | undefined {
    const a = this.items.get(id);
    return a ? { ...this.refresh(a) } : undefined;
  }

  list(): Approval[] {
    return [...this.items.values()].map((a) => ({ ...this.refresh(a) }));
  }

  /** Returns the open pending request for this hash, or creates one. */
  request(agentId: string, actionHash: string, details: ApprovalDetails, ttlMs: number): Approval {
    for (const a of this.items.values()) {
      if (a.actionHash === actionHash && this.refresh(a).status === "pending") return { ...a };
    }
    const now = this.clock.now();
    const a: Approval = {
      id: `apr_${++this.seq}`,
      agentId,
      actionHash,
      details,
      status: "pending",
      createdAt: now,
      expiresAt: now + ttlMs,
    };
    this.items.set(a.id, a);
    return { ...a };
  }

  decide(actor: Actor, id: string, decision: "approve" | "reject"): Approval {
    const now = this.clock.now();
    assertFreshOwner(actor, now, this.cfg.stepUpWindowMs);
    const a = this.items.get(id);
    if (!a) throw new Forbidden("approval_not_found");
    if (this.refresh(a).status !== "pending") throw new Forbidden("approval_not_pending", `status=${a.status}`);
    a.status = decision === "approve" ? "approved" : "rejected";
    a.decidedAt = now;
    a.decidedBy = "owner";
    return { ...a };
  }

  /** An approved, unexpired, unconsumed approval for exactly this hash. */
  findUsable(actionHash: string): Approval | undefined {
    for (const a of this.items.values()) {
      if (a.actionHash === actionHash && this.refresh(a).status === "approved") return { ...a };
    }
    return undefined;
  }

  isRejected(actionHash: string): boolean {
    for (const a of this.items.values()) if (a.actionHash === actionHash && a.status === "rejected") return true;
    return false;
  }

  /** Atomic: true only for the one caller that turns approved → consumed. */
  consume(id: string): boolean {
    const a = this.items.get(id);
    if (!a || this.refresh(a).status !== "approved") return false;
    a.status = "consumed";
    return true;
  }

  /** §6: turning an agent off voids its open approvals; turning it back on does not restore them. */
  revokeForAgent(agentId: string): number {
    let n = 0;
    for (const a of this.items.values()) {
      if (a.agentId === agentId && (a.status === "pending" || a.status === "approved")) {
        a.status = "revoked";
        n++;
      }
    }
    return n;
  }
}
