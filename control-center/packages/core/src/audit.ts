// §10 audit log: append-only, hash-chained, no secrets.
// The class offers no update or delete. Rows edited or removed directly in the
// database are detected by verify().

import { canonicalJson, sha256Hex } from "./hash";
import type { Sql, SqlValue } from "./sql";
import type { Clock } from "./types";

export interface AuditInput {
  actor: string;
  action: string;
  target: string;
  result: string;
  correlationId?: string;
  actionHash?: string;
  detail?: Record<string, unknown>;
}

export interface AuditEvent extends AuditInput {
  seq: number;
  ts: number;
  prevHash: string;
  hash: string;
}

const SECRET_KEY = /(secret|token|password|passwd|api[_-]?key|authorization|cookie|credential)/i;

/** Drops values under secret-looking keys, recursively. */
export function redact(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redact);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) out[k] = SECRET_KEY.test(k) ? "[REDACTED]" : redact(val);
    return out;
  }
  return v;
}

const GENESIS = "0".repeat(64);

function body(e: Omit<AuditEvent, "hash">) {
  return canonicalJson(e);
}

function fromRow(r: Record<string, SqlValue>): AuditEvent {
  const e: AuditEvent = {
    seq: Number(r.seq),
    ts: Number(r.ts),
    actor: String(r.actor),
    action: String(r.action),
    target: String(r.target),
    result: String(r.result),
    correlationId: r.correlation_id === null ? undefined : String(r.correlation_id),
    actionHash: r.action_hash === null ? undefined : String(r.action_hash),
    detail: r.detail === null ? undefined : JSON.parse(String(r.detail)),
    prevHash: String(r.prev_hash),
    hash: String(r.hash),
  };
  return Object.freeze(e);
}

export class AuditLog {
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private sql: Sql, private clock: Clock) {}

  /** Appends are serialized so seq and prevHash stay consistent under concurrency. */
  append(input: AuditInput): Promise<AuditEvent> {
    const p = this.tail.then(async () => {
      const prev = this.sql.exec<{ seq: number; hash: string }>("SELECT seq, hash FROM audit ORDER BY seq DESC LIMIT 1")[0];
      const partial: Omit<AuditEvent, "hash"> = {
        ...input,
        detail: input.detail ? (redact(input.detail) as Record<string, unknown>) : undefined,
        seq: prev ? Number(prev.seq) + 1 : 1,
        ts: this.clock.now(),
        prevHash: prev ? String(prev.hash) : GENESIS,
      };
      const hash = await sha256Hex(partial.prevHash + body(partial));
      this.sql.exec(
        "INSERT INTO audit (seq, ts, actor, action, target, result, correlation_id, action_hash, detail, prev_hash, hash) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        partial.seq,
        partial.ts,
        partial.actor,
        partial.action,
        partial.target,
        partial.result,
        partial.correlationId ?? null,
        partial.actionHash ?? null,
        partial.detail ? JSON.stringify(partial.detail) : null,
        partial.prevHash,
        hash,
      );
      return Object.freeze({ ...partial, hash }) as AuditEvent;
    });
    this.tail = p.catch(() => undefined);
    return p;
  }

  list(limit?: number): AuditEvent[] {
    const rows = limit
      ? this.sql.exec("SELECT * FROM (SELECT * FROM audit ORDER BY seq DESC LIMIT ?) ORDER BY seq", limit)
      : this.sql.exec("SELECT * FROM audit ORDER BY seq");
    return rows.map(fromRow);
  }

  /** Events after a given seq, oldest first (for the live feed). */
  since(seq: number, limit = 100): AuditEvent[] {
    return this.sql.exec("SELECT * FROM audit WHERE seq > ? ORDER BY seq LIMIT ?", seq, limit).map(fromRow);
  }

  count(): number {
    return Number(this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM audit")[0]?.n ?? 0);
  }

  /** Recomputes the chain. Returns the first broken seq, or null if intact. */
  async verify(): Promise<number | null> {
    let prev = GENESIS;
    let expectSeq = 1;
    for (const e of this.list()) {
      const { hash, ...rest } = e;
      if (e.seq !== expectSeq) return expectSeq; // a row was deleted
      if (rest.prevHash !== prev) return e.seq;
      if ((await sha256Hex(prev + body(rest))) !== hash) return e.seq;
      prev = hash;
      expectSeq++;
    }
    return null;
  }
}
