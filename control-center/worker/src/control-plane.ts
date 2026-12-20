// One Durable Object holds the whole control plane. It handles requests one at a time,
// so the core's check-and-set steps stay atomic, and its SQLite storage persists state.

import { DurableObject } from "cloudflare:workers";
import { createCore, MockAdapter, systemClock, type Core } from "../../packages/core/src/index";
import { Forbidden, type Actor, type Env as CoreEnv } from "../../packages/core/src/types";
import type { ChangeRequest } from "../../packages/core/src/agents";
import { Auth, AuthError, type Session } from "./auth";
import { DEV } from "./dev-config";
import { doSql } from "./do-sql";
import { page } from "./page";
import { addAgent, addDepartment, applyOrgUpdate, orgUpdateAvailable, PRESETS, runGoal, seedOrganization } from "./seed";
import { METRICS, Work } from "./work";
import { DECISIONS } from "./decisions";
import { FORMATS } from "./inspiration";
import { OAuth, OAuthError } from "./oauth";
import { McpServer } from "./mcp";
import { InstagramAdapter } from "./instagram";
import { commentsOf, Social, verifySignature } from "./social";
import { consentPage } from "./consent-page";
import { type Brain, makeBrain } from "./llm";
import { Chat } from "./chat";

export interface Env {
  CONTROL: DurableObjectNamespace<ControlPlane>;
  ENV: CoreEnv;
  RP_ID: string;
  ORIGIN: string;
  SETUP_TOKEN?: string;
  /** Production only, from the secret store. Without both, no live Instagram adapter exists. */
  IG_ACCESS_TOKEN?: string;
  IG_USER_ID?: string;
  /** Meta app secret: checks that a webhook really came from Instagram. Without it, webhooks are refused. */
  IG_APP_SECRET?: string;
  /** The word Meta echoes back once when the webhook is set up. */
  IG_WEBHOOK_VERIFY_TOKEN?: string;
  /** The brain that works by itself: one API key from the secret store. Without it, no model is called. */
  BRAIN_API_KEY?: string;
  BRAIN_PROVIDER?: string;
  BRAIN_MODEL?: string;
  ASSETS: Fetcher;
}

const COOKIE = "cc_session";

