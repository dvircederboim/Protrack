// Acceptance tests for agents, versions, audit log and environment separation.

import { describe, expect, it } from "vitest";
import { canTransition, transition, type Policy } from "../../packages/core/src/index";
import { agentWithPolicy, HOUR, P, req, setup } from "../helpers";

const cfg = { prompt: "הנחיות", model: "fake-model", budget: { daily: 10, monthly: 100 } };

describe("AT-19 new department and agent without code changes; stays off until approved", () => {
  it("a new agent is a draft, off, with no permissions", async () => {
    const t = setup();
    await t.core.agents.createDepartment(t.owner(), { id: "content", name: "תוכן", budget: { daily: 50, monthly: 500 } });
    const a = await t.core.agents.createAgent(t.owner(), { id: "writer", role: "כותב תסריטים", departmentId: "content", config: cfg });
    expect(a.mode).toBe("off");
    expect(a.lifecycle).toBe("draft");
    expect(t.core.agents.current(a).policy).toEqual({ rules: [], denied: [], spaces: [] });
    t.core.budget.setLimit("system", { daily: 100, monthly: 1000 });
    expect(await t.core.gate.execute(req({ agentId: "writer", action: "model.generate" }))).toMatchObject({ reason: "agent_off" });
  });

  it("widening permissions without an approval fails on the server", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.model);
    const wider: Policy = { ...P.social };
    const change = { type: "policy" as const, agentId: "mkt", baseVersion: 2, policy: wider, reason: "פרסום" };
    // no approval at all
    await expect(t.core.agents.applyChange(t.owner(), "apr_999", change)).rejects.toThrow("no_matching_approval");
    // approval for a different change does not count
    const ap = await t.core.agents.requestChange(t.owner(), change);
    t.core.approvals.decide(t.owner(), ap.id, "approve");
    const sneaky = { ...change, policy: { ...wider, spaces: ["business", "customers"] } as Policy };
    await expect(t.core.agents.applyChange(t.owner(), ap.id, sneaky)).rejects.toThrow("no_matching_approval");
    // the agent itself cannot apply it
    await expect(t.core.agents.applyChange({ kind: "agent", agentId: "mkt" }, ap.id, change)).rejects.toThrow("owner_only");
    expect(t.core.agents.current(t.core.agents.get("mkt")!).policy).toEqual(P.model);
    // the real change, approved, applies once
    await t.core.agents.applyChange(t.owner(), ap.id, change);
    expect(t.core.agents.current(t.core.agents.get("mkt")!).policy).toEqual(wider);
  });

  it("an agent cannot create, configure or switch on another agent", async () => {
    const t = setup();
    await agentWithPolicy(t, "mgr", P.model);
    const bot = { kind: "agent" as const, agentId: "mgr" };
    await expect(t.core.agents.createAgent(bot, { id: "x", role: "x", departmentId: "ops", config: cfg })).rejects.toThrow("agent_cannot_create_agent");
    await expect(t.core.agents.updateConfig(bot, "mgr", { model: "other" }, "x")).rejects.toThrow("agent_cannot_change_config");
    await expect(t.core.agents.setMode(bot, "mgr", "simulation")).rejects.toThrow("agent_cannot_change_mode");
    expect(t.core.audit.list().some((e) => e.result === "blocked:agent_cannot_create_agent")).toBe(true);
  });

  it("activation needs validation, a passed simulation of this version and an owner approval", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.model);
    const v = t.core.agents.current(t.core.agents.get("mkt")!).version;
    const act = { type: "activate" as const, agentId: "mkt", baseVersion: v };
    const ap = await t.core.agents.requestChange(t.owner(), act);
    t.core.approvals.decide(t.owner(), ap.id, "approve");
    await expect(t.core.agents.applyChange(t.owner(), ap.id, act)).rejects.toThrow("simulation_required");
    t.core.agents.recordSimulationPassed({ kind: "system", name: "sim" }, "mkt", v);
    await t.core.agents.applyChange(t.owner(), ap.id, act);
    expect(t.core.agents.get("mkt")!.mode).toBe("active");
  });

  it("circular dependencies and department over-budget are refused", async () => {
    const t = setup();
    await t.core.agents.createDepartment(t.owner(), { id: "d", name: "ד", budget: { daily: 15, monthly: 150 } });
    await t.core.agents.createAgent(t.owner(), { id: "a", role: "a", departmentId: "d", config: cfg });
    await t.core.agents.createAgent(t.owner(), { id: "b", role: "b", departmentId: "d", dependsOn: ["a"], config: { ...cfg, budget: { daily: 5, monthly: 50 } } });
    await expect(t.core.agents.setRelations(t.owner(), "a", { dependsOn: ["b"] })).rejects.toThrow("circular_dependency");
    await expect(t.core.agents.createAgent(t.owner(), { id: "c", role: "c", departmentId: "d", config: cfg })).rejects.toThrow("department_budget_exceeded");
  });

  it("clone copies settings but not permissions", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.social);
    const c = await t.core.agents.cloneAgent(t.owner(), "mkt", { id: "mkt2", role: "שיווק 2" });
    expect(c.mode).toBe("off");
    expect(t.core.agents.current(c).policy.rules).toHaveLength(0);
    expect(t.core.agents.current(c).prompt).toBe("הנחיות");
  });

  it("every edit is a new version; history is kept", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.model);
    await t.core.agents.updateConfig(t.owner(), "mkt", { prompt: "חדש" }, "שיפור");
    const a = t.core.agents.get("mkt")!;
    expect(a.versions.map((v) => v.version)).toEqual([1, 2, 3]);
    expect(a.versions[0]!.prompt).toBe("הנחיות");
    expect(a.versions[2]).toMatchObject({ prompt: "חדש", reason: "שיפור", createdBy: "owner" });
  });
});

