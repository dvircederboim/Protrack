// §10 budgets: reserve the expected cost before a call, record the actual cost after,
// stop at the cap, warn early, never raise a limit automatically.
// reserve() checks and books every scope in one synchronous step, so parallel tasks
// cannot overshoot. On Cloudflare this runs inside one Durable Object, which handles one
// request at a time, giving the same guarantee.

import { jerusalemDay, jerusalemMonth } from "./hash";
import type { AlertSink, Clock } from "./types";

export interface Limits {
  daily: number;
  monthly: number;
}

export interface BudgetConfig {
  /** Fraction of a limit at which to warn (operational value, set by the owner: D-12). */
  warnAt: number;
}

interface Reservation {
  id: string;
  scopes: string[];
  amount: number;
  day: string;
  month: string;
  open: boolean;
}

export type ReserveResult = { ok: true; id: string } | { ok: false; scope: string; period: "daily" | "monthly" | "no_limit" };

export class BudgetLedger {
  private limits = new Map<string, Limits>();
  /** used[scope|period] = committed spend + open reservations */
  private used = new Map<string, number>();
  private spent = new Map<string, number>();
  private reservations = new Map<string, Reservation>();
  private warned = new Set<string>();
  private seq = 0;

  constructor(private clock: Clock, private alerts: AlertSink, private cfg: BudgetConfig) {}

  /** Owner sets limits through the API (owner-only check lives there). */
  setLimit(scope: string, limits: Limits) {
    this.limits.set(scope, limits);
  }

  getLimit(scope: string): Limits | undefined {
    return this.limits.get(scope);
  }

  private k(scope: string, period: string) {
    return `${scope}|${period}`;
  }

  usage(scope: string): { day: number; month: number; spentDay: number; spentMonth: number } {
    const t = this.clock.now();
    const d = jerusalemDay(t);
    const m = jerusalemMonth(t);
    return {
      day: this.used.get(this.k(scope, d)) ?? 0,
      month: this.used.get(this.k(scope, m)) ?? 0,
      spentDay: this.spent.get(this.k(scope, d)) ?? 0,
      spentMonth: this.spent.get(this.k(scope, m)) ?? 0,
    };
  }

  /** All-or-nothing across scopes. A scope without a limit is blocked (default deny). */
  reserve(scopes: string[], amount: number): ReserveResult {
    if (!(amount >= 0)) throw new Error("amount must be >= 0");
    const t = this.clock.now();
    const day = jerusalemDay(t);
    const month = jerusalemMonth(t);
    for (const s of scopes) {
      const lim = this.limits.get(s);
      if (!lim) return { ok: false, scope: s, period: "no_limit" };
      if ((this.used.get(this.k(s, day)) ?? 0) + amount > lim.daily) return { ok: false, scope: s, period: "daily" };
      if ((this.used.get(this.k(s, month)) ?? 0) + amount > lim.monthly) return { ok: false, scope: s, period: "monthly" };
    }
    for (const s of scopes) {
      this.add(this.used, this.k(s, day), amount);
      this.add(this.used, this.k(s, month), amount);
    }
    const id = `res_${++this.seq}`;
    this.reservations.set(id, { id, scopes, amount, day, month, open: true });
    this.checkWarn(scopes, day, month);
    return { ok: true, id };
  }

  /** Replace the reservation with the actual cost. Actual above the estimate is recorded, never hidden. */
  commit(id: string, actual: number) {
    const r = this.reservations.get(id);
    if (!r || !r.open) return;
    r.open = false;
    for (const s of r.scopes) {
      for (const p of [r.day, r.month]) {
        this.add(this.used, this.k(s, p), actual - r.amount);
        this.add(this.spent, this.k(s, p), actual);
      }
    }
    if (actual > r.amount) {
      this.alerts.notify({
        kind: "budget_warning",
        severity: "warning",
        message: `עלות בפועל ${actual} גבוהה מההערכה ${r.amount}`,
        ref: id,
        at: this.clock.now(),
      });
    }
    this.checkWarn(r.scopes, r.day, r.month);
  }

  release(id: string) {
    const r = this.reservations.get(id);
    if (!r || !r.open) return;
    r.open = false;
    for (const s of r.scopes) for (const p of [r.day, r.month]) this.add(this.used, this.k(s, p), -r.amount);
  }

  private add(m: Map<string, number>, key: string, v: number) {
    m.set(key, (m.get(key) ?? 0) + v);
  }

  private checkWarn(scopes: string[], day: string, month: string) {
    for (const s of scopes) {
      const lim = this.limits.get(s);
      if (!lim) continue;
      for (const [p, cap] of [[day, lim.daily], [month, lim.monthly]] as const) {
        const key = this.k(s, p);
        if (cap > 0 && (this.used.get(key) ?? 0) >= cap * this.cfg.warnAt && !this.warned.has(key)) {
          this.warned.add(key);
          this.alerts.notify({
            kind: "budget_warning",
            severity: "warning",
            message: `תקציב ${s} הגיע ל-${Math.round(this.cfg.warnAt * 100)}% (${p})`,
            ref: s,
            at: this.clock.now(),
          });
        }
      }
    }
  }
}

/** Per-day counters for policy constraints such as maxPerDay. Same reserve/refund pattern. */
export class RateCounter {
  private counts = new Map<string, number>();
  constructor(private clock: Clock) {}

  tryTake(key: string, max: number): string | null {
    const k = `${key}|${jerusalemDay(this.clock.now())}`;
    const n = this.counts.get(k) ?? 0;
    if (n >= max) return null;
    this.counts.set(k, n + 1);
    return k;
  }

  refund(token: string) {
    this.counts.set(token, Math.max(0, (this.counts.get(token) ?? 1) - 1));
  }
}
