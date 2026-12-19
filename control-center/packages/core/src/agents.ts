// Agents and departments (§5, §15.1, §15.5).
// - Only the owner creates, edits, activates or archives. An agent can never create or
//   activate another agent, or give itself permissions.
// - A new agent is a draft, turned off, with no permissions.
// - Every change is a new version; history is never overwritten.
// - Policy changes, activation and rollback need an owner approval bound to the exact change.

import { assertFreshOwner, type Approval, type ApprovalStore } from "./approvals";
import type { AuditLog } from "./audit";
import type { BudgetLedger, Limits } from "./budget";
import { hashOf } from "./hash";
import { EMPTY_POLICY, expandsPermissions, intersectPolicies, validatePolicy } from "./policy";
import type { Sql, SqlValue } from "./sql";
import { Forbidden, type Actor, type AgentMode, type Clock, type Policy } from "./types";

export interface AgentConfig {
  prompt: string;
  model: string;
  budget: Limits;
  schedule?: string;
  inputs?: string;
  outputs?: string;
  successMetrics?: string[];
  tools?: string[];
}

export interface AgentVersion extends AgentConfig {
  version: number;
  policy: Policy;
  createdAt: number;
  createdBy: string;
  reason: string;
  approvalId?: string;
}

export type Lifecycle = "draft" | "planned" | "ready" | "archived";

export interface Agent {
  id: string;
  role: string;
  departmentId: string;
  reportsTo?: string;
  dependsOn: string[];
  mode: AgentMode;
  lifecycle: Lifecycle;
  /** §11: only the four pilot agents may run in the first stage. */
  pilot: boolean;
  versions: AgentVersion[];
  /** Versions that completed a simulation run that the owner/system marked as passed. */
  simulatedVersions: number[];
}

export interface Department {
  id: string;
  name: string;
  managerAgentId?: string;
  budget: Limits;
}

export type ChangeRequest =
  | { type: "policy"; agentId: string; baseVersion: number; policy: Policy; reason: string }
  | { type: "activate"; agentId: string; baseVersion: number }
  | { type: "rollback"; agentId: string; baseVersion: number; toVersion: number; reason: string };

export interface RegistryConfig {
  stepUpWindowMs: number;
  changeApprovalTtlMs: number;
}

/** SQL-backed agent table with a Map-like surface. Versions are append-only. */
class AgentTable {
  constructor(private sql: Sql) {}
  has(id: string) {
    return this.sql.exec("SELECT 1 FROM agents WHERE id = ?", id).length > 0;
  }
  get(id: string): Agent | undefined {
    const r = this.sql.exec("SELECT * FROM agents WHERE id = ?", id)[0];
    return r ? this.build(r) : undefined;
  }
  values(): Agent[] {
    return this.sql.exec("SELECT * FROM agents ORDER BY rowid").map((r) => this.build(r));
  }
  private build(r: Record<string, SqlValue>): Agent {
    const versions = this.sql
      .exec<{ data: string }>("SELECT data FROM agent_versions WHERE agent_id = ? ORDER BY version", String(r.id))
      .map((v) => JSON.parse(String(v.data)) as AgentVersion);
    return {
      id: String(r.id),
      role: String(r.role),
      departmentId: String(r.department_id),
      reportsTo: r.reports_to === null ? undefined : String(r.reports_to),
      dependsOn: JSON.parse(String(r.depends_on)),
      mode: r.mode as AgentMode,
      lifecycle: r.lifecycle as Lifecycle,
      pilot: Number(r.pilot) === 1,
      versions,
      simulatedVersions: JSON.parse(String(r.simulated_versions)),
    };
  }
  /** Saves the agent's current state and appends any versions not stored yet. */
  set(id: string, a: Agent) {
    this.sql.transaction(() => {
      this.sql.exec(
        "INSERT INTO agents (id, role, department_id, reports_to, depends_on, mode, lifecycle, pilot, simulated_versions) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET role = excluded.role, department_id = excluded.department_id, reports_to = excluded.reports_to, depends_on = excluded.depends_on, mode = excluded.mode, lifecycle = excluded.lifecycle, pilot = excluded.pilot, simulated_versions = excluded.simulated_versions",
        id, a.role, a.departmentId, a.reportsTo ?? null, JSON.stringify(a.dependsOn), a.mode, a.lifecycle, a.pilot ? 1 : 0, JSON.stringify(a.simulatedVersions),
      );
      for (const v of a.versions) {
        this.sql.exec("INSERT INTO agent_versions (agent_id, version, data) VALUES (?,?,?) ON CONFLICT(agent_id, version) DO NOTHING", id, v.version, JSON.stringify(v));
      }
    });
  }
}

