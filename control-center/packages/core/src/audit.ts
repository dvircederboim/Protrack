// §10 audit log: append-only, hash-chained, no secrets.
// The interface has no update or delete. On D1 the app role gets INSERT/SELECT only.

import { canonicalJson, sha256Hex } from "./hash";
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

export class AuditLog {
  // Private: nothing outside this class can rewrite history. Tests reach it only to prove
  // that tampering is detected.
  private events: AuditEvent[] = [];
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private clock: Clock) {}

  /** Appends are serialized so seq and prevHash stay consistent under concurrency. */
  append(input: AuditInput): Promise<AuditEvent> {
    const p = this.tail.then(async () => {
      const prev = this.events[this.events.length - 1];
      const partial: Omit<AuditEvent, "hash"> = {
        ...input,
        detail: input.detail ? (redact(input.detail) as Record<string, unknown>) : undefined,
        seq: this.events.length + 1,
        ts: this.clock.now(),
        prevHash: prev ? prev.hash : GENESIS,
      };
      const hash = await sha256Hex(partial.prevHash + body(partial));
      const ev = Object.freeze({ ...partial, hash }) as AuditEvent;
      this.events.push(ev);
      return ev;
    });
    this.tail = p.catch(() => undefined);
    return p;
  }

  list(): readonly AuditEvent[] {
    return this.events.slice();
  }

  /** Recomputes the chain. Returns the first broken seq, or null if intact. */
  async verify(): Promise<number | null> {
    let prev = GENESIS;
    for (const e of this.events) {
      const { hash, ...rest } = e;
      if (rest.prevHash !== prev) return e.seq;
      if ((await sha256Hex(prev + body(rest))) !== hash) return e.seq;
      prev = hash;
    }
    return null;
  }

  /** Test-only hook to simulate someone editing the stored rows directly. */
  __unsafeRawRows(): AuditEvent[] {
    return this.events;
  }
}