describe("AT-20 only pilot agents run; the rest make no model calls", () => {
  it("non-pilot agents stay off and cannot call a model", async () => {
    const t = setup();
    for (const id of ["manager", "marketing", "site", "bugs"]) await agentWithPolicy(t, id, P.model, { mode: "active" });
    await t.core.agents.createAgent(t.owner(), { id: "finance", role: "כספים", departmentId: "ops", pilot: false, config: cfg });
    for (const id of ["manager", "marketing", "site", "bugs", "finance"]) await t.core.gate.execute(req({ agentId: id, action: "model.generate" }));
    expect(new Set(t.mocks.model.calls.map((c) => c.agentId))).toEqual(new Set(["manager", "marketing", "site", "bugs"]));
  });
});

describe("AT-16 / AT-25 policy changes need approval; rollback never restores removed permissions", () => {
  it("rollback to an old version keeps today's narrower permissions", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.social); // v2: social.publish + model.generate
    const narrower: Policy = P.model;
    const c1 = { type: "policy" as const, agentId: "mkt", baseVersion: 2, policy: narrower, reason: "צמצום" };
    const ap1 = await t.core.agents.requestChange(t.owner(), c1);
    t.core.approvals.decide(t.owner(), ap1.id, "approve");
    await t.core.agents.applyChange(t.owner(), ap1.id, c1); // v3: model only
    const rb = { type: "rollback" as const, agentId: "mkt", baseVersion: 3, toVersion: 2, reason: "חזרה" };
    await expect(t.core.agents.applyChange(t.owner(), "nope", rb)).rejects.toThrow("no_matching_approval");
    const ap2 = await t.core.agents.requestChange(t.owner(), rb);
    t.core.approvals.decide(t.owner(), ap2.id, "approve");
    const a = await t.core.agents.applyChange(t.owner(), ap2.id, rb);
    const v4 = t.core.agents.current(a);
    expect(v4.version).toBe(4);
    expect(v4.policy.rules.map((r) => r.action)).toEqual(["model.generate"]);
    expect(v4.reason).toContain("שחזור לגרסה 2");
  });

  it("an approval for a change requested against an old version cannot be applied after the agent changed", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.model);
    const change = { type: "policy" as const, agentId: "mkt", baseVersion: 2, policy: P.social, reason: "x" };
    const ap = await t.core.agents.requestChange(t.owner(), change);
    t.core.approvals.decide(t.owner(), ap.id, "approve");
    await t.core.agents.updateConfig(t.owner(), "mkt", { prompt: "y" }, "y");
    await expect(t.core.agents.applyChange(t.owner(), ap.id, change)).rejects.toThrow("stale_base_version");
  });
});

