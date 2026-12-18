// §10, §15.3: one idempotency key → at most one execution.
// The record is marked "dispatched" BEFORE an external call. If the process dies after
// that point, nobody knows whether the action happened, so recovery marks it "unknown"
// and escalates instead of retrying.

export type IdemStatus =
  | "in_progress" // claimed, nothing sent yet
  | "dispatched" // sent to the adapter, no outcome recorded yet
  | "succeeded"
  | "failed_transient" // definitely not performed; may be claimed again
  | "failed_permanent"
  | "unknown";

export interface IdemRecord {
  key: string;
  actionHash: string;
  agentId: string;
  status: IdemStatus;
  reservationId?: string;
  estimatedCost: number;
  output?: unknown;
  error?: string;
}

export type ClaimResult = { claimed: true } | { claimed: false; record: IdemRecord };

export class IdempotencyStore {
  private items = new Map<string, IdemRecord>();

  /** Atomic check-and-set (no await inside). On D1: INSERT … ON CONFLICT DO NOTHING. */
  claim(key: string, actionHash: string, agentId: string, estimatedCost: number): ClaimResult {
    const r = this.items.get(key);
    if (r && r.status !== "failed_transient") return { claimed: false, record: { ...r } };
    this.items.set(key, { key, actionHash, agentId, status: "in_progress", estimatedCost });
    return { claimed: true };
  }

  /** Undo a claim when the gate stops before sending anything. */
  release(key: string) {
    const r = this.items.get(key);
    if (r && r.status === "in_progress") this.items.delete(key);
  }

  update(key: string, patch: Partial<IdemRecord>) {
    const r = this.items.get(key);
    if (r) Object.assign(r, patch);
  }

  get(key: string): IdemRecord | undefined {
    const r = this.items.get(key);
    return r ? { ...r } : undefined;
  }

  list(): IdemRecord[] {
    return [...this.items.values()].map((r) => ({ ...r }));
  }
}
