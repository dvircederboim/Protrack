// Synchronous SQL interface. On Cloudflare it is the Durable Object's SQLite
// (ctx.storage.sql), whose API is synchronous; in tests it is node:sqlite.
// Synchronous calls keep each check-and-set (budget reserve, idempotency claim,
// approval consume) atomic: nothing else can run in between.

export type SqlValue = string | number | null;
export type Row = Record<string, SqlValue>;

export interface Sql {
  exec<T = Row>(query: string, ...params: SqlValue[]): T[];
  transaction<T>(fn: () => T): T;
}

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS departments (id TEXT PRIMARY KEY, name TEXT NOT NULL, manager_agent_id TEXT, daily REAL NOT NULL, monthly REAL NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, role TEXT NOT NULL, department_id TEXT NOT NULL, reports_to TEXT, depends_on TEXT NOT NULL, mode TEXT NOT NULL, lifecycle TEXT NOT NULL, pilot INTEGER NOT NULL, simulated_versions TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS agent_versions (agent_id TEXT NOT NULL, version INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (agent_id, version))`,
  `CREATE TABLE IF NOT EXISTS approvals (id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, action_hash TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, decided_at INTEGER, decided_by TEXT)`,
  `CREATE INDEX IF NOT EXISTS approvals_hash ON approvals (action_hash, status)`,
  `CREATE TABLE IF NOT EXISTS budget_limits (scope TEXT PRIMARY KEY, daily REAL NOT NULL, monthly REAL NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS budget_usage (scope TEXT NOT NULL, period TEXT NOT NULL, used REAL NOT NULL DEFAULT 0, spent REAL NOT NULL DEFAULT 0, PRIMARY KEY (scope, period))`,
  `CREATE TABLE IF NOT EXISTS reservations (id TEXT PRIMARY KEY, scopes TEXT NOT NULL, amount REAL NOT NULL, day TEXT NOT NULL, month TEXT NOT NULL, open INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS budget_warned (key TEXT PRIMARY KEY)`,
  `CREATE TABLE IF NOT EXISTS rate_counts (key TEXT PRIMARY KEY, n INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS idempotency (key TEXT PRIMARY KEY, action_hash TEXT NOT NULL, agent_id TEXT NOT NULL, status TEXT NOT NULL, reservation_id TEXT, estimated_cost REAL NOT NULL, output TEXT, error TEXT)`,
  `CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY, ts INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, result TEXT NOT NULL, correlation_id TEXT, action_hash TEXT, detail TEXT, prev_hash TEXT NOT NULL, hash TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, severity TEXT NOT NULL, message TEXT NOT NULL, ref TEXT, at INTEGER NOT NULL)`,
];

export function migrate(sql: Sql) {
  for (const s of SCHEMA) sql.exec(s);
}

export function newId(prefix: string): string {
  const b = new Uint8Array(9);
  crypto.getRandomValues(b);
  return prefix + "_" + [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export function j<T>(v: SqlValue | undefined): T {
  return (v === null || v === undefined ? undefined : JSON.parse(String(v))) as T;
}