export class ControlPlane extends DurableObject<Env> {
  private core: Core;
  private auth: Auth;
  private oauth: OAuth;
  private mcp: McpServer;
  private work: Work;
  private social: Social;
  private brain: Brain | null;
  private chat: Chat;
  private alarmChecked = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const sql = doSql(ctx.storage);
    this.core = createCore({
      sql,
      env: env.ENV,
      clock: systemClock,
      stepUpWindowMs: DEV.stepUpWindowMs,
      actionApprovalTtlMs: DEV.actionApprovalTtlMs,
      changeApprovalTtlMs: DEV.changeApprovalTtlMs,
      budgetWarnAt: DECISIONS.budgetWarnAt,
      escalateAfterFailures: DECISIONS.escalateAfterFailures,
    });
    // Mock adapters everywhere. The only live adapter is Instagram, and only in production with
    // the owner's secrets; an agent still has to be switched to active, and every post waits for approval.
    for (const [name, external] of [["model", true], ["social", true], ["message", true], ["payment", true], ["code", true], ["memory", false], ["report", false], ["task", false], ["analytics", false]] as const) {
      this.core.adapters.register(new MockAdapter(name, external, (r) => ({ output: { simulated: true, action: r.action, target: r.target }, actualCost: 0 })));
    }
    if (env.ENV === "prod" && env.IG_ACCESS_TOKEN && env.IG_USER_ID) {
      this.core.adapters.register(new InstagramAdapter({ accessToken: env.IG_ACCESS_TOKEN, userId: env.IG_USER_ID, mediaBase: env.ORIGIN }));
    }
    this.auth = new Auth(sql, env, () => Date.now());
    this.oauth = new OAuth(sql, () => Date.now());
    this.work = new Work(this.core, () => Date.now());
    this.social = new Social(this.core, this.work, () => Date.now(), { ownAccountId: env.IG_USER_ID });
    this.mcp = new McpServer(this.core, this.work);
    this.brain = makeBrain(env);
    this.chat = new Chat(this.core, this.work, () => Date.now());
  }

  /** Scheduled work (reports, content days, alerts, retention) runs from an alarm every 15 minutes. */
  async alarm() {
    try {
      await this.work.tick();
      this.social.purge();
      this.chat.purge();
      await this.work.brainAuto(this.brain).catch(() => false);
    } finally {
      await this.ctx.storage.setAlarm(Date.now() + 15 * 60_000);
    }
  }
  private async ensureAlarm() {
    if (this.alarmChecked) return;
    this.alarmChecked = true;
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 60_000);
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    await this.ensureAlarm();
    try {
      if (req.method === "GET" && url.pathname === "/basic") return this.html();
      // ---------- public: slides for Instagram, and Instagram's comment webhook ----------
      const mm = url.pathname.match(/^\/media\/(m[0-9a-f]{32})\.jpg$/);
      if (req.method === "GET" && mm) {
        const bytes = this.social.getMedia(mm[1]!);
        if (!bytes) return new Response("not found", { status: 404 });
        return new Response(bytes, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
      }
      if (url.pathname === "/webhooks/instagram") return this.webhook(req, url);
      // ---------- external assistants: OAuth 2.1 + MCP (server-to-server, no cookies) ----------
      const pub = await this.assistantRoutes(req, url);
      if (pub) return pub;
      if (req.method === "POST") this.checkPost(req, url.pathname === "/api/media");
      const token = cookie(req, COOKIE);
      const session = await this.auth.session(token);
      const route = `${req.method} ${url.pathname}`;

      // ---------- public auth endpoints ----------
      if (route === "GET /api/session") {
        return json({ registered: this.auth.hasOwner(), loggedIn: !!session, stepUpFresh: !!session?.stepUpAt && Date.now() - session.stepUpAt < DEV.stepUpWindowMs, env: this.env.ENV });
      }
      if (route === "POST /auth/register/options") {
        const b = await body<{ setupToken?: string }>(req);
        return json(await this.auth.registrationOptions({ setupToken: b.setupToken, session }));
      }
      if (route === "POST /auth/register/verify") {
        const b = await body<{ setupToken?: string; response: never }>(req);
        const first = !this.auth.hasOwner();
        const r = await this.auth.registrationVerify({ setupToken: b.setupToken, session, response: b.response });
        await this.core.audit.append({ actor: "owner", action: "auth.passkey_registered", target: "owner", result: "ok", detail: { first } });
        if (first) return withSession(json({ ok: true, recoveryCodes: r.recoveryCodes }), await this.auth.createSession(true), this.secure());
        return json({ ok: true });
      }
      if (route === "POST /auth/login/options") return json(await this.auth.assertionOptions("login"));
      if (route === "POST /auth/login/verify") {
        const b = await body<{ response: never }>(req);
        await this.auth.assertionVerify("login", b.response);
        await this.core.audit.append({ actor: "owner", action: "auth.login", target: "owner", result: "ok" });
        return withSession(json({ ok: true }), await this.auth.createSession(true), this.secure());
      }
      if (route === "POST /auth/recover") {
        const b = await body<{ code: string }>(req);
        await this.auth.recover(String(b.code ?? ""));
        await this.core.audit.append({ actor: "owner", action: "auth.recovery_code_used", target: "owner", result: "ok", detail: { left: this.auth.recoveryCodesLeft() } });
        return withSession(json({ ok: true, left: this.auth.recoveryCodesLeft() }), await this.auth.createSession(true), this.secure());
      }

      // ---------- everything below needs a session ----------
      if (!session) throw new AuthError(401, "login_required", "יש להתחבר.");
      if (route === "POST /auth/logout") {
        this.auth.logout(session);
        return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json", "set-cookie": `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict${this.secure() ? "; Secure" : ""}` } });
      }
      if (route === "POST /auth/stepup/options") return json(await this.auth.assertionOptions("stepup"));
      if (route === "POST /auth/stepup/verify") {
        const b = await body<{ response: never }>(req);
        await this.auth.assertionVerify("stepup", b.response);
        this.auth.markStepUp(session);
        return json({ ok: true });
      }

      const owner: Actor = { kind: "owner", stepUpAt: session.stepUpAt };
      if (route === "GET /api/state") return json(await this.state());
      if (route === "GET /api/events") {
        const after = Math.max(0, Number(url.searchParams.get("after") ?? 0) || 0);
        return json({ events: this.core.audit.since(after, 200), last: this.core.audit.count() });
      }
      if (route === "POST /api/manager/goal") {
        // The main manager on a deterministic fake model: it splits the goal into fixed
        // steps, and every step goes through the real policy gate. The goal text is
        // passed as a parameter, so the audit log keeps only its hash.
        const b = await body<{ text?: string }>(req);
        const text = String(b.text ?? "").trim();
        if (!text || text.length > 300) throw new Forbidden("bad_goal", "המטרה צריכה להיות בין 1 ל-300 תווים");
        const r = await runGoal(this.core, text);
        this.work.recordSteps(r.taskId, text, r.results);
        return json(r);
      }
      if (route === "POST /api/bootstrap") {
        this.needStepUp(session);
        return json(await seedOrganization(this.core, owner));
      }
      if (route === "POST /api/org/update") {
        // Names, reporting lines and the pilot list change at once; new permissions only become pending requests.
        this.needStepUp(session);
        if (!orgUpdateAvailable(this.core)) return json({ changed: [], policyRequests: [] });
        return json(await applyOrgUpdate(this.core, owner));
      }
      if (route === "POST /api/goals") {
        const b = await body<{ dept?: string; title?: string; metric?: string; target?: number }>(req);
        const title = String(b.title ?? "").trim(), target = Number(b.target);
        if (!this.core.agents.department(String(b.dept ?? ""))) throw new Forbidden("bad_dept", "מחלקה לא קיימת");
        if (!title || title.length > 60) throw new Forbidden("bad_title", "שם היעד: עד 60 תווים");
        if (!METRICS[String(b.metric)]) throw new Forbidden("bad_metric", "מדד לא מוכר");
        if (!Number.isInteger(target) || target < 1 || target > 100) throw new Forbidden("bad_target", "יעד: מספר שלם בין 1 ל-100");
        const id = this.work.addGoal({ dept: String(b.dept), title, metric: String(b.metric), target });
        await this.core.audit.append({ actor: "owner", action: "goal.create", target: id, result: "ok", detail: { dept: b.dept, metric: b.metric, target } });
        return json({ id });
      }
      let m = url.pathname.match(/^\/api\/goals\/([a-z0-9_]+)\/delete$/);
      if (req.method === "POST" && m) {
        if (!this.work.removeGoal(m[1]!)) throw new Forbidden("not_found", "היעד לא נמצא");
        await this.core.audit.append({ actor: "owner", action: "goal.delete", target: m[1]!, result: "ok" });
        return json({ ok: true });
      }
      m = url.pathname.match(/^\/api\/reports\/(daily|rollup)$/);
      if (req.method === "POST" && m) {
        // On demand: a new report each time (the scheduled one runs once a day by itself).
        return json(await this.work.report(m[1] as "daily" | "rollup", `now-${Date.now()}`));
      }
      if (route === "POST /api/competitors") {
        const id = this.work.insp.addCompetitor(await body(req));
        await this.core.audit.append({ actor: "owner", action: "competitor.add", target: id, result: "ok" });
        return json({ id });
      }
      m = url.pathname.match(/^\/api\/competitors\/([a-z0-9_]+)$/);
      if (req.method === "POST" && m) {
        this.work.insp.updateCompetitor(m[1]!, await body(req));
        await this.core.audit.append({ actor: "owner", action: "competitor.edit", target: m[1]!, result: "ok" });
        return json({ ok: true });
      }
      m = url.pathname.match(/^\/api\/competitors\/([a-z0-9_]+)\/delete$/);
      if (req.method === "POST" && m) {
        if (!this.work.insp.removeCompetitor(m[1]!)) throw new Forbidden("not_found", "לא נמצא");
        await this.core.audit.append({ actor: "owner", action: "competitor.delete", target: m[1]!, result: "ok" });
        return json({ ok: true });
      }
      if (route === "POST /api/inspiration") {
        const id = this.work.insp.addIdea(await body(req));
        await this.core.audit.append({ actor: "owner", action: "inspiration.add", target: id, result: "ok" });
        return json({ id });
      }
      m = url.pathname.match(/^\/api\/inspiration\/([a-z0-9_]+)\/delete$/);
      if (req.method === "POST" && m) {
        if (!this.work.insp.removeIdea(m[1]!)) throw new Forbidden("not_found", "לא נמצא");
        await this.core.audit.append({ actor: "owner", action: "inspiration.delete", target: m[1]!, result: "ok" });
        return json({ ok: true });
      }
      if (route === "POST /api/research/run") {
        const r = await this.work.researchRun(`now-${Date.now()}`);
        return json({ results: r.results, report: r.report?.id ?? null });
      }
      if (route === "GET /api/chat") return json({ messages: this.chat.history(), usage: this.chat.usage(), brain: !!this.brain });
      if (route === "POST /api/chat") {
        const b = await body<{ text?: string; ref?: string }>(req);
        return json({ messages: await this.chat.send(b.text, this.brain, b.ref), usage: this.chat.usage() });
      }
      if (route === "POST /api/brain/run") {
        if (!this.brain) throw new Forbidden("no_brain", "עדיין אין מפתח למוח בכספת");
        const r = await this.work.brainRun(this.brain, "owner");
        return json({ written: r.written.length, errors: r.errors, left: r.left });
      }
      if (route === "POST /api/content/run") {
        // The content-day flow on demand, for trying it out. The post still waits for approval.
        const r = await this.work.contentRun(`now-${Date.now()}`);
        return json({ results: r.results, post: r.post?.id ?? null });
      }
      if (route === "POST /api/media") {
        // One slide, as raw JPEG bytes (the HUD converts PNG to JPEG before sending).
        const buf = new Uint8Array(await req.arrayBuffer());
        const r = await this.social.putMedia(buf);
        return json(r);
      }
      if (route === "POST /api/carousel") {
        const b = await body<{ media?: unknown; caption?: unknown; keyword?: unknown }>(req);
        const r = await this.social.createCarousel(b);
        await this.core.audit.append({ actor: "owner", action: "carousel.create", target: r.output.id, result: "ok", detail: { slides: Array.isArray(b.media) ? b.media.length : 0 } });
        return json({ id: r.output.id, approvalId: r.approvalId });
      }
      if (route === "POST /api/replies/settings") {
        // The reply text is a standing approval: changing it needs a fresh passkey. Turning it off never does.
        const b = await body<{ enabled?: unknown; cap?: unknown; message?: unknown }>(req);
        if (!(b.enabled === false && b.message === undefined && b.cap === undefined)) this.needStepUp(session);
        const s = this.social.setSettings(b);
        await this.core.audit.append({ actor: "owner", action: "reply.settings", target: "instagram", result: "ok", detail: { enabled: s.enabled, cap: s.cap, messageHash: s.message ? (await sha(s.message)).slice(0, 16) : null } });
        return json(s);
      }
      if (route === "POST /api/replies/try" && this.env.ENV !== "prod") {
        // Outside production only: play a comment as if Instagram had sent it, to see the flow.
        const b = await body<{ mediaKey?: string; text?: string }>(req);
        const result = await this.social.handleComment({ id: `try_${Date.now()}`, fromId: `try_${Math.floor(Math.random() * 1e6)}`, username: "בדיקה", mediaKey: String(b.mediaKey ?? ""), text: String(b.text ?? "").slice(0, 300), ts: Date.now() });
        return json({ result });
      }
      if (route === "POST /api/budget") {
        // Budget changes are the owner's only, with a fresh passkey.
        this.needStepUp(session);
        const b = await body<{ monthly?: number }>(req);
        const monthly = Number(b.monthly);
        if (!Number.isFinite(monthly) || monthly < 0 || monthly > 100_000) throw new Forbidden("bad_budget", "תקציב לא תקין");
        this.core.budget.setLimit("system", { daily: monthly, monthly });
        await this.core.audit.append({ actor: "owner", action: "budget.set", target: "system", result: "ok", detail: { monthly } });
        return json({ ok: true });
      }
      if (route === "POST /api/alerts/seen") {
        const b = await body<{ upTo?: number }>(req);
        const upTo = Math.floor(Number(b.upTo) || 0);
        this.core.sql.exec("INSERT INTO kv (key, value) VALUES ('alerts_seen', ?) ON CONFLICT(key) DO UPDATE SET value = MAX(CAST(value AS INTEGER), CAST(excluded.value AS INTEGER))", String(upTo));
        return json({ ok: true });
      }
      if (route === "POST /api/agents/new") {
        this.needStepUp(session);
        return json(await addAgent(this.core, owner, await body(req)));
      }
      if (route === "POST /api/departments/new") {
        this.needStepUp(session);
        return json(await addDepartment(this.core, owner, await body(req)));
      }
      if (route === "POST /api/dev/tick" && (this.env.ENV === "dev" || this.env.ENV === "test")) {
        // Local development only: run the scheduler now.
        return json({ done: await this.work.tick() });
      }
      if (route === "POST /api/kill") {
        // Stopping never needs a step-up.
        await this.core.control.engage(owner, "עצירת חירום מהממשק");
        return json({ ok: true });
      }
      if (route === "POST /api/resume") {
        await this.core.control.release(owner);
        return json({ ok: true });
      }
      m = url.pathname.match(/^\/api\/agents\/([a-z_]+)\/mode$/);
      if (req.method === "POST" && m) {
        const b = await body<{ mode: "off" | "paused" | "simulation" }>(req);
        if (!["off", "paused", "simulation"].includes(b.mode)) throw new Forbidden("bad_mode");
        await this.core.agents.setMode(owner, m[1]!, b.mode);
        return json({ ok: true });
      }
      m = url.pathname.match(/^\/api\/approvals\/([a-z0-9_]+)\/decide$/);
      if (req.method === "POST" && m) {
        const b = await body<{ decision: "approve" | "reject" }>(req);
        if (b.decision !== "approve" && b.decision !== "reject") throw new Forbidden("bad_decision");
        const ap = this.core.approvals.decide(owner, m[1]!, b.decision);
        await this.core.audit.append({ actor: "owner", action: `approval.${b.decision}`, target: ap.id, result: "ok", actionHash: ap.actionHash });
        // A post the owner approved runs once now; a rejected one is marked.
        const post = await this.work.afterDecision(ap.id, b.decision, {
          published: (o, output) => this.social.onPublished(o, output),
          rejected: (o) => this.social.onRejected(o.id),
        });
        return json({ ...ap, post });
      }
      m = url.pathname.match(/^\/api\/approvals\/([a-z0-9_]+)\/apply$/);
      if (req.method === "POST" && m) {
        const ap = this.core.approvals.get(m[1]!);
        if (!ap || !ap.details.action.startsWith("agent.")) throw new Forbidden("not_a_change_request");
        // The change is the exact payload that was approved; applyChange re-hashes it.
        await this.core.agents.applyChange(owner, ap.id, ap.details.data as unknown as ChangeRequest);
        return json({ ok: true });
      }
      m = url.pathname.match(/^\/api\/assistants\/([A-Za-z0-9_-]+)\/revoke$/);
      if (req.method === "POST" && m) {
        // Disconnecting is a safety action: no step-up needed.
        const n = this.oauth.revoke(m[1]!);
        await this.core.audit.append({ actor: "owner", action: "assistant.revoke", target: m[1]!, result: "ok", detail: { tokens: n } });
        return json({ ok: true, revoked: n });
      }
      m = url.pathname.match(/^\/api\/assistants\/pending\/([A-Za-z0-9_-]+)\/(approve|deny)$/);
      if (req.method === "POST" && m) {
        const approve = m[2] === "approve";
        if (approve) this.needStepUp(session);
        const r = await this.oauth.decidePending(m[1]!, approve);
        await this.core.audit.append({ actor: "owner", action: approve ? "assistant.connect" : "assistant.deny", target: r.clientId, result: "ok", detail: { client: r.clientName, via: "control-center" } });
        return json({ ok: true });
      }
      if (route === "POST /api/assistants/key") {
        this.needStepUp(session);
        const b = await body<{ name?: string }>(req);
        const k = await this.oauth.personalKey(String(b.name ?? "מפתח אישי"));
        await this.core.audit.append({ actor: "owner", action: "assistant.key_created", target: k.clientId, result: "ok" });
        return json(k);
      }
      if (route === "POST /oauth/approve" || route === "POST /oauth/deny") {
        const b = await body<Record<string, string>>(req);
        const ar = this.oauth.parseAuthorize(b);
        if (route === "POST /oauth/deny") return json({ redirect: this.oauth.deny(ar) });
        this.needStepUp(session);
        await this.core.audit.append({ actor: "owner", action: "assistant.connect", target: ar.clientId, result: "ok", detail: { client: ar.clientName } });
        return json({ redirect: await this.oauth.approve(ar) });
      }
      m = url.pathname.match(/^\/api\/simulate\/([a-z_]+)$/);
      if (req.method === "POST" && m) {
        const p = PRESETS[m[1]!];
        if (!p) throw new Forbidden("unknown_preset");
        const result = await this.core.gate.execute(
          { taskId: `sim_${Date.now()}`, agentId: p.agentId, action: p.action, target: p.target, params: p.params, space: p.space, estimatedCost: 0, idempotencyKey: p.fixedKey ?? crypto.randomUUID() },
          { reason: p.label, risk: p.action === "social.publish" ? "פרסום ציבורי (בסימולציה: מתאם דמה)" : "", alternatives: ["לא לבצע"] },
        );
        return json(result);
      }
      return json({ error: "not_found" }, 404);
    } catch (e) {
      if (e instanceof OAuthError) return json({ error: e.error, error_description: e.description }, e.status);
      if (e instanceof AuthError) return json({ error: e.code, message: e.message }, e.status);
      if (e instanceof Forbidden) return json({ error: e.code, message: e.message }, e.code === "step_up_required" ? 401 : 403);
      console.error(e);
      return json({ error: "server_error", message: "שגיאת שרת" }, 500);
    }
  }

  /** Public endpoints for MCP clients. Returns undefined when the path is not one of them. */
  private async assistantRoutes(req: Request, url: URL): Promise<Response | undefined> {
    const p = url.pathname;
    const isPublic = p.startsWith("/.well-known/") || p === "/oauth/register" || p === "/oauth/token" || p === "/oauth/authorize" || p === "/oauth/pending" || p === "/oauth/pending/status" || p === "/mcp";
    if (!isPublic) return this.assistantRoutesInner(req, url);
    // Some assistants run parts of the connection from a browser: allow cross-origin calls
    // to these endpoints. They need no cookies (bearer tokens and PKCE only).
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id",
      "access-control-expose-headers": "www-authenticate, mcp-session-id",
      "access-control-max-age": "86400",
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    let res: Response | undefined;
    try {
      res = await this.assistantRoutesInner(req, url);
    } catch (e) {
      if (!(e instanceof OAuthError)) throw e;
      this.oauth.log("error", `${p} ${e.error}: ${e.description} · ${this.ua(req)}`);
      res = json({ error: e.error, error_description: e.description }, e.status);
    }
    if (!res) return undefined;
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) h.set(k, v);
    return new Response(res.body, { status: res.status, headers: h });
  }

  private ua(req: Request) {
    return (req.headers.get("user-agent") ?? "no user-agent").slice(0, 120);
  }

  private async assistantRoutesInner(req: Request, url: URL): Promise<Response | undefined> {
    const origin = this.env.ORIGIN;
    const p = url.pathname;
    if (req.method === "GET" && (p === "/.well-known/oauth-authorization-server" || p.startsWith("/.well-known/oauth-authorization-server/"))) return json(this.oauth.metadata(origin));
    if (req.method === "GET" && (p === "/.well-known/oauth-protected-resource" || p.startsWith("/.well-known/oauth-protected-resource/")))
      return json({ resource: `${origin}/mcp`, authorization_servers: [origin], scopes_supported: ["control"], bearer_methods_supported: ["header"] });
    if (req.method === "POST" && p === "/oauth/deny") {
      this.checkPost(req);
      return json({ redirect: this.oauth.deny(this.oauth.parseAuthorize(await body(req))) });
    }
    if (req.method === "POST" && p === "/oauth/pending") {
      this.checkPost(req);
      const r = await this.oauth.createPending(await body<Record<string, string>>(req));
      this.oauth.log("pending", `code ${r.code}`);
      return json(r);
    }
    if (req.method === "POST" && p === "/oauth/pending/status") {
      this.checkPost(req);
      const b = await body<{ id?: string; secret?: string }>(req);
      return json(await this.oauth.pendingStatus(String(b.id ?? ""), String(b.secret ?? "")));
    }
    if (req.method === "POST" && p === "/oauth/register") {
      const r = this.oauth.register(await body(req));
      this.oauth.log("register", `${r.client_name} · ${r.redirect_uris.join(" ")} · ${this.ua(req)}`);
      return json(r, 201);
    }
    if (req.method === "POST" && p === "/oauth/token") {
      const form = new URLSearchParams(await req.text());
      const t = await this.oauth.token(form);
      this.oauth.log("token", `${form.get("grant_type")} · ${this.ua(req)}`);
      return json(t);
    }
    if (req.method === "GET" && p === "/oauth/authorize") {
      const ar = this.oauth.parseAuthorize(url.searchParams);
      this.oauth.log("authorize", ar.clientName);
      const nonce = crypto.randomUUID().replace(/-/g, "");
      return new Response(consentPage(nonce, ar.clientName, Object.fromEntries(url.searchParams)), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          "cache-control": "no-store",
        },
      });
    }
    if (p === "/mcp") {
      const client = await this.oauth.verify(req.headers.get("authorization"));
      if (!client) {
        const auth = req.headers.get("authorization");
        this.oauth.log("unauthorized", `${req.method} · ${auth ? "token not valid" : "no authorization header"} · ${this.ua(req)}`);
        return new Response(JSON.stringify({ error: "invalid_token" }), {
          status: 401,
          headers: { "content-type": "application/json", "www-authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"` },
        });
      }
      return this.mcp.handle(req, client);
    }
    return undefined;
  }

  /** Instagram's comment notifications. Verified with the app secret; anything else is refused. */
  private async webhook(req: Request, url: URL): Promise<Response> {
    if (req.method === "GET") {
      const ok = url.searchParams.get("hub.mode") === "subscribe" && !!this.env.IG_WEBHOOK_VERIFY_TOKEN && url.searchParams.get("hub.verify_token") === this.env.IG_WEBHOOK_VERIFY_TOKEN;
      return ok ? new Response(url.searchParams.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } }) : new Response("forbidden", { status: 403 });
    }
    if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
    const raw = await req.text();
    if (raw.length > 256_000) return new Response("too large", { status: 413 });
    if (!this.env.IG_APP_SECRET || !(await verifySignature(raw, req.headers.get("x-hub-signature-256"), this.env.IG_APP_SECRET))) {
      await this.core.audit.append({ actor: "system:webhook", action: "webhook.refused", target: "instagram", result: "blocked:bad_signature" });
      return new Response("forbidden", { status: 403 });
    }
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
    for (const c of commentsOf(parsed, Date.now())) await this.social.handleComment(c);
    return new Response("ok");
  }

  private needStepUp(s: Session) {
    if (!s.stepUpAt || Date.now() - s.stepUpAt > DEV.stepUpWindowMs) throw new Forbidden("step_up_required", "נדרש אימות מפתח גישה מחדש");
  }

  private secure() {
    return this.env.ORIGIN.startsWith("https://");
  }

  /** CSRF defence: state-changing requests must be JSON from our own origin. */
  private checkPost(req: Request, image = false) {
    if (req.headers.get("origin") !== this.env.ORIGIN) throw new AuthError(403, "bad_origin", "בקשה ממקור לא מורשה.");
    const ct = req.headers.get("content-type") ?? "";
    if (image ? ct !== "image/jpeg" : !ct.startsWith("application/json")) throw new AuthError(415, "json_only", image ? "נדרשת תמונת JPEG." : "נדרש JSON.");
  }

  private async state() {
    const c = this.core;
    this.work.ensureDefaultGoals();
    const agents = c.agents.list().map((a) => {
      const v = c.agents.current(a);
      return { id: a.id, role: a.role, departmentId: a.departmentId, reportsTo: a.reportsTo ?? null, mode: a.mode, lifecycle: a.lifecycle, pilot: a.pilot, version: v.version, rules: v.policy.rules.map((r) => `${r.action}:${r.decision}`), usage: c.budget.usage(`agent:${a.id}`) };
    });
    return {
      env: this.env.ENV,
      killSwitch: c.control.killSwitch,
      departments: c.agents.listDepartments(),
      agents,
      approvals: c.approvals.list(50).map((a) => ({ id: a.id, agentId: a.agentId, status: a.status, action: a.details.action, target: a.details.target, reason: a.details.reason, risk: a.details.risk, cost: a.details.cost, expiresAt: a.expiresAt, isChange: a.details.action.startsWith("agent."), images: this.social.imagesOf(a.details.data), caption: a.details.action === "social.publish" ? String((a.details.data as { caption?: unknown }).caption ?? "") : undefined, keyword: a.details.action === "social.publish" ? String((a.details.data as { keyword?: unknown }).keyword ?? "") : undefined })),
      alerts: c.alerts.list(30),
      audit: { count: c.audit.count(), brokenAt: await c.audit.verify(), recent: c.audit.list(25).reverse() },
      presets: Object.entries(PRESETS).map(([id, p]) => ({ id, label: p.label })),
      recoveryCodesLeft: this.auth.recoveryCodesLeft(),
      assistants: this.oauth.connected(),
      assistantEvents: this.oauth.events(8),
      pendingConnections: this.oauth.listPending(),
      liveAdapters: c.adapters.liveCount(),
      systemUsage: c.budget.usage("system"),
      systemLimit: c.budget.getLimit("system") ?? null,
      orgUpdateAvailable: orgUpdateAvailable(c),
      outputs: this.work.list(10),
      reports: this.work.list(4, "report"),
      competitors: this.work.insp.competitors(),
      ideas: this.work.insp.ideas(40),
      formats: FORMATS,
      goals: this.work.goals(),
      metrics: Object.entries(METRICS).map(([id, m]) => ({ id, label: m.label })),
      alertsSeen: Number(c.sql.exec<{ value: string }>("SELECT value FROM kv WHERE key = 'alerts_seen'")[0]?.value ?? 0),
      decisions: DECISIONS,
      brain: { ...this.work.brainUsage(), auto: this.brain ? { provider: this.brain.provider, model: this.brain.model } : null },
      replies: { settings: this.social.settings(), sentToday: this.social.sentToday(), log: this.social.log(12), posts: this.social.posts(), webhookReady: !!(this.env.IG_APP_SECRET && this.env.IG_WEBHOOK_VERIFY_TOKEN), canTry: this.env.ENV !== "prod" },
      schedule: { next: this.work.nextRuns(), last: this.work.lastRuns() },
    };
  }

  private html(): Response {
    const nonce = crypto.randomUUID().replace(/-/g, "");
    return new Response(page(nonce), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "cache-control": "no-store",
      },
    });
  }
}

function json(v: unknown, status = 200): Response {
  return new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

function withSession(res: Response, token: string, secure: boolean): Response {
  const h = new Headers(res.headers);
  h.append("set-cookie", `${COOKIE}=${token}; Max-Age=${Math.floor(DEV.sessionTtlMs / 1000)}; Path=/; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`);
  return new Response(res.body, { status: res.status, headers: h });
}

function cookie(req: Request, name: string): string | undefined {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return undefined;
}

async function body<T>(req: Request): Promise<T> {
  const text = await req.text();
  if (text.length > 64_000) throw new AuthError(413, "too_large", "בקשה גדולה מדי.");
  try {
    return JSON.parse(text || "{}") as T;
  } catch {
    throw new AuthError(400, "bad_json", "JSON לא תקין.");
  }
}

async function sha(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
