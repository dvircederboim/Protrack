// Test fixtures. All numbers here are test values, not proposed operational values.

import { createCore, FakeClock, type CoreOptions, MockAdapter, type ActionRequest, type Actor, type Env, type Policy } from "../packages/core/src/index";
import { nodeSql } from "../packages/core/src/sql-node";

export const HOUR = 3_600_000;
export const MIN = 60_000;

export function setup(env: Env = "test", extra: Partial<CoreOptions> = {}) {
  const clock = new FakeClock();
  const sql = nodeSql();
  const core = createCore({
    sql,
    env,
    clock,
    stepUpWindowMs: 5 * MIN,
    actionApprovalTtlMs: 24 * HOUR,
    changeApprovalTtlMs: 24 * HOUR,
    budgetWarnAt: 0.8,
    ...extra,
  });
  const owner = (): Actor => ({ kind: "owner", stepUpAt: clock.now() });
  const mocks = {
    model: new MockAdapter("model", true, () => ({ output: { text: "טיוטה" }, actualCost: 0 })),
    social: new MockAdapter("social", true),
    message: new MockAdapter("message", true),
    payment: new MockAdapter("payment", true),
    code: new MockAdapter("code", true),
    memory: new MockAdapter("memory", false, (r) => ({ output: { read: r.target }, actualCost: 0 })),
    report: new MockAdapter("report", false),
  };
  for (const m of Object.values(mocks)) core.adapters.register(m);
  return { clock, core, owner, mocks, sql };
}

let n = 0;
export function req(p: Partial<ActionRequest> & { agentId: string; action: string }): ActionRequest {
  n++;
  return {
    taskId: p.taskId ?? `task_${n}`,
    target: "default",
    params: {},
    space: "business",
    estimatedCost: 1,
    idempotencyKey: p.idempotencyKey ?? `idem_${n}`,
    ...p,
  };
}

/** Create a department + agent and give it `policy` through the proper approval flow. */
export async function agentWithPolicy(
  t: ReturnType<typeof setup>,
  id: string,
  policy: Policy,
  opts: { mode?: "simulation" | "active"; budget?: { daily: number; monthly: number }; pilot?: boolean } = {},
) {
  const { core, owner } = t;
  if (!core.agents.department("ops")) {
    await core.agents.createDepartment(owner(), { id: "ops", name: "תפעול", budget: { daily: 1000, monthly: 10000 } });
    core.budget.setLimit("system", { daily: 1000, monthly: 10000 });
  }
  await core.agents.createAgent(owner(), {
    id,
    role: id,
    departmentId: "ops",
    pilot: opts.pilot ?? true,
    config: { prompt: "הנחיות", model: "fake-model", budget: opts.budget ?? { daily: 100, monthly: 1000 } },
  });
  const change = { type: "policy" as const, agentId: id, baseVersion: 1, policy, reason: "בדיקה" };
  const ap = await core.agents.requestChange(owner(), change);
  core.approvals.decide(owner(), ap.id, "approve");
  await core.agents.applyChange(owner(), ap.id, change);
  await core.agents.setMode(owner(), id, "simulation");
  if (opts.mode === "active") {
    const a = core.agents.get(id)!;
    const version = core.agents.current(a).version;
    core.agents.recordSimulationPassed({ kind: "system", name: "sim" }, id, version);
    const act = { type: "activate" as const, agentId: id, baseVersion: version };
    const ap2 = await core.agents.requestChange(owner(), act);
    core.approvals.decide(owner(), ap2.id, "approve");
    await core.agents.applyChange(owner(), ap2.id, act);
  }
  return core.agents.get(id)!;
}

export const P = {
  social: { rules: [{ action: "social.publish", decision: "approval" }, { action: "model.generate", decision: "allow" }], denied: [], spaces: ["business"] } as Policy,
  model: { rules: [{ action: "model.generate", decision: "allow" }], denied: [], spaces: ["business"] } as Policy,
};