describe("AT-22 audit log is tamper-evident and holds no secrets", () => {
  it("detects an edited or deleted row, even when changed directly in the database", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.model, { mode: "active" });
    await t.core.gate.execute(req({ agentId: "mkt", action: "model.generate" }));
    expect(await t.core.audit.verify()).toBeNull();
    t.sql.exec("UPDATE audit SET result = 'ok-edited' WHERE seq = 4");
    expect(await t.core.audit.verify()).toBe(4);
    const t2 = setup();
    await agentWithPolicy(t2, "mkt", P.model);
    t2.sql.exec("DELETE FROM audit WHERE seq = 2");
    expect(await t2.core.audit.verify()).toBe(2);
  });

  it("rows are frozen and secrets are redacted", async () => {
    const t = setup();
    const e = await t.core.audit.append({ actor: "system:x", action: "integration.connect", target: "x", result: "ok", detail: { apiKey: "sk-123", nested: { password: "p", ok: 1 } } });
    expect(Object.isFrozen(e)).toBe(true);
    expect(JSON.stringify(t.core.audit.list())).not.toContain("sk-123");
    expect(e.detail).toEqual({ apiKey: "[REDACTED]", nested: { password: "[REDACTED]", ok: 1 } });
  });

  it("the gate logs hashes, not action content", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.model, { mode: "active" });
    await t.core.gate.execute(req({ agentId: "mkt", action: "model.generate", params: { text: "תוכן פרטי של מתאמן" } }));
    expect(JSON.stringify(t.core.audit.list())).not.toContain("תוכן פרטי");
  });
});

describe("AT-26 a test environment cannot publish or touch production", () => {
  it("live adapters cannot be registered outside prod", () => {
    for (const env of ["dev", "test", "staging"] as const) {
      const t = setup(env);
      expect(() => t.core.adapters.register({ name: "social", live: true, external: true, execute: async () => ({ output: 1 }) })).toThrow("live_adapter_outside_prod");
      expect(t.core.adapters.liveCount()).toBe(0);
    }
  });

  it("an active agent outside prod still only reaches mocks", async () => {
    const t = setup("staging");
    await agentWithPolicy(t, "mkt", { rules: [{ action: "social.publish", decision: "preapproved", constraints: { maxPerDay: 5 } }], denied: [], spaces: ["business"] }, { mode: "active" });
    expect(await t.core.gate.execute(req({ agentId: "mkt", action: "social.publish" }))).toMatchObject({ status: "executed", simulated: true });
  });
});

describe("§6 task states", () => {
  it("allows only defined transitions", () => {
    expect(transition("new", "planned")).toBe("planned");
    expect(canTransition("done", "running")).toBe(false);
    expect(canTransition("cancelled", "queued")).toBe(false);
    expect(() => transition("new", "running")).toThrow("invalid_task_transition");
    expect(canTransition("running", "paused")).toBe(true);
  });
});

describe("timezone", () => {
  it("approval TTL uses the injected clock", async () => {
    const t = setup();
    await agentWithPolicy(t, "mkt", P.social, { mode: "active" });
    const r = await t.core.gate.execute(req({ agentId: "mkt", action: "social.publish" }));
    if (r.status !== "approval_required") throw new Error();
    t.clock.advance(23 * HOUR);
    expect(t.core.approvals.get(r.approvalId)?.status).toBe("pending");
    t.clock.advance(2 * HOUR);
    expect(t.core.approvals.get(r.approvalId)?.status).toBe("expired");
  });
});
