// §10, §15.3: one idempotency key → at most one execution.
// The record is marked "dispatched" BEFORE an external call. If the process dies after
// that point, nobody knows whether the action happened, so recovery marks it "unknown"
// and escalates instead of retrying.

import type { Sql, SqlValue } from "./sql";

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

function fromRow(r: Record<string, SqlValue>): IdemRecord {
  return {
    key: String(r.key),
    actionHash: String(r.action_hash),
    agentId: String(r.agent_id),
    status: r.status as IdemStatus,
    reservationId: r.reservation_id === null ? undefined : String(r.reservation_id),
    estimatedCost: Number(r.estimated_cost),
    output: r.output === null ? undefined : JSON.parse(String(r.output)),
    error: r.error === null ? undefined : String(r.error),
  };
}

const COLS: Record<string, string> = { status: "status", reservationId: "reservation_id", output: "output", error: "error" };

export class IdempotencyStore {
  constructor(private sql: Sql) {}

  /** Atomic check-and-set: one transaction, no await. */
  claim(key: string, actionHash: string, agentId: string, estimatedCost: number): ClaimResult {
    return this.sql.transaction((): ClaimResult => {
      const r = this.get(key);
      if (r && r.status !== "failed_transient") return { claimed: false, record: r };
      this.sql.exec(
        "INSERT INTO idempotency (key, action_hash, agent_id, status, estimated_cost) VALUES (?,?,?, 'in_progress', ?) ON CONFLICT(key) DO UPDATE SET action_hash = excluded.action_hash, agent_id = excluded.agent_id, status = 'in_progress', estimated_cost = excluded.estimated_cost, reservation_id = NULL, output = NULL, error = NULL",
        key,
        actionHash,
        agentId,
        estimatedCost,
      );
      return { claimed: true };
    });
  }

  /** Undo a claim when the gate stops before sending anything. */
  release(key: string) {
    this.sql.exec("DELETE FROM idempotency WHERE key = ? AND status = 'in_progress'", key);
  }

  update(key: string, patch: Partial<Pick<IdemRecord, "status" | "reservationId" | "output" | "error">>) {
    for (const [k, v] of Object.entries(patch)) {
      const col = COLS[k];
      if (!col) continue;
      const val = k === "output" ? (v === undefined ? null : JSON.stringify(v)) : ((v as SqlValue) ?? null);
      this.sql.exec(`UPDATE idempotency SET ${col} = ? WHERE key = ?`, val, key);
    }
  }

  get(key: string): IdemRecord | undefined {
    const r = this.sql.exec("SELECT * FROM idempotency WHERE key = ?", key)[0];
    return r ? fromRow(r) : undefined;
  }

  list(): IdemRecord[] {
    return this.sql.exec("SELECT * FROM idempotency").map(fromRow);
  }
}