class DepartmentTable {
  constructor(private sql: Sql) {}
  has(id: string) {
    return this.sql.exec("SELECT 1 FROM departments WHERE id = ?", id).length > 0;
  }
  get(id: string): Department | undefined {
    const r = this.sql.exec("SELECT * FROM departments WHERE id = ?", id)[0];
    return r ? { id: String(r.id), name: String(r.name), managerAgentId: r.manager_agent_id === null ? undefined : String(r.manager_agent_id), budget: { daily: Number(r.daily), monthly: Number(r.monthly) } } : undefined;
  }
  values(): Department[] {
    return this.sql.exec<{ id: string }>("SELECT id FROM departments ORDER BY rowid").map((r) => this.get(String(r.id))!);
  }
  set(id: string, d: Department) {
    this.sql.exec("INSERT INTO departments (id, name, manager_agent_id, daily, monthly) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, manager_agent_id = excluded.manager_agent_id, daily = excluded.daily, monthly = excluded.monthly", id, d.name, d.managerAgentId ?? null, d.budget.daily, d.budget.monthly);
  }
}

export class ControlState {
  constructor(private sql: Sql, private clock: Clock, private cfg: { stepUpWindowMs: number }, private audit: AuditLog) {}

  get killSwitch(): boolean {
    return this.sql.exec<{ value: string }>("SELECT value FROM kv WHERE key = 'kill_switch'")[0]?.value === "1";
  }
  private set kill(on: boolean) {
    this.sql.exec("INSERT INTO kv (key, value) VALUES ('kill_switch', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", on ? "1" : "0");
  }

  /** Anyone trusted (owner or system watchdog) may stop everything. */
  async engage(actor: Actor, reason: string) {
    if (actor.kind === "agent") throw new Forbidden("agent_cannot_toggle_kill_switch");
    this.kill = true;
    await this.audit.append({ actor: actorName(actor), action: "kill_switch.engage", target: "system", result: "ok", detail: { reason } });
  }

  /** Only the owner, freshly verified, may resume. */
  async release(actor: Actor) {
    assertFreshOwner(actor, this.clock.now(), this.cfg.stepUpWindowMs);
    this.kill = false;
    await this.audit.append({ actor: "owner", action: "kill_switch.release", target: "system", result: "ok" });
  }
}

export function actorName(a: Actor): string {
  return a.kind === "owner" ? "owner" : a.kind === "agent" ? `agent:${a.agentId}` : `system:${a.name}`;
}

export class AgentRegistry {
  private agents: AgentTable;
  private departments: DepartmentTable;

  constructor(
    sql: Sql,
    private clock: Clock,
    private cfg: RegistryConfig,
    private approvals: ApprovalStore,
    private budget: BudgetLedger,
    private audit: AuditLog,
  ) {
    this.agents = new AgentTable(sql);
    this.departments = new DepartmentTable(sql);
  }

  // ---------- reads ----------
  get(id: string): Agent | undefined {
    return this.agents.get(id);
  }
  list(): Agent[] {
    return this.agents.values();
  }
  department(id: string): Department | undefined {
    return this.departments.get(id);
  }
  listDepartments(): Department[] {
    return this.departments.values();
  }
  current(a: Agent): AgentVersion {
    const v = a.versions[a.versions.length - 1];
    if (!v) throw new Error(`agent ${a.id} has no versions`);
    return v;
  }

  // ---------- owner-only direct operations ----------
  private owner(actor: Actor) {
    assertFreshOwner(actor, this.clock.now(), this.cfg.stepUpWindowMs);
  }

  async createDepartment(actor: Actor, d: Department) {
    this.owner(actor);
    if (this.departments.has(d.id)) throw new Forbidden("department_exists");
    this.departments.set(d.id, { ...d });
    this.budget.setLimit(`dept:${d.id}`, d.budget);
    await this.audit.append({ actor: "owner", action: "department.create", target: d.id, result: "ok" });
  }

  /** Owner changes a department's budget (D-08: budget changes are the owner's only). */
  async setDepartmentBudget(actor: Actor, id: string, budget: Department["budget"]) {
    this.owner(actor);
    const d = this.departments.get(id);
    if (!d) throw new Forbidden("department_not_found");
    this.departments.set(id, { ...d, budget: { ...budget } });
    this.budget.setLimit(`dept:${id}`, budget);
    await this.audit.append({ actor: "owner", action: "department.budget", target: id, result: "ok", detail: { ...budget } });
  }

