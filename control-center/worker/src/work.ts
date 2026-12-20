// The work the agents produce and the owner's plan for it: outputs with their content, weekly goals,
// scheduled reports and content days, and the immediate alerts the owner chose (D-12).
// Everything runs through the real gate. In simulation no content is invented: drafts say plainly
// that no model is connected, and reports are built only from the system's own records.

import type { Core } from "../../packages/core/src/index";
import { newId, type Sql } from "../../packages/core/src/sql";
import { Forbidden } from "../../packages/core/src/types";
import { DECISIONS, dayNoOf, heDate, HE_WEEKDAY, local, weekStart } from "./decisions";
import { FORMATS, Inspiration } from "./inspiration";
import { type Brain, BrainError } from "./llm";

export const WORK_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS outputs (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, day_no INTEGER NOT NULL, agent_id TEXT NOT NULL, dept TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, task_id TEXT, approval_id TEXT, req TEXT)`,
  `CREATE INDEX IF NOT EXISTS outputs_ts ON outputs (ts)`,
  `CREATE TABLE IF NOT EXISTS goals (id TEXT PRIMARY KEY, dept TEXT NOT NULL, title TEXT NOT NULL, metric TEXT NOT NULL, target INTEGER NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS schedule_runs (key TEXT PRIMARY KEY, at INTEGER NOT NULL, result TEXT NOT NULL)`,
];

export type OutputKind = "plan" | "script" | "video" | "review" | "summary" | "analysis" | "report" | "post";
export type OutputStatus = "draft" | "waiting" | "published" | "rejected";

export interface Output {
  id: string;
  ts: number;
  agentId: string;
  dept: string;
  kind: OutputKind;
  title: string;
  body: string[];
  status: OutputStatus;
  taskId?: string;
  approvalId?: string;
}

/** What a goal counts. Each metric is read from the outputs table, never typed in by hand. */
export const METRICS: Record<string, { label: string; kind: OutputKind; status?: OutputStatus }> = {
  posts_published: { label: "פוסטים (סרטונים) שפורסמו", kind: "post", status: "published" },
  videos: { label: "סרטונים שנערכו", kind: "video" },
  scripts: { label: "תסריטים שנכתבו", kind: "script" },
  reports: { label: "דוחות", kind: "report" },
};

const KIND_OF: Record<string, OutputKind> = {
  plan: "plan", script: "script", video: "video", review: "review", "dept-summary": "summary", "goal-summary": "summary",
  "site-traffic": "analysis", "daily-report": "report", "rollup-report": "report", instagram: "post",
};
const KIND_HE: Record<OutputKind, string> = { plan: "תוכנית", script: "תסריט", video: "סרטון", review: "חוות דעת", summary: "סיכום", analysis: "ניתוח נתונים", report: "דוח", post: "פוסט וידאו" };
const NO_BRAIN = "עדיין לא מחובר מוח (מודל שפה), ולכן אין כאן תוכן אמיתי. זו טיוטת סימולציה.";
const BRAIN_NOTE = "נכתב על ידי המוח (Claude, דרך עוזר שחיברת). טיוטה בלבד: שום דבר לא מתפרסם בלי אישורך.";
const AUTO_NOTE = (who: string) => `נכתב על ידי המוח האוטומטי (${who}). טיוטה בלבד: שום דבר לא מתפרסם בלי אישורך.`;
/** The rules every draft the brain writes by itself follows. */
export const BRAIN_SYSTEM = [
  "אתה צוות התוכן של ProTrack: אפליקציה (PWA) בעברית לאימון אונליין. הקהל: מאמני כושר אישיים שמאמנים מתאמנים אונליין.",
  "כותבים בעברית, בקול של פרוטרק: חם, קצר, גוף שני. בלי אימוג'ים מיותרים.",
  "אסור להמציא נתונים, מספרים, מחירים, ציטוטים, לקוחות או המלצות של לקוחות. אם חסר מידע, כתוב [להשלמה].",
  "אסור לכתוב מחירים, הבטחות הכנסה או \"חודש חינם\".",
  "מבנה תסריט שהבעלים קבע: 1) פתיחה שתופסת. 2) תוכן מעניין בעל ערך (עצה כללית, בלי מספרים שלא קיבלת). 3) הפתרון שהבעלים נותן. 4) רק אז האפליקציה, בהקלטת מסך. 5) סיום: 'תגיבו <מילה>' (למשל תוכנית, סוכן).",
  "סרטון: כותבים תיאורי סצנות להדבקה ב-Flow של גוגל, באנגלית, אחד לכל צילום, בלי טקסט בתוך התמונה. הטקסט בעברית נוסף בעריכה.",
  "השראה מתחרים היא למבנה בלבד: אסור להעתיק טקסט.",
  "פורמט התשובה: שורה ראשונה \"כותרת: ...\" בעברית (עד 80 תווים), ואחריה התוכן, עד 25 שורות קצרות. בלי Markdown.",
].join("\n");
/** A model's answer as a draft: the "כותרת:" line becomes the title, the rest the body (no Markdown). */
export function parseDraft(text: string, fallbackTitle: string): { title: string; body: string[] } {
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.replace(/\*\*/g, "").replace(/^#+\s*/, "").trimEnd());
  const head = lines.findIndex((l) => l.trim());
  let title = fallbackTitle;
  const m = head >= 0 ? lines[head]!.match(/^\s*כותרת\s*[:：]\s*(.+)$/) : null;
  if (m) {
    title = m[1]!.trim().slice(0, 120);
    lines.splice(head, 1);
  }
  const body = lines.map((l) => (l.length > 600 ? l.slice(0, 600) : l)).filter((l, i, a) => l.trim() || (i > 0 && a[i - 1]!.trim())).slice(0, 79);
  return { title: title || fallbackTitle, body: body.length ? body : ["[להשלמה]"] };
}
/** Which agent a brain draft belongs to. */
const DRAFT_AGENT: Partial<Record<OutputKind, string>> = { script: "script_writer", video: "video_creator", plan: "marketing_manager", analysis: "market_research", summary: "marketing_manager" };

export interface Step {
  label: string;
  agentId: string;
  action: string;
  target: string;
  params: Record<string, unknown>;
}
export interface StepResult {
  step: string;
  agentId: string;
  action: string;
  target: string;
  status: string;
  reason?: string;
  approvalId?: string;
}

/** A content day: the marketing department prepares one video post, which waits for the owner. */
export const CONTENT_PLAN: Step[] = [
  { label: "המנהל הראשי מעביר למנהל השיווק", agentId: "manager", action: "task.assign", target: "marketing_manager", params: { task: "פוסט וידאו לפי לוח הפרסום" } },
  { label: "מנהל השיווק מעביר לכותב התסריטים", agentId: "marketing_manager", action: "task.assign", target: "script_writer", params: { task: "תסריט לפוסט" } },
  { label: "כותב התסריטים כותב תסריט", agentId: "script_writer", action: "model.generate", target: "script", params: {} },
  { label: "מנהל השיווק מעביר לעורך הסרטונים", agentId: "marketing_manager", action: "task.assign", target: "video_creator", params: { task: "עריכת סרטון מהתסריט" } },
  { label: "עורך הסרטונים עורך סרטון", agentId: "video_creator", action: "model.generate", target: "video", params: {} },
  { label: "מנהל השיווק מעביר לבקר התוכן", agentId: "marketing_manager", action: "task.assign", target: "content_reviewer", params: { task: "בדיקת מקורות וזכויות" } },
  { label: "בקר התוכן כותב חוות דעת", agentId: "content_reviewer", action: "report.write", target: "review", params: {} },
];

/** Weekly inspiration: market research sums up the competitors and the bank; it reaches the script writer through both managers. */
export const RESEARCH_PLAN: Step[] = [
  { label: "המנהל הראשי מעביר למנהל הנתונים", agentId: "manager", action: "task.assign", target: "data_manager", params: { task: "דוח השראה שבועי" } },
  { label: "מנהל הנתונים מעביר למחקר שוק ומתחרים", agentId: "data_manager", action: "task.assign", target: "market_research", params: { task: "מה עובד למתחרים" } },
  { label: "מחקר שוק קורא את בנק ההשראה", agentId: "market_research", action: "memory.read", target: "inspiration-bank", params: {} },
  { label: "מחקר שוק כותב דוח השראה", agentId: "market_research", action: "report.write", target: "inspiration-report", params: {} },
  { label: "המנהל הראשי מעביר את הדוח למנהל השיווק", agentId: "manager", action: "task.assign", target: "marketing_manager", params: { task: "רעיונות לשבוע הבא מדוח ההשראה" } },
  { label: "מנהל השיווק מעביר לכותב התסריטים", agentId: "marketing_manager", action: "task.assign", target: "script_writer", params: { task: "תסריטים לפי דוח ההשראה" } },
];

export class Work {
  readonly insp: Inspiration;
  constructor(private core: Core, private now: () => number) {
    for (const s of WORK_SCHEMA) core.sql.exec(s);
    this.insp = new Inspiration(core, now);
  }
  private get sql(): Sql {
    return this.core.sql;
  }

  // ---------- outputs ----------
  add(o: Omit<Output, "id" | "ts"> & { req?: unknown }): Output {
    const id = newId("out");
    const ts = this.now();
    this.sql.exec(
      "INSERT INTO outputs (id, ts, day_no, agent_id, dept, kind, title, body, status, task_id, approval_id, req) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      id, ts, dayNoOf(ts), o.agentId, o.dept, o.kind, o.title, JSON.stringify(o.body), o.status, o.taskId ?? null, o.approvalId ?? null, o.req === undefined ? null : JSON.stringify(o.req),
    );
    return { ...o, id, ts };
  }
  private row(r: Record<string, unknown>): Output {
    return {
      id: String(r.id), ts: Number(r.ts), agentId: String(r.agent_id), dept: String(r.dept), kind: r.kind as OutputKind, title: String(r.title),
      body: JSON.parse(String(r.body)), status: r.status as OutputStatus, taskId: r.task_id ? String(r.task_id) : undefined, approvalId: r.approval_id ? String(r.approval_id) : undefined,
    };
  }
  list(limit = 12, kind?: OutputKind): Output[] {
    const rows = kind
      ? this.sql.exec("SELECT * FROM outputs WHERE kind = ? ORDER BY ts DESC, rowid DESC LIMIT ?", kind, limit)
      : this.sql.exec("SELECT * FROM outputs WHERE kind != 'report' ORDER BY ts DESC, rowid DESC LIMIT ?", limit);
    return rows.map((r) => this.row(r));
  }
  byApproval(approvalId: string): (Output & { req?: unknown }) | undefined {
    const r = this.sql.exec("SELECT * FROM outputs WHERE approval_id = ?", approvalId)[0];
    return r ? { ...this.row(r), req: r.req ? JSON.parse(String(r.req)) : undefined } : undefined;
  }
  setStatus(id: string, status: OutputStatus) {
    this.sql.exec("UPDATE outputs SET status = ? WHERE id = ?", status, id);
  }
  /** D-19: outputs older than the retention period are deleted. The audit log is never deleted. */
  purge(): number {
    const cut = this.now() - DECISIONS.outputRetentionDays * 86_400_000;
    return this.sql.exec("DELETE FROM outputs WHERE ts < ? RETURNING id", cut).length;
  }

  /** Turns finished steps into outputs. Model steps say plainly that no model is connected. */
  recordSteps(taskId: string, goal: string, results: StepResult[]) {
    const deptOf = (id: string) => this.core.agents.get(id)?.departmentId ?? "mgmt";
    for (const r of results) {
      if (r.status !== "executed" || r.action === "task.assign") continue;
      const kind = KIND_OF[r.target];
      if (!kind) continue;
      const role = this.core.agents.get(r.agentId)?.role ?? r.agentId;
      let body: string[];
      if (r.target === "goal-summary") body = summaryLines(results, this.core);
      else if (r.target === "dept-summary") body = summaryLines(results.filter((x) => deptOf(x.agentId) === deptOf(r.agentId)), this.core);
      else if (r.target === "site-traffic") body = ["אין עדיין מקור נתוני אתר מחובר (החלטה 18), ולכן אין כאן מספרים.", "כשיחובר מקור נתונים, בקריאה בלבד, הנתונים יופיעו כאן."];
      else if (r.target === "script") {
        // The script writer gets the next unused ideas from the inspiration bank.
        const ideas = this.insp.takeForScript(3);
        body = [NO_BRAIN, ...(ideas.length ? ["השראה לתסריט הזה (מבנה בלבד, לא העתקה):", ...ideas.map((i) => `· ${i.title} · ${FORMATS[i.format] ?? i.format}${i.hook ? ` · פתיחה: ${i.hook}` : ""}`)] : ["אין פריטים חדשים בבנק ההשראה."])];
      } else body = [NO_BRAIN];
      this.add({ agentId: r.agentId, dept: deptOf(r.agentId), kind, title: `${KIND_HE[kind]} · ${role}`, body: [`המטרה: ${goal}`, ...body], status: "draft", taskId });
    }
  }

  // ---------- the brain (an assistant the owner connected) ----------
  /** What is waiting for a brain: drafts that still say no model is connected, this week's goals, unused ideas and competitors. */
  openTasks() {
    // A short list on purpose: scripts and videos first, newest first. The brain reads less and writes less.
    const all = this.sql
      .exec("SELECT * FROM outputs WHERE status = 'draft' AND instr(body, ?) > 0 ORDER BY CASE kind WHEN 'script' THEN 0 WHEN 'video' THEN 1 ELSE 2 END, ts DESC, rowid DESC LIMIT 50", NO_BRAIN)
      .map((r) => this.row(r));
    const drafts = all.slice(0, DECISIONS.brainTasksShown);
    return { drafts, more: all.length - drafts.length, brain: this.brainUsage(), goals: this.goals(), ideas: this.insp.ideas(200).filter((i) => !i.usedAt).slice(0, 5), competitors: this.insp.competitors() };
  }
  /** How many drafts the brain saved today (Israel time), out of the daily cap. */
  brainUsage() {
    const r = this.sql.exec("SELECT value FROM kv WHERE key = ?", `brain:${local(this.now()).day}`)[0];
    return { used: r ? Number(r.value) : 0, limit: DECISIONS.brainDraftsPerDay };
  }

  /**
   * Saves text an assistant wrote as a draft: either into an open simulation draft, or as a new one.
   * A draft is never published: a post still needs the owner's approval in the HUD.
   */
  saveDraft(d: { outputId?: unknown; kind?: unknown; title?: unknown; body?: unknown }, by: string, note = BRAIN_NOTE): Output {
    if (this.core.control.killSwitch) throw new Forbidden("kill_switch", "עצירת חירום פעילה");
    const u = this.brainUsage();
    if (u.used >= u.limit) throw new Forbidden("brain_daily_cap", `הגעת לתקרה היומית של המוח: ${u.limit} טיוטות. ממשיכים מחר.`);
    const title = String(d.title ?? "").replace(/\s+/g, " ").trim();
    if (!title || title.length > 120) throw new Forbidden("bad_input", "כותרת: 1 עד 120 תווים");
    const raw = Array.isArray(d.body) ? d.body.map(String) : String(d.body ?? "").split("\n");
    const lines = raw.map((l) => l.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trimEnd()).filter((l, i, a) => l.trim() || (i > 0 && a[i - 1]!.trim()));
    if (!lines.length || lines.length > 80 || lines.some((l) => l.length > 600) || lines.join("").length > 12_000) throw new Forbidden("bad_input", "תוכן: עד 80 שורות, עד 600 תווים בשורה");
    const body = [note, ...lines];
    if (d.outputId !== undefined && d.outputId !== null && d.outputId !== "") {
      const r = this.sql.exec("SELECT * FROM outputs WHERE id = ?", String(d.outputId))[0];
      if (!r) throw new Forbidden("not_found", "תוצר לא קיים");
      const o = this.row(r);
      if (o.status !== "draft") throw new Forbidden("not_draft", "אפשר לכתוב רק לתוך טיוטה");
      this.sql.exec("UPDATE outputs SET title = ?, body = ? WHERE id = ?", title, JSON.stringify(body), o.id);
      this.core.audit.append({ actor: by, action: "brain.draft", target: o.id, result: "ok", detail: { kind: o.kind, title } });
      this.countBrain();
      return { ...o, title, body };
    }
    const kind = String(d.kind ?? "") as OutputKind;
    const agentId = DRAFT_AGENT[kind];
    if (!agentId) throw new Forbidden("bad_kind", "סוג לא נתמך: תסריט, סרטון, תוכנית, ניתוח או סיכום");
    const agent = this.core.agents.get(agentId) ?? this.core.agents.get("manager");
    if (!agent) throw new Forbidden("no_org", "עדיין לא הוקם מבנה ארגוני");
    const o = this.add({ agentId: agent.id, dept: agent.departmentId, kind, title, body, status: "draft" });
    this.core.audit.append({ actor: by, action: "brain.draft", target: o.id, result: "ok", detail: { kind, title } });
    this.countBrain();
    return o;
  }
  /**
   * The brain working by itself: takes the open simulation drafts (a small batch, within the daily
   * cap) and writes each one with the model. Stops on the kill switch. Each draft stays a draft.
   */
  async brainRun(brain: Brain, by: string): Promise<{ written: Output[]; errors: string[]; left: number }> {
    const written: Output[] = [];
    const errors: string[] = [];
    if (this.core.control.killSwitch) return { written, errors: ["עצירת חירום פעילה"], left: 0 };
    const t = this.openTasks();
    const room = Math.max(0, t.brain.limit - t.brain.used);
    const batch = t.drafts.slice(0, Math.min(DECISIONS.brainBatch, room));
    const goals = t.goals.map((g) => `· ${g.title}`).join("\n");
    for (const o of batch) {
      if (this.core.control.killSwitch) break;
      const brief = o.body.filter((l) => l !== NO_BRAIN).join("\n");
      const prompt = [`סוג: ${KIND_HE[o.kind]}`, `נושא: ${o.title}`, brief && `פרטים:\n${brief}`, goals && `מטרות השבוע:\n${goals}`, "כתוב את הטיוטה."].filter(Boolean).join("\n\n");
      try {
        const text = await brain.write(BRAIN_SYSTEM, prompt);
        const { title, body } = parseDraft(text, o.title);
        written.push(this.saveDraft({ outputId: o.id, title, body }, by, AUTO_NOTE(`${brain.provider} · ${brain.model}`)));
      } catch (e) {
        const msg = e instanceof BrainError || e instanceof Forbidden ? e.message : "שגיאה לא צפויה";
        errors.push(msg);
        await this.core.audit.append({ actor: by, action: "brain.draft", target: o.id, result: "error", detail: { error: msg } });
        // A refused key or a rate limit will fail the same way for the rest of the batch.
        if (e instanceof BrainError && (e.code === "bad_key" || e.code === "rate_limit" || e.code === "network")) break;
        if (e instanceof Forbidden) break;
      }
    }
    return { written, errors, left: Math.max(0, t.drafts.length + t.more - written.length) };
  }
  /** A new draft the owner asked for in the chat, written now by the brain. Counts toward the daily cap. */
  async writeNew(brain: Brain, kind: OutputKind, topic: string, by: string): Promise<Output> {
    if (this.core.control.killSwitch) throw new Forbidden("kill_switch", "עצירת חירום פעילה");
    const u = this.brainUsage();
    if (u.used >= u.limit) throw new Forbidden("brain_daily_cap", `הגעת לתקרה היומית של המוח: ${u.limit} טיוטות. ממשיכים מחר.`);
    const goals = this.goals().map((g) => `· ${g.title}`).join("\n");
    const text = await brain.write(BRAIN_SYSTEM, [`סוג: ${KIND_HE[kind]}`, `נושא שהבעלים ביקש: ${topic}`, goals && `מטרות השבוע:\n${goals}`, "כתוב את הטיוטה."].filter(Boolean).join("\n\n"));
    const d = parseDraft(text, `${KIND_HE[kind]} · ${topic}`.slice(0, 120));
    return this.saveDraft({ kind, title: d.title, body: d.body }, by, AUTO_NOTE(`${brain.provider} · ${brain.model}`));
  }
  /** Rewrites a draft by the owner's instruction. Only drafts: anything waiting or published stays as it is. */
  async revise(brain: Brain, id: string, instruction: string, by: string): Promise<Output> {
    const o = this.get(id);
    if (!o) throw new Forbidden("not_found", "התוצר לא נמצא");
    if (o.status !== "draft") throw new Forbidden("not_draft", "אפשר לשנות רק טיוטה. מה שמחכה לאישור או פורסם נשאר כמו שהוא.");
    const u = this.brainUsage();
    if (u.used >= u.limit) throw new Forbidden("brain_daily_cap", `הגעת לתקרה היומית של המוח: ${u.limit} טיוטות. ממשיכים מחר.`);
    const cur = o.body.filter((l) => l !== NO_BRAIN && !l.startsWith("נכתב על ידי המוח")).join("\n");
    const text = await brain.write(BRAIN_SYSTEM, [`סוג: ${KIND_HE[o.kind]}`, `הטיוטה הנוכחית:\nכותרת: ${o.title}\n${cur}`, `מה הבעלים ביקש לשנות: ${instruction}`, "כתוב את הטיוטה המעודכנת במלואה."].join("\n\n"));
    const d = parseDraft(text, o.title);
    return this.saveDraft({ outputId: o.id, title: d.title, body: d.body }, by, AUTO_NOTE(`${brain.provider} · ${brain.model}`));
  }
  get(id: string): Output | undefined {
    const r = this.sql.exec("SELECT * FROM outputs WHERE id = ?", id)[0];
    return r ? this.row(r) : undefined;
  }
  /** Outputs waiting for the owner's approval (posts). */
  waiting(): Output[] {
    return this.sql.exec("SELECT * FROM outputs WHERE status = 'waiting' ORDER BY ts DESC LIMIT 10").map((r) => this.row(r));
  }
  kindHe(k: OutputKind) {
    return KIND_HE[k];
  }
  /** Runs the brain from the 15-minute alarm: during the day (Israel time), once every few hours. */
  async brainAuto(brain: Brain | null): Promise<boolean> {
    if (!brain || this.core.control.killSwitch) return false;
    const l = local(this.now());
    if (l.hour < DECISIONS.brainHours[0] || l.hour >= DECISIONS.brainHours[1]) return false;
    const last = Number(this.sql.exec("SELECT value FROM kv WHERE key = 'brain:auto'")[0]?.value ?? 0);
    if (this.now() - last < DECISIONS.brainEveryHours * 3_600_000) return false;
    this.sql.exec("INSERT INTO kv (key, value) VALUES ('brain:auto', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(this.now()));
    const r = await this.brainRun(brain, "brain");
    return r.written.length > 0;
  }
  private countBrain() {
    this.sql.exec("INSERT INTO kv (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1", `brain:${local(this.now()).day}`);
  }

  // ---------- goals ----------
  goals() {
    const ws = weekStart(this.now());
    return this.sql.exec("SELECT * FROM goals ORDER BY created_at").map((g) => {
      const m = METRICS[String(g.metric)] ?? METRICS.reports!;
      const q = (status?: string) =>
        Number(
          this.sql.exec<{ n: number }>(
            `SELECT COUNT(*) AS n FROM outputs WHERE dept = ? AND kind = ? AND day_no >= ?${status ? " AND status = ?" : ""}`,
            ...([String(g.dept), m.kind, ws.dayNo, ...(status ? [status] : [])] as (string | number)[]),
          )[0]?.n ?? 0,
        );
      return { id: String(g.id), dept: String(g.dept), title: String(g.title), metric: String(g.metric), metricLabel: m.label, target: Number(g.target), done: q(m.status), waiting: m.kind === "post" ? q("waiting") : 0, weekOf: ws.day };
    });
  }
  addGoal(g: { dept: string; title: string; metric: string; target: number }) {
    if (!METRICS[g.metric]) throw new Error("bad_metric");
    const id = newId("goal");
    this.sql.exec("INSERT INTO goals (id, dept, title, metric, target, created_at) VALUES (?,?,?,?,?,?)", id, g.dept, g.title, g.metric, g.target, this.now());
    return id;
  }
  removeGoal(id: string): boolean {
    return this.sql.exec("DELETE FROM goals WHERE id = ? RETURNING id", id).length === 1;
  }
  /** D-13: the weekly marketing goal the owner set, added once. */
  ensureDefaultGoals() {
    if (!this.core.agents.department("mkt")) return;
    if (this.sql.exec("SELECT value FROM kv WHERE key = 'goals_seeded'").length) return;
    this.sql.exec("INSERT INTO kv (key, value) VALUES ('goals_seeded', '1')");
    this.addGoal({ dept: "mkt", title: "פוסטים בשבוע (כל פוסט הוא סרטון)", metric: "posts_published", target: DECISIONS.weeklyPostTarget });
  }

  // ---------- runs ----------
  async runSteps(taskId: string, goal: string, plan: Step[], keyPrefix?: string): Promise<StepResult[]> {
    const results: StepResult[] = [];
    let i = 0;
    for (const st of plan) {
      i++;
      const r = await this.core.gate.execute(
        { taskId, agentId: st.agentId, action: st.action, target: st.target, params: { ...st.params, goal }, space: "business", estimatedCost: 0, idempotencyKey: keyPrefix ? `${keyPrefix}:${i}` : crypto.randomUUID() },
        { reason: st.label, risk: "", alternatives: [] },
      );
      results.push({ step: st.label, agentId: st.agentId, action: st.action, target: st.target, status: r.status, reason: r.status === "blocked" ? r.reason : undefined });
    }
    return results;
  }

  /** A content day: script, video, review, then a post that waits for the owner's approval. */
  async contentRun(day: string): Promise<{ results: StepResult[]; post?: Output }> {
    const taskId = `content_${day}`;
    const label = local(this.now()).day; // what the owner reads; `day` is the run's key
    const goal = `פוסט וידאו ליום ${HE_WEEKDAY[local(this.now()).weekday]} ${heDate(label)}`;
    const results = await this.runSteps(taskId, goal, CONTENT_PLAN, `content:${day}`);
    this.recordSteps(taskId, goal, results);
    if (results.some((r) => r.status !== "executed" && r.status !== "duplicate")) return { results };
    const req = { taskId, agentId: "marketing_manager", action: "social.publish", target: "instagram", params: { day, kind: "video" }, space: "business" as const, estimatedCost: 0, idempotencyKey: `publish:${day}` };
    const r = await this.core.gate.execute(req, { reason: `פוסט וידאו לפי לוח הפרסום (${heDate(label)})`, risk: "פרסום ציבורי. בסימולציה: לא יוצא החוצה, מתאם דמה.", alternatives: ["לדחות", "לבקש שינויים בצ׳אט"] });
    results.push({ step: "מנהל השיווק מבקש לפרסם", agentId: "marketing_manager", action: req.action, target: req.target, status: r.status, approvalId: r.status === "approval_required" ? r.approvalId : undefined });
    if (r.status !== "approval_required") return { results };
    const post = this.add({
      agentId: "marketing_manager", dept: "mkt", kind: "post", title: `פוסט וידאו · ${HE_WEEKDAY[local(this.now()).weekday]} ${heDate(label)}`,
      body: ["הפוסט מחכה לאישור שלך לפני פרסום.", "הסרטון והתסריט הם טיוטות סימולציה: " + NO_BRAIN], status: "waiting", taskId, approvalId: r.approvalId, req,
    });
    return { results, post };
  }

  /** After the owner decides on a post: approved runs it once through the gate; rejected is recorded. */
  async afterDecision(approvalId: string, decision: "approve" | "reject", hooks: { published?: (o: Output & { req?: unknown }, output: unknown) => void; rejected?: (o: Output) => void } = {}) {
    const o = this.byApproval(approvalId);
    if (!o || o.status !== "waiting") return undefined;
    if (decision === "reject") { this.setStatus(o.id, "rejected"); hooks.rejected?.(o); return "rejected"; }
    const r = await this.core.gate.execute(o.req as never, { reason: o.title });
    if (r.status === "executed" || r.status === "duplicate") {
      this.setStatus(o.id, "published");
      hooks.published?.(o, r.status === "executed" ? r.output : r.previous.output);
      return "published";
    }
    return r.status;
  }

  // ---------- reports (built only from the system's own records) ----------
  reportLines(hours: number): string[] {
    const since = this.now() - hours * 3_600_000;
    const rows = this.sql.exec<{ actor: string; action: string; result: string; ts: number }>("SELECT actor, action, result, ts FROM audit WHERE ts >= ? AND actor LIKE 'agent:%'", since);
    const done = rows.filter((r) => r.result === "succeeded");
    const blocked = rows.filter((r) => String(r.result).startsWith("blocked:"));
    const pending = this.core.approvals.list(200).filter((a) => a.status === "pending").length;
    const lines = ["הכול רץ בסימולציה: שום פעולה לא יצאה החוצה."];
    lines.push(`פעולות שבוצעו: ${done.length} · נחסמו: ${blocked.length} · ממתינות לאישורך עכשיו: ${pending}`);
    const byDept = new Map<string, number>();
    for (const r of done) {
      const d = this.core.agents.get(String(r.actor).slice(6))?.departmentId;
      if (d) byDept.set(d, (byDept.get(d) ?? 0) + 1);
    }
    for (const [d, n] of [...byDept].sort((a, b) => b[1] - a[1])) lines.push(`${this.core.agents.department(d)?.name ?? d}: ${n} פעולות`);
    if (hours > 24) {
      const top = [...byDept].sort((a, b) => b[1] - a[1])[0];
      if (top) lines.push(`הכי פעילה: ${this.core.agents.department(top[0])?.name ?? top[0]}`);
      const why = new Map<string, number>();
      for (const r of blocked) why.set(String(r.result).slice(8), (why.get(String(r.result).slice(8)) ?? 0) + 1);
      const heWhy: Record<string, string> = { agent_paused: "סוכן מושהה", agent_off: "סוכן כבוי", kill_switch: "עצירת חירום", not_allowed: "אין הרשאה", target_not_allowed: "יעד לא מורשה", policy_denied: "אסור במדיניות", space_denied: "מידע אסור", budget: "תקציב" };
      for (const [k, n] of why) lines.push(`נתקע: ${heWhy[k] ?? "סיבה אחרת"} (${n})`);
    }
    for (const g of this.goals()) lines.push(`יעד השבוע: ${g.title} · ${g.done} מתוך ${g.target}${g.waiting ? ` (${g.waiting} מחכים לאישורך)` : ""}`);
    const alerts = Number(this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM alerts WHERE at >= ?", since)[0]?.n ?? 0);
    lines.push(`התראות בתקופה: ${alerts}`);
    const lim = this.core.budget.getLimit("system");
    lines.push(`הוצאה החודש: ${this.core.budget.usage("system").spentMonth} ₪${lim ? ` מתוך ${lim.monthly} ₪` : ""}`);
    if (!rows.length) lines.push("לא הייתה פעילות של סוכנים בתקופה הזו.");
    return lines;
  }

  async report(kind: "daily" | "rollup", key: string): Promise<{ status: string; output?: Output }> {
    const target = kind === "daily" ? "daily-report" : "rollup-report";
    const r = await this.core.gate.execute(
      { taskId: `${kind}_${key}`, agentId: "manager", action: "report.write", target, params: { kind, key }, space: "business", estimatedCost: 0, idempotencyKey: `${kind}:${key}` },
      { reason: kind === "daily" ? "דוח יומי" : "דוח מאוחד ל-3 ימים", risk: "", alternatives: [] },
    );
    if (r.status !== "executed") return { status: r.status };
    const today = local(this.now()).day;
    const output = this.add({
      agentId: "manager", dept: "mgmt", kind: "report", status: "draft", taskId: `${kind}_${key}`,
      title: kind === "daily" ? `דוח יומי · ${heDate(today)}` : `דוח מאוחד ל-3 ימים · ${heDate(today)}`,
      body: this.reportLines(kind === "daily" ? 24 : 72),
    });
    return { status: r.status, output };
  }

  /** The weekly inspiration report. */
  async researchRun(key: string): Promise<{ results: StepResult[]; report?: Output }> {
    const taskId = `research_${key}`;
    const results = await this.runSteps(taskId, "דוח השראה שבועי", RESEARCH_PLAN, `research:${key}`);
    const wrote = results.find((r) => r.target === "inspiration-report");
    if (wrote?.status !== "executed") return { results };
    const report = this.add({ agentId: "market_research", dept: "data", kind: "report", status: "draft", taskId, title: `דוח השראה · ${heDate(local(this.now()).day)}`, body: this.insp.reportLines() });
    return { results, report };
  }

  // ---------- schedule ----------
  private ran(key: string) {
    return this.sql.exec("SELECT key FROM schedule_runs WHERE key = ?", key).length > 0;
  }
  private mark(key: string, result: string) {
    this.sql.exec("INSERT INTO schedule_runs (key, at, result) VALUES (?,?,?) ON CONFLICT(key) DO NOTHING", key, this.now(), result);
  }
  /** Last time each scheduled job ran, for the settings screen. */
  lastRuns(): { key: string; at: number; result: string }[] {
    return this.sql.exec<{ key: string; at: number; result: string }>("SELECT key, at, result FROM schedule_runs ORDER BY at DESC LIMIT 6").map((r) => ({ key: String(r.key), at: Number(r.at), result: String(r.result) }));
  }

  /** Runs whatever is due now. Called by the Durable Object alarm. Each job runs at most once per day. */
  async tick(): Promise<string[]> {
    const done: string[] = [];
    const now = this.now();
    const l = local(now);
    this.purge();
    this.staleApprovals();
    if (!this.core.agents.list().length) return done;
    this.ensureDefaultGoals();
    // While the emergency stop is on, nothing is started and nothing is marked: it runs after the release, the same day.
    if (this.core.control.killSwitch) return done;
    if (l.hour >= DECISIONS.dailyReportHour && !this.ran(`daily:${l.day}`)) {
      const r = await this.report("daily", l.day);
      this.mark(`daily:${l.day}`, r.status);
      done.push(`daily:${r.status}`);
    }
    if (l.hour >= DECISIONS.dailyReportHour && l.dayNo % DECISIONS.rollupEveryDays === 0 && !this.ran(`rollup:${l.day}`)) {
      const r = await this.report("rollup", l.day);
      this.mark(`rollup:${l.day}`, r.status);
      done.push(`rollup:${r.status}`);
    }
    if (l.weekday === DECISIONS.researchDay && l.hour >= DECISIONS.researchHour && !this.ran(`research:${l.day}`)) {
      const r = await this.researchRun(l.day);
      const status = r.report ? "executed" : r.results.find((x) => x.status !== "executed")?.status ?? "blocked";
      this.mark(`research:${l.day}`, status);
      done.push(`research:${status}`);
    }
    if (DECISIONS.contentDays.includes(l.weekday) && l.hour >= DECISIONS.contentHour && !this.ran(`content:${l.day}`)) {
      const r = await this.contentRun(l.day);
      const status = r.post ? "waiting" : r.results.find((x) => x.status !== "executed")?.status ?? "executed";
      this.mark(`content:${l.day}`, status);
      done.push(`content:${status}`);
    }
    return done;
  }

  /** D-12: a request waiting more than 24 hours raises one alert. */
  staleApprovals() {
    const cut = this.now() - DECISIONS.approvalStaleHours * 3_600_000;
    for (const a of this.core.approvals.list(200)) {
      if (a.status !== "pending" || a.createdAt > cut) continue;
      if (this.sql.exec("INSERT INTO kv (key, value) VALUES (?, '1') ON CONFLICT(key) DO NOTHING RETURNING key", `stale:${a.id}`).length) {
        this.core.alerts.notify({ kind: "approval_stale", severity: "warning", message: `בקשה מחכה לאישורך יותר מ-${DECISIONS.approvalStaleHours} שעות: ${a.details.action}`, ref: a.id, at: this.now() });
      }
    }
  }

  /** When each job runs next, for the settings screen. */
  nextRuns(): { daily: string; rollup: string; content: string; research: string } {
    const now = this.now();
    const find = (ok: (l: ReturnType<typeof local>) => boolean, hour: number) => {
      for (let i = 0; i < 9; i++) {
        const l = local(now + i * 86_400_000);
        if (ok(l) && (i > 0 || l.hour < hour)) return `${HE_WEEKDAY[l.weekday]} ${heDate(l.day)} ב-${String(hour).padStart(2, "0")}:00`;
      }
      return "";
    };
    return {
      daily: find(() => true, DECISIONS.dailyReportHour),
      rollup: find((l) => l.dayNo % DECISIONS.rollupEveryDays === 0, DECISIONS.dailyReportHour),
      content: find((l) => DECISIONS.contentDays.includes(l.weekday), DECISIONS.contentHour),
      research: find((l) => l.weekday === DECISIONS.researchDay, DECISIONS.researchHour),
    };
  }
}

function summaryLines(results: StepResult[], core: Core): string[] {
  const ok = results.filter((r) => r.status === "executed").length;
  const blocked = results.filter((r) => r.status === "blocked");
  const lines = [`${ok} צעדים בוצעו בסימולציה, ${blocked.length} נחסמו.`];
  for (const b of blocked) lines.push(`נחסם: ${b.step} (${core.agents.get(b.agentId)?.role ?? b.agentId})`);
  return lines;
}
