// §10 budgets: reserve the expected cost before a call, record the actual cost after,
// stop at the cap, warn early, never raise a limit automatically.
// reserve() checks and books every scope in one synchronous transaction, so parallel
// tasks cannot overshoot.

import { jerusalemDay, jerusalemMonth } from "./hash";
import { newId, type Sql } from "./sql";
import type { AlertSink, Clock } from "./types";

export interface Limits {
  daily: number;
  monthly: number;
}

export interface BudgetConfig {
  /** Fraction of a limit at which to warn (operational value, set by the owner: D-12). */
  warnAt: number;
}

export type ReserveResult = { ok: true; id: string } | { ok: false; scope: string; period: "daily" | "monthly" | "no_limit" };

export class BudgetLedger {
  constructor(private sql: Sql, private clock: Clock, private alerts: AlertSink, private cfg: BudgetConfig) {}

  /** Owner sets limits through the API (owner-only check lives there). */
  setLimit(scope: string, limits: Limits) {
    this.sql.exec("INSERT INTO budget_limits (scope, daily, monthly) VALUES (?,?,?) ON CONFLICT(scope) DO UPDATE SET daily = excluded.daily, monthly = excluded.monthly", scope, limits.daily, limits.monthly);
  }

  getLimit(scope: string): Limits | undefined {
    const r = this.sql.exec<{ daily: number; monthly: number }>("SELECT daily, monthly FROM budget_limits WHERE scope = ?", scope)[0];
    return r ? { daily: Number(r.daily), monthly: Number(r.monthly) } : undefined;
  }

  private row(scope: string, period: string) {
    const r = this.sql.exec<{ used: number; spent: number }>("SELECT used, spent FROM budget_usage WHERE scope = ? AND period = ?", scope, period)[0];
    return { used: Number(r?.used ?? 0), spent: Number(r?.spent ?? 0) };
  }

  private add(scope: string, period: string, used: number, spent: number) {
    this.sql.exec(
      "INSERT INTO budget_usage (scope, period, used, spent) VALUES (?,?,?,?) ON CONFLICT(scope, period) DO UPDATE SET used = used + excluded.used, spent = spent + excluded.spent",
      scope,
      period,
      used,
      spent,
    );
  }

  usage(scope: string): { day: number; month: number; spentDay: number; spentMonth: number } {
    const t = this.clock.now();
    const d = this.row(scope, jerusalemDay(t));
    const m = this.row(scope, jerusalemMonth(t));
    return { day: d.used, month: m.used, spentDay: d.spent, spentMonth: m.spent };
  }

  /** All-or-nothing across scopes. A scope without a limit is blocked (default deny). */
  reserve(scopes: string[], amount: number): ReserveResult {
    if (!(amount >= 0)) throw new Error("amount must be >= 0");
    const t = this.clock.now();
    const day = jerusalemDay(t);
    const month = jerusalemMonth(t);
    const res = this.sql.transaction((): ReserveResult => {
      for (const s of scopes) {
        const lim = this.getLimit(s);
        if (!lim) return { ok: false, scope: s, period: "no_limit" };
        if (this.row(s, day).used + amount > lim.daily) return { ok: false, scope: s, period: "daily" };
        if (this.row(s, month).used + amount > lim.monthly) return { ok: false, scope: s, period: "monthly" };
      }
      for (const s of scopes) {
        this.add(s, day, amount, 0);
        this.add(s, month, amount, 0);
      }
      const id = newId("res");
      this.sql.exec("INSERT INTO reservations (id, scopes, amount, day, month, open) VALUES (?,?,?,?,?,1)", id, JSON.stringify(scopes), amount, day, month);
      return { ok: true, id };
    });
    if (res.ok) this.checkWarn(scopes, day, month);
    return res;
  }

  private take(id: string) {
    return this.sql.transaction(() => {
      const r = this.sql.exec<{ scopes: string; amount: number; day: string; month: string }>(
        "UPDATE reservations SET open = 0 WHERE id = ? AND open = 1 RETURNING scopes, amount, day, month",
        id,
      )[0];
      return r ? { scopes: JSON.parse(String(r.scopes)) as string[], amount: Number(r.amount), day: String(r.day), month: String(r.month) } : undefined;
    });
  }

  /** Replace the reservation with the actual cost. Actual above the estimate is recorded, never hidden. */
  commit(id: string, actual: number) {
    const r = this.take(id);
    if (!r) return;
    for (const s of r.scopes) for (const p of [r.day, r.month]) this.add(s, p, actual - r.amount, actual);
    if (actual > r.amount) {
      this.alerts.notify({ kind: "budget_warning", severity: "warning", message: `עלות בפועל ${actual} גבוהה מההערכה ${r.amount}`, ref: id, at: this.clock.now() });
    }
    this.checkWarn(r.scopes, r.day, r.month);
  }

  release(id: string) {
    const r = this.take(id);
    if (!r) return;
    for (const s of r.scopes) for (const p of [r.day, r.month]) this.add(s, p, -r.amount, 0);
  }

  private checkWarn(scopes: string[], day: string, month: string) {
    for (const s of scopes) {
      const lim = this.getLimit(s);
      if (!lim) continue;
      for (const [p, cap] of [[day, lim.daily], [month, lim.monthly]] as const) {
        const key = `${s}|${p}`;
        if (cap > 0 && this.row(s, p).used >= cap * this.cfg.warnAt) {
          if (this.sql.exec("INSERT INTO budget_warned (key) VALUES (?) ON CONFLICT(key) DO NOTHING RETURNING key", key).length) {
            this.alerts.notify({ kind: "budget_warning", severity: "warning", message: `תקציב ${s} הגיע ל-${Math.round(this.cfg.warnAt * 100)}% (${p})`, ref: s, at: this.clock.now() });
          }
        }
      }
    }
  }
}

/** Per-day counters for policy constraints such as maxPerDay. Same reserve/refund pattern. */
export class RateCounter {
  constructor(private sql: Sql, private clock: Clock) {}

  tryTake(key: string, max: number): string | null {
    const k = `${key}|${jerusalemDay(this.clock.now())}`;
    return this.sql.transaction(() => {
      const n = Number(this.sql.exec<{ n: number }>("SELECT n FROM rate_counts WHERE key = ?", k)[0]?.n ?? 0);
      if (n >= max) return null;
      this.sql.exec("INSERT INTO rate_counts (key, n) VALUES (?, 1) ON CONFLICT(key) DO UPDATE SET n = n + 1", k);
      return k;
    });
  }

  refund(token: string) {
    this.sql.exec("UPDATE rate_counts SET n = MAX(0, n - 1) WHERE key = ?", token);
  }
}
