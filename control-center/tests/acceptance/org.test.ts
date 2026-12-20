// The organization works through department managers: the main manager hands work only to
// department managers, and each department manager to its own agents.

import { describe, expect, it } from "vitest";
import { MockAdapter } from "../../packages/core/src/index";
import { applyOrgUpdate, GOAL_PLAN, orgUpdateAvailable, PILOT_POLICIES, runGoal, seedOrganization } from "../../worker/src/seed";
import { HOUR, setup } from "../helpers";

async function seeded() {
  const t = setup();
  t.core.adapters.register(new MockAdapter("task", false));
  t.core.adapters.register(new MockAdapter("analytics", false));
  const r = await seedOrganization(t.core, t.owner());
  return { ...t, seed: r };
}

async function approveAllAndSimulate(t: Awaited<ReturnType<typeof seeded>>) {
  for (const ap of t.core.approvals.list(200).filter((a) => a.status === "pending" && a.details.action === "agent.policy")) {
    t.core.approvals.decide(t.owner(), ap.id, "approve");
    await t.core.agents.applyChange(t.owner(), ap.id, ap.details.data as never);
  }
  for (const id of Object.keys(PILOT_POLICIES)) await t.core.agents.setMode(t.owner(), id, "simulation");
}

describe("organization through department managers", () => {
  it("a new organization: every pilot agent reports to its department manager", async () => {
    const t = await seeded();
    const get = (id: string) => t.core.agents.get(id)!;
    expect(get("site_analyst").reportsTo).toBe("data_manager");
    expect(get("bug_investigator").reportsTo).toBe("product_manager");
    expect(get("script_writer").reportsTo).toBe("marketing_manager");
    expect(get("video_creator").role).toBe("עורך סרטונים");
    // Nobody but department managers reports to the main manager.
    const direct = t.core.agents.list().filter((a) => a.reportsTo === "manager").map((a) => a.id).sort();
    expect(direct).toEqual(["data_manager", "marketing_manager", "ops_manager", "product_manager"]);
    expect(t.seed.policyRequests).toHaveLength(Object.keys(PILOT_POLICIES).length);
    expect(orgUpdateAvailable(t.core)).toBe(false);
  });

  it("the main manager may assign only to department managers", async () => {
    const t = await seeded();
    const targets = PILOT_POLICIES.manager!.rules.find((r) => r.action === "task.assign")!.constraints!.targets!;
    expect(targets.every((id) => t.core.agents.get(id)!.reportsTo === "manager")).toBe(true);
    await approveAllAndSimulate(t);
    const r = await t.core.gate.execute(
      { taskId: "x", agentId: "manager", action: "task.assign", target: "script_writer", params: {}, space: "business", estimatedCost: 0, idempotencyKey: "skip-1" },
      { reason: "בדיקה", risk: "", alternatives: [] },
    );
    expect(r.status).toBe("blocked");
    if (r.status === "blocked") expect(r.reason).toBe("target_not_allowed");
  });

  it("a goal runs through the department managers, every step through the gate", async () => {
    const t = await seeded();
    await approveAllAndSimulate(t);
    const r = await runGoal(t.core, "שלושה סרטונים לשבוע");
    expect(r.results).toHaveLength(GOAL_PLAN.length);
    expect(r.results.filter((x) => x.status !== "executed")).toEqual([]);
    // Every assignment goes one level down only.
    for (const st of GOAL_PLAN.filter((s) => s.action === "task.assign")) expect(t.core.agents.get(st.target)!.reportsTo).toBe(st.agentId);
  });

  it("an organization from the first version is updated by the owner; permissions wait for approval", async () => {
    const t = await seeded();
    // Rebuild the first version's shape.
    await t.core.agents.setRelations(t.owner(), "site_analyst", { reportsTo: "manager" });
    await t.core.agents.setRelations(t.owner(), "bug_investigator", { reportsTo: "manager" });
    await t.core.agents.setProfile(t.owner(), "video_creator", { role: "יוצר סרטונים", pilot: false });
    await t.core.agents.setProfile(t.owner(), "data_manager", { pilot: false });
    // The first version asked for the manager to assign straight to agents.
    const seededManager = t.core.approvals.list(200).find((a) => a.agentId === "manager" && a.status === "pending")!;
    t.core.approvals.revoke(seededManager.id);
    const oldPolicy = { ...PILOT_POLICIES.manager!, rules: PILOT_POLICIES.manager!.rules.map((r) => (r.action === "task.assign" ? { ...r, constraints: { targets: ["marketing_manager", "site_analyst", "bug_investigator"] } } : r)) };
    const old = await t.core.agents.requestChange(t.owner(), { type: "policy", agentId: "manager", baseVersion: 1, policy: oldPolicy, reason: "גרסה ראשונה" });
    expect(orgUpdateAvailable(t.core)).toBe(true);
    const before = t.core.approvals.list(200).filter((a) => a.status === "pending").length;

    const r = await applyOrgUpdate(t.core, t.owner());
    expect(r.changed.sort()).toEqual(["bug_investigator", "data_manager", "site_analyst", "video_creator"]);
    expect(orgUpdateAvailable(t.core)).toBe(false);
    expect(t.core.agents.get("site_analyst")!.reportsTo).toBe("data_manager");
    expect(t.core.agents.get("video_creator")!.role).toBe("עורך סרטונים");
    // No permission was granted: the old requests were withdrawn and new ones wait for the owner.
    const pending = t.core.approvals.list(200).filter((a) => a.status === "pending");
    expect(pending).toHaveLength(before);
    expect(t.core.approvals.get(old.id)!.status).toBe("revoked");
    expect(r.policyRequests).toHaveLength(1);
    const fresh = t.core.approvals.get(r.policyRequests[0]!)!;
    expect(fresh.agentId).toBe("manager");
    expect(fresh.status).toBe("pending");
    expect(t.core.agents.current(t.core.agents.get("manager")!).policy.rules).toEqual([]);
    // Running it again changes nothing.
    expect(await applyOrgUpdate(t.core, t.owner())).toEqual({ changed: [], policyRequests: [] });
  });

  it("only the owner, with a fresh passkey, renames an agent or changes the pilot", async () => {
    const t = await seeded();
    await expect(t.core.agents.setProfile({ kind: "agent", agentId: "manager" }, "script_writer", { pilot: false })).rejects.toThrow();
    const stale = { kind: "owner" as const, stepUpAt: t.clock.now() };
    t.clock.advance(HOUR);
    await expect(t.core.agents.setProfile(stale, "script_writer", { role: "אחר" })).rejects.toThrow("step_up_required");
    await expect(t.core.agents.setProfile(t.owner(), "script_writer", { role: "  " })).rejects.toThrow("bad_role");
    expect(t.core.agents.get("script_writer")!.role).toBe("כותב תסריטים");
  });
});
