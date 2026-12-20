// Stage B, part 2: state survives a restart (a new process opening the same database).

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createCore, FakeClock, MockAdapter, type Actor } from "../../packages/core/src/index";
import { nodeSql } from "../../packages/core/src/sql-node";
import { P, req } from "../helpers";

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function open(path: string, clock: FakeClock) {
  const sql = nodeSql(path);
  const core = createCore({ sql, env: "test", clock, stepUpWindowMs: 300_000, actionApprovalTtlMs: 86_400_000, changeApprovalTtlMs: 86_400_000, budgetWarnAt: 0.8 });
  core.adapters.register(new MockAdapter("model", true, () => ({ output: "ok", actualCost: 2 })));
  core.adapters.register(new MockAdapter("social", true));
  return { sql, core };
}

describe("persistence across restart", () => {
  it("keeps agents, versions, budget, approvals, idempotency, kill switch and a valid audit chain", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cc-"));
    dirs.push(dir);
    const path = join(dir, "control.db");
    const clock = new FakeClock();
    const owner = (): Actor => ({ kind: "owner", stepUpAt: clock.now() });

    // --- first process ---
    const a = open(path, clock);
    await a.core.agents.createDepartment(owner(), { id: "ops", name: "תפעול", budget: { daily: 100, monthly: 1000 } });
    a.core.budget.setLimit("system", { daily: 100, monthly: 1000 });
    await a.core.agents.createAgent(owner(), { id: "mkt", role: "שיווק", departmentId: "ops", pilot: true, config: { prompt: "p", model: "m", budget: { daily: 10, monthly: 100 } } });
    const change = { type: "policy" as const, agentId: "mkt", baseVersion: 1, policy: P.social, reason: "r" };
    const ap = await a.core.agents.requestChange(owner(), change);
    a.core.approvals.decide(owner(), ap.id, "approve");
    await a.core.agents.applyChange(owner(), ap.id, change);
    await a.core.agents.setMode(owner(), "mkt", "simulation");
    const ran = await a.core.gate.execute(req({ agentId: "mkt", action: "model.generate", idempotencyKey: "K1", estimatedCost: 2 }));
    expect(ran.status).toBe("executed");
    const pend = await a.core.gate.execute(req({ agentId: "mkt", action: "social.publish", idempotencyKey: "K2", params: { text: "x" } }));
    expect(pend.status).toBe("approval_required");
    await a.core.control.engage({ kind: "system", name: "test" }, "בדיקה");
    const auditCount = a.core.audit.count();
    a.sql.db.close();

    // --- second process, same file ---
    const b = open(path, clock);
    const mkt = b.core.agents.get("mkt")!;
    expect(mkt.mode).toBe("simulation");
    expect(mkt.versions.map((v) => v.version)).toEqual([1, 2]);
    expect(b.core.agents.current(mkt).policy).toEqual(P.social);
    expect(b.core.budget.usage("agent:mkt").spentDay).toBe(2);
    expect(b.core.control.killSwitch).toBe(true);
    expect(b.core.approvals.list().some((x) => x.status === "pending" && x.details.action === "social.publish")).toBe(true);
    expect(b.core.audit.count()).toBe(auditCount);
    expect(await b.core.audit.verify()).toBeNull();
    // the earlier action is not repeated after restart
    await b.core.control.release(owner());
    const again = await b.core.gate.execute(req({ agentId: "mkt", action: "model.generate", idempotencyKey: "K1", estimatedCost: 2 }));
    expect(again.status).toBe("duplicate");
    b.sql.db.close();
  });
});