  /** New agents start as a draft, turned off, with an empty (deny-all) policy. */
  async createAgent(
    actor: Actor,
    spec: { id: string; role: string; departmentId: string; reportsTo?: string; dependsOn?: string[]; pilot?: boolean; config: AgentConfig; reason?: string },
  ): Promise<Agent> {
    if (actor.kind === "agent") {
      await this.audit.append({ actor: actorName(actor), action: "agent.create", target: spec.id, result: "blocked:agent_cannot_create_agent" });
      throw new Forbidden("agent_cannot_create_agent", "סוכן אינו רשאי ליצור סוכן");
    }
    this.owner(actor);
    if (this.agents.has(spec.id)) throw new Forbidden("agent_exists");
    if (!this.departments.has(spec.departmentId)) throw new Forbidden("department_not_found");
    const a: Agent = {
      id: spec.id,
      role: spec.role,
      departmentId: spec.departmentId,
      reportsTo: spec.reportsTo,
      dependsOn: spec.dependsOn ?? [],
      mode: "off",
      lifecycle: "draft",
      pilot: spec.pilot ?? false,
      versions: [
        {
          ...spec.config,
          version: 1,
          policy: EMPTY_POLICY,
          createdAt: this.clock.now(),
          createdBy: "owner",
          reason: spec.reason ?? "יצירה",
        },
      ],
      simulatedVersions: [],
    };
    this.assertStructure(a);
    this.agents.set(a.id, a);
    this.budget.setLimit(`agent:${a.id}`, spec.config.budget);
    await this.audit.append({ actor: "owner", action: "agent.create", target: a.id, result: "ok" });
    return a;
  }

  /** Copy a template's settings into a new draft. Permissions are NOT copied. */
  async cloneAgent(actor: Actor, sourceId: string, spec: { id: string; role: string; departmentId?: string }) {
    const src = this.mustGet(sourceId);
    const cur = this.current(src);
    const { version: _v, policy: _p, createdAt: _c, createdBy: _b, reason: _r, approvalId: _a, ...config } = cur;
    return this.createAgent(actor, {
      id: spec.id,
      role: spec.role,
      departmentId: spec.departmentId ?? src.departmentId,
      reportsTo: src.reportsTo,
      config,
      reason: `שכפול מ-${sourceId} v${cur.version}`,
    });
  }

  /** Prompt, model, schedule, budget… (not permissions). Saved as a new version. */
  async updateConfig(actor: Actor, agentId: string, patch: Partial<AgentConfig>, reason: string): Promise<AgentVersion> {
    if (actor.kind === "agent") throw new Forbidden("agent_cannot_change_config", "סוכן אינו משנה הנחיות, מודל או תקציב בעצמו");
    this.owner(actor);
    const a = this.mustGet(agentId);
    const cur = this.current(a);
    const next: AgentVersion = { ...cur, ...patch, version: cur.version + 1, createdAt: this.clock.now(), createdBy: "owner", reason, approvalId: undefined };
    const draft = { ...a, versions: [...a.versions, next] };
    this.assertStructure(draft);
    a.versions.push(next);
    this.budget.setLimit(`agent:${a.id}`, next.budget);
    // A changed agent must pass simulation and be approved again before running live.
    if (a.mode === "active") a.mode = "paused";
    this.agents.set(a.id, a);
    await this.audit.append({ actor: "owner", action: "agent.update_config", target: a.id, result: "ok", detail: { version: next.version, reason } });
    return next;
  }

  async setRelations(actor: Actor, agentId: string, rel: { reportsTo?: string; dependsOn?: string[] }) {
    this.owner(actor);
    const a = this.mustGet(agentId);
    const draft: Agent = { ...a, reportsTo: rel.reportsTo ?? a.reportsTo, dependsOn: rel.dependsOn ?? a.dependsOn };
    this.assertStructure(draft);
    a.reportsTo = draft.reportsTo;
    a.dependsOn = draft.dependsOn;
    this.agents.set(a.id, a);
    await this.audit.append({ actor: "owner", action: "agent.relations", target: a.id, result: "ok", detail: { reportsTo: a.reportsTo ?? null } });
  }

