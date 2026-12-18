import type { Sql } from "./sql";
import type { Alert, AlertSink } from "./types";

/** Alerts persisted in SQL, newest first when listed. */
export class SqlAlerts implements AlertSink {
  constructor(private sql: Sql) {}
  notify(a: Alert) {
    this.sql.exec("INSERT INTO alerts (kind, severity, message, ref, at) VALUES (?,?,?,?,?)", a.kind, a.severity, a.message, a.ref ?? null, a.at);
  }
  list(limit = 50): Alert[] {
    return this.sql
      .exec<{ kind: Alert["kind"]; severity: Alert["severity"]; message: string; ref: string | null; at: number }>("SELECT kind, severity, message, ref, at FROM alerts ORDER BY id DESC LIMIT ?", limit)
      .map((r) => ({ kind: r.kind, severity: r.severity, message: String(r.message), ref: r.ref ?? undefined, at: Number(r.at) }));
  }
  /** Oldest first, like the old in-memory list (used by tests). */
  get items(): Alert[] {
    return this.list(100000).reverse();
  }
}
