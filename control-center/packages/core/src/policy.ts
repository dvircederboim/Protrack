// Default deny. A policy can only allow what it lists; denied always wins.
// §6: code, deploy, payments, permission changes and access to personal/customer data
// always need a dedicated approval, whatever the policy says.

import type { ActionRequest, ActionRule, BlockReason, Decision, Policy } from "./types";

export const ALWAYS_APPROVAL_PREFIXES = ["code", "deploy", "payment", "permissions", "agent", "policy"] as const;
export const SENSITIVE_SPACES = ["personal", "customers"] as const;

export const EMPTY_POLICY: Policy = { rules: [], denied: [], spaces: [] };

export function prefixOf(action: string): string {
  return action.split(".")[0] ?? action;
}

function isDenied(policy: Policy, action: string): boolean {
  return policy.denied.includes(action) || policy.denied.includes(prefixOf(action) + ".*");
}

export type PolicyEval =
  | { ok: true; rule: ActionRule; decision: Decision }
  | { ok: false; reason: Extract<BlockReason, "policy_denied" | "not_allowed" | "space_denied" | "target_not_allowed"> };

export function evaluatePolicy(policy: Policy, req: ActionRequest): PolicyEval {
  if (isDenied(policy, req.action)) return { ok: false, reason: "policy_denied" };
  if (!policy.spaces.includes(req.space)) return { ok: false, reason: "space_denied" };
  const rule = policy.rules.find((r) => r.action === req.action);
  if (!rule) return { ok: false, reason: "not_allowed" };
  if (rule.constraints?.targets && !rule.constraints.targets.includes(req.target)) {
    return { ok: false, reason: "target_not_allowed" };
  }
  const forced =
    (ALWAYS_APPROVAL_PREFIXES as readonly string[]).includes(prefixOf(req.action)) ||
    (SENSITIVE_SPACES as readonly string[]).includes(req.space);
  return { ok: true, rule, decision: forced ? "approval" : rule.decision };
}

/** Problems that make a policy invalid to save. */
export function validatePolicy(policy: Policy): string[] {
  const errs: string[] = [];
  const seen = new Set<string>();
  for (const r of policy.rules) {
    if (!/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/.test(r.action)) errs.push(`שם פעולה לא תקין: ${r.action}`);
    if (seen.has(r.action)) errs.push(`פעולה כפולה: ${r.action}`);
    seen.add(r.action);
    if ((ALWAYS_APPROVAL_PREFIXES as readonly string[]).includes(prefixOf(r.action)) && r.decision !== "approval") {
      errs.push(`${r.action} מחייבת אישור ייעודי ואינה יכולה להיות ${r.decision}`);
    }
    if (r.decision === "preapproved" && !r.constraints) {
      errs.push(`${r.action}: אישור מראש מחייב גבולות (יעדים או תקרה יומית)`);
    }
  }
  return errs;
}

const RANK: Record<Decision, number> = { allow: 0, preapproved: 1, approval: 2 };

/** True if `next` permits anything `prev` did not, or with fewer checks. */
export function expandsPermissions(prev: Policy, next: Policy): boolean {
  if (next.spaces.some((s) => !prev.spaces.includes(s))) return true;
  if (prev.denied.some((d) => !next.denied.includes(d))) return true;
  for (const r of next.rules) {
    const old = prev.rules.find((o) => o.action === r.action);
    if (!old) return true;
    if (RANK[r.decision] < RANK[old.decision]) return true;
    const ot = old.constraints?.targets;
    const nt = r.constraints?.targets;
    if (ot && (!nt || nt.some((t) => !ot.includes(t)))) return true;
    const om = old.constraints?.maxPerDay;
    const nm = r.constraints?.maxPerDay;
    if (om !== undefined && (nm === undefined || nm > om)) return true;
  }
  return false;
}

/**
 * §15.5: rolling back to an old version never brings back permissions that were removed
 * since. The result is what BOTH policies allow, with the stricter setting of each.
 */
export function intersectPolicies(a: Policy, b: Policy): Policy {
  const rules: ActionRule[] = [];
  for (const ra of a.rules) {
    const rb = b.rules.find((r) => r.action === ra.action);
    if (!rb) continue;
    const decision = RANK[ra.decision] >= RANK[rb.decision] ? ra.decision : rb.decision;
    const ta = ra.constraints?.targets;
    const tb = rb.constraints?.targets;
    const targets = ta && tb ? ta.filter((t) => tb.includes(t)) : (ta ?? tb);
    const ma = ra.constraints?.maxPerDay;
    const mb = rb.constraints?.maxPerDay;
    const maxPerDay = ma !== undefined && mb !== undefined ? Math.min(ma, mb) : (ma ?? mb);
    const constraints = targets || maxPerDay !== undefined ? { targets, maxPerDay } : undefined;
    rules.push({ action: ra.action, decision, constraints });
  }
  return {
    rules,
    denied: [...new Set([...a.denied, ...b.denied])],
    spaces: a.spaces.filter((s) => b.spaces.includes(s)),
  };
}