  /** Owner renames an agent's role or moves it in or out of the pilot. Permissions are untouched. */
  async setProfile(actor: Actor, agentId: string, p: { role?: string; pilot?: boolean }) {
    this.owner(actor);
    const a = this.mustGet(agentId);
    const role = p.role?.trim();
    if (p.role !== undefined && (!role || role.length > 60)) throw new Forbidden("bad_role", "שם תפקיד לא תקין");
    if (role) a.role = role;
    if (p.pilot !== undefined) a.pilot = p.pilot;
    this.agents.set(a.id, a);
    await this.audit.append({ actor: "owner", action: "agent.profile", target: a.id, result: "ok", detail: { role: a.role, pilot: a.pilot } });
  }

  /** off / paused: owner or system. simulation: owner, needs a valid config. active: only through an approved "activate" change. */
  async setMode(actor: Actor, agentId: string, mode: Exclude<AgentMode, "active">) {
    const a = this.mustGet(agentId);
    if (actor.kind === "agent") throw new Forbidden("agent_cannot_change_mode");
    if (mode === "simulation") {
      this.owner(actor);
      const errs = this.validate(agentId);
      if (errs.length) throw new Forbidden("invalid_agent", errs.join("; "));
    }
    // Stopping (off / paused) is a safety action: a signed-in owner or the system may do it
    // without a fresh passkey step-up.
    if (a.lifecycle === "archived") throw new Forbidden("agent_archived");
    a.mode = mode;
    this.agents.set(a.id, a);
    if (mode === "off") {
      const n = this.approvals.revokeForAgent(agentId);
      await this.audit.append({ actor: actorName(actor), action: "agent.mode", target: agentId, result: "ok", detail: { mode, revokedApprovals: n } });
    } else {
      await this.audit.append({ actor: actorName(actor), action: "agent.mode", target: agentId, result: "ok", detail: { mode } });
    }
  }

  async archive(actor: Actor, agentId: string) {
    this.owner(actor);
    const a = this.mustGet(agentId);
    a.mode = "off";
    a.lifecycle = "archived";
    this.agents.set(a.id, a);
    this.approvals.revokeForAgent(agentId);
    await this.audit.append({ actor: "owner", action: "agent.archive", target: agentId, result: "ok" });
  }

  /** Recorded by the simulation runner when a run for this version passed. */
  recordSimulationPassed(actor: Actor, agentId: string, version: number) {
    if (actor.kind === "agent") throw new Forbidden("agent_cannot_mark_simulation");
    const a = this.mustGet(agentId);
    if (!a.simulatedVersions.includes(version)) a.simulatedVersions.push(version);
    this.agents.set(a.id, a);
  }

  // ---------- changes that need an approval ----------

  /** Anyone may ask (an agent may propose); only the owner can approve and apply. */
  async requestChange(actor: Actor, change: ChangeRequest): Promise<Approval> {
    const a = this.mustGet(change.agentId);
    if (change.baseVersion !== this.current(a).version) throw new Forbidden("stale_base_version");
    if (change.type === "policy") {
      const errs = validatePolicy(change.policy);
      if (errs.length) throw new Forbidden("invalid_policy", errs.join("; "));
    }
    const details = {
      action: `agent.${change.type}`,
      reason: "reason" in change ? change.reason : "הפעלת סוכן",
      target: change.agentId,
      data: change as unknown as Record<string, unknown>,
      cost: 0,
      risk: change.type === "policy" && expandsPermissions(this.current(a).policy, change.policy) ? "הרחבת הרשאות" : "שינוי תצורה",
      alternatives: ["להשאיר את הגרסה הנוכחית"],
    };
    const ap = this.approvals.request(change.agentId, await hashOf(change), details, this.cfg.changeApprovalTtlMs);
    await this.audit.append({ actor: actorName(actor), action: `agent.${change.type}.request`, target: change.agentId, result: "pending", actionHash: ap.actionHash });
    return ap;
  }

  /** Owner applies an approved change. The change must hash to exactly what was approved. */
  async applyChange(actor: Actor, approvalId: string, change: ChangeRequest): Promise<Agent> {
    if (actor.kind !== "owner") {
      await this.audit.append({ actor: actorName(actor), action: `agent.${change.type}.apply`, target: change.agentId, result: "blocked:owner_only" });
      throw new Forbidden("owner_only");
    }
    this.owner(actor);
    const ap = this.approvals.get(approvalId);
    const h = await hashOf(change);
    if (!ap || ap.actionHash !== h || ap.status !== "approved") {
      await this.audit.append({ actor: "owner", action: `agent.${change.type}.apply`, target: change.agentId, result: "blocked:no_matching_approval", actionHash: h });
      throw new Forbidden("no_matching_approval", "אין אישור תקף לשינוי הזה בדיוק");
    }
    const a = this.mustGet(change.agentId);
    const cur = this.current(a);
    if (change.baseVersion !== cur.version) throw new Forbidden("stale_base_version", "הסוכן השתנה מאז הבקשה");

    if (change.type === "activate") {
      const errs = this.validate(a.id);
      if (errs.length) throw new Forbidden("invalid_agent", errs.join("; "));
      if (!a.simulatedVersions.includes(cur.version)) throw new Forbidden("simulation_required", "יש להריץ סימולציה לגרסה הזו לפני הפעלה");
      if (a.lifecycle === "archived") throw new Forbidden("agent_archived");
      if (!this.approvals.consume(approvalId)) throw new Forbidden("approval_race");
      a.mode = "active";
      a.lifecycle = "ready";
    } else {
      if (!this.approvals.consume(approvalId)) throw new Forbidden("approval_race");
      let next: AgentVersion;
      if (change.type === "policy") {
        next = { ...cur, policy: change.policy, version: cur.version + 1, createdAt: this.clock.now(), createdBy: "owner", reason: change.reason, approvalId };
      } else {
        const target = a.versions.find((v) => v.version === change.toVersion);
        if (!target) throw new Forbidden("version_not_found");
        next = {
          ...target,
          policy: intersectPolicies(target.policy, cur.policy),
          version: cur.version + 1,
          createdAt: this.clock.now(),
          createdBy: "owner",
          reason: `שחזור לגרסה ${change.toVersion}: ${change.reason}`,
          approvalId,
        };
      }
      a.versions.push(next);
      this.budget.setLimit(`agent:${a.id}`, next.budget);
      // A new version must be simulated again before it may run live.
      if (a.mode === "active") a.mode = "paused";
    }
    this.agents.set(a.id, a);
    await this.audit.append({ actor: "owner", action: `agent.${change.type}.apply`, target: a.id, result: "ok", actionHash: h, detail: { version: this.current(a).version } });
    return a;
  }

  // ---------- validation ----------

  validate(agentId: string): string[] {
    const a = this.mustGet(agentId);
    const v = this.current(a);
    const errs: string[] = [];
    if (!v.prompt.trim()) errs.push("חסרות הנחיות");
    if (!v.model.trim()) errs.push("לא נבחר מודל");
    if (!(v.budget.daily > 0 && v.budget.monthly > 0)) errs.push("לא הוגדר תקציב");
    errs.push(...validatePolicy(v.policy));
    try {
      this.assertStructure(a);
    } catch (e) {
      errs.push((e as Error).message);
    }
    return errs;
  }

  private assertStructure(a: Agent) {
    if (a.reportsTo && a.reportsTo !== a.id && !this.agents.has(a.reportsTo)) throw new Forbidden("manager_not_found", `מנהל לא קיים: ${a.reportsTo}`);
    for (const d of a.dependsOn) if (!this.agents.has(d) && d !== a.id) throw new Forbidden("dependency_not_found", `תלות לא קיימת: ${d}`);
    // cycle check over reportsTo + dependsOn, with the candidate in place of the stored agent
    const edges = (id: string): string[] => {
      const x = id === a.id ? a : this.agents.get(id);
      if (!x) return [];
      return [...(x.reportsTo ? [x.reportsTo] : []), ...x.dependsOn];
    };
    const visiting = new Set<string>();
    const done = new Set<string>();
    const dfs = (id: string): boolean => {
      if (visiting.has(id)) return true;
      if (done.has(id)) return false;
      visiting.add(id);
      for (const n of edges(id)) if (dfs(n)) return true;
      visiting.delete(id);
      done.add(id);
      return false;
    };
    if (dfs(a.id)) throw new Forbidden("circular_dependency", "תלות מעגלית");
    // department budget: the sum of member agent budgets must fit
    const dept = this.departments.get(a.departmentId);
    if (dept) {
      let daily = 0;
      let monthly = 0;
      for (const x of this.agents.values().filter((x) => x.id !== a.id).concat(a)) {
        if (x.departmentId !== dept.id || x.lifecycle === "archived") continue;
        const b = (x.id === a.id ? a : x).versions[(x.id === a.id ? a : x).versions.length - 1]!.budget;
        daily += b.daily;
        monthly += b.monthly;
      }
      if (daily > dept.budget.daily || monthly > dept.budget.monthly) throw new Forbidden("department_budget_exceeded", "חריגה מתקציב המחלקה");
    }
  }

  private mustGet(id: string): Agent {
    const a = this.agents.get(id);
    if (!a) throw new Forbidden("agent_not_found", id);
    return a;
  }
}
