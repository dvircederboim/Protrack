// MCP server (Streamable HTTP, JSON responses) for external assistants.
// What an assistant may do is fixed here AND enforced by the core:
//   read status / agents / pending approvals / activity, send a goal to the main manager,
//   pause or turn off an agent, engage the emergency stop.
// It can never approve, reject, change permissions, activate an agent or resume after a stop:
// those need the owner's passkey in the HUD. Everything it does is in the audit log.

import type { Core } from "../../packages/core/src/index";
import { Forbidden, type Actor } from "../../packages/core/src/types";
import { runGoal } from "./seed";
import type { Work } from "./work";

const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26"];

const ACTION: Record<string, string> = {
  "model.generate": "ניסוח בעזרת מודל", "report.write": "כתיבת דוח", "task.assign": "הקצאת משימה", "social.publish": "פרסום ברשתות",
  "analytics.read": "קריאת נתוני אתר", "memory.read": "קריאה מהזיכרון", "payment.send": "תשלום", "kill_switch.engage": "עצירת חירום",
  "kill_switch.release": "חידוש פעילות", "agent.mode": "שינוי מצב סוכן", "approval.approve": "אישור", "approval.reject": "דחייה",
};
const MODE: Record<string, string> = { off: "כבוי", paused: "מושהה", simulation: "סימולציה", active: "פעיל" };

const TOOLS = [
  { name: "get_status", description: "מצב חדר הבקרה: עצירת חירום, סוכני פיילוט, בקשות שממתינות לאישור הבעלים, עלות היום.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_agents", description: "רשימת הסוכנים: מחלקה, מצב (כבוי/מושהה/סימולציה/פעיל), האם בפיילוט.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_pending_approvals", description: "בקשות שממתינות לאישור הבעלים. קריאה בלבד: רק הבעלים מאשר, במסך, עם מפתח גישה.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "recent_activity", description: "הפעילות האחרונה מיומן הביקורת.", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50 } }, additionalProperties: false } },
  { name: "send_goal_to_manager", description: "שולח מטרה למנהל הראשי. כל צעד עובר בשכבת ההרשאות; פעולות רגישות יחכו לאישור הבעלים.", inputSchema: { type: "object", properties: { text: { type: "string", minLength: 1, maxLength: 300 } }, required: ["text"], additionalProperties: false } },
  { name: "set_agent_mode", description: "משהה או מכבה סוכן. אי אפשר להפעיל סוכן מכאן: הפעלה רק אצל הבעלים.", inputSchema: { type: "object", properties: { agent_id: { type: "string" }, mode: { type: "string", enum: ["paused", "off"] } }, required: ["agent_id", "mode"], additionalProperties: false } },
  { name: "open_tasks", description: "מה מחכה למוח: טיוטות שעדיין אין בהן תוכן, יעדי השבוע, רעיונות מבנק ההשראה שעוד לא שומשו, והמתחרים במעקב. קריאה בלבד.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "save_draft", description: "שומר טקסט שכתבת כטיוטה בחדר הבקרה: לתוך טיוטה קיימת (output_id מתוך open_tasks) או כטיוטה חדשה מסוג תסריט, סרטון (תיאורי סצנות להדבקה ב-Flow של גוגל), תוכנית, ניתוח או סיכום. יש תקרה יומית. טיוטה לא מתפרסמת: הבעלים בודק ומאשר. בלי מספרים, מחירים או ציטוטים שלא קיבלת מהבעלים.", inputSchema: { type: "object", properties: { output_id: { type: "string" }, kind: { type: "string", enum: ["script", "video", "plan", "analysis", "summary"] }, title: { type: "string", minLength: 1, maxLength: 120 }, body: { type: "string", minLength: 1, maxLength: 12000 } }, required: ["title", "body"], additionalProperties: false } },
  { name: "emergency_stop", description: "עצירת חירום: חוסם את כל הסוכנים בשרת. חידוש רק אצל הבעלים עם מפתח גישה.", inputSchema: { type: "object", properties: { reason: { type: "string", maxLength: 200 } }, additionalProperties: false } },
];

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

export class McpServer {
  constructor(private core: Core, private work?: Work) {}

  async handle(req: Request, client: { clientId: string; name: string }): Promise<Response> {
    if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
    const text = await req.text();
    if (text.length > 64_000) return rpcError(null, -32600, "request too large");
    let msg: Rpc | Rpc[];
    try {
      msg = JSON.parse(text);
    } catch {
      return rpcError(null, -32700, "parse error");
    }
    const actor: Actor = { kind: "system", name: `assistant:${client.clientId}` };
    const list = Array.isArray(msg) ? msg : [msg];
    const out = [];
    for (const m of list) {
      if (m.id === undefined || m.id === null) continue; // notification
      out.push(await this.one(m, actor, client.name));
    }
    if (!out.length) return new Response(null, { status: 202 });
    return Response.json(Array.isArray(msg) ? out : out[0], { headers: { "cache-control": "no-store" } });
  }

  private async one(m: Rpc, actor: Actor, clientName: string) {
    const id = m.id ?? null;
    try {
      switch (m.method) {
        case "initialize": {
          const asked = String(m.params?.protocolVersion ?? "");
          return ok(id, {
            protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: "protrack-control", version: "1.0.0" },
            instructions: "חדר הבקרה של פרוטרק, במצב סימולציה. אתה יכול לשמש כמוח: open_tasks מראה מה מחכה, ו-save_draft שומר מה שכתבת כטיוטה. עובדים במנות קטנות כדי לחסוך: קריאה אחת של open_tasks, עד 4 טיוטות קצרות, ותקרה יומית. אפשר גם לקרוא מצב, לשלוח מטרה למנהל הראשי, להשהות סוכן ולהפעיל עצירת חירום. פרסום, אישורים, הרשאות והפעלה נשארים אצל הבעלים.",
          });
        }
        case "ping":
          return ok(id, {});
        case "tools/list":
          return ok(id, { tools: TOOLS });
        case "tools/call": {
          const name = String(m.params?.name ?? "");
          const args = (m.params?.arguments ?? {}) as Record<string, unknown>;
          try {
            const text = await this.call(name, args, actor, clientName);
            return ok(id, { content: [{ type: "text", text }] });
          } catch (e) {
            const msg = e instanceof Forbidden ? `נחסם: ${e.message}` : e instanceof Error ? e.message : String(e);
            await this.core.audit.append({ actor: actorName(actor), action: `assistant.${name}`, target: "system", result: "blocked", detail: { error: msg.slice(0, 200) } });
            return ok(id, { content: [{ type: "text", text: msg }], isError: true });
          }
        }
        default:
          return err(id, -32601, "method not found");
      }
    } catch (e) {
      return err(id, -32603, e instanceof Error ? e.message : "internal error");
    }
  }

  private async call(name: string, a: Record<string, unknown>, actor: Actor, clientName: string): Promise<string> {
    const c = this.core;
    const log = (target: string, detail?: Record<string, unknown>) => c.audit.append({ actor: actorName(actor), action: `assistant.${name}`, target, result: "ok", detail: { client: clientName, ...detail } });
    const roleOf = (id: string) => c.agents.get(id)?.role ?? id;
    switch (name) {
      case "get_status": {
        const agents = c.agents.list();
        const pilots = agents.filter((x) => x.pilot);
        const pend = c.approvals.list(100).filter((x) => x.status === "pending").length;
        const u = c.budget.usage("system");
        await log("system");
        return [
          `מצב: ${c.control.killSwitch ? "עצירת חירום פעילה" : "פועל, במצב סימולציה"}`,
          `סוכני פיילוט פעילים: ${pilots.filter((x) => x.mode === "simulation" || x.mode === "active").length} מתוך ${pilots.length}`,
          `סוכנים בסך הכל: ${agents.length}`,
          `בקשות שממתינות לאישור הבעלים: ${pend}`,
          `עלות היום: ${u.spentDay} יחידות סימולציה`,
          `מתאמים חיים: ${c.adapters.liveCount()}`,
        ].join("\n");
      }
      case "list_agents": {
        const dept = Object.fromEntries(c.agents.listDepartments().map((d) => [d.id, d.name]));
        await log("agents");
        const rows = c.agents.list().map((x) => `${x.role} (${x.id}) · ${dept[x.departmentId] ?? ""} · ${MODE[x.mode]}${x.pilot ? " · פיילוט" : ""}`);
        return rows.length ? rows.join("\n") : "עדיין לא הוקם מבנה ארגוני.";
      }
      case "list_pending_approvals": {
        const p = c.approvals.list(100).filter((x) => x.status === "pending");
        await log("approvals");
        if (!p.length) return "אין בקשות שממתינות לאישור.";
        return p.map((x) => `${roleOf(x.agentId)} · ${ACTION[x.details.action] ?? x.details.action} ← ${roleOf(x.details.target)} · ${x.details.reason}`).join("\n") + "\nרק הבעלים מאשר, במסך חדר הבקרה, עם מפתח גישה.";
      }
      case "recent_activity": {
        const n = Math.min(50, Math.max(1, Number(a.limit ?? 10) || 10));
        await log("audit", { limit: n });
        return c.audit
          .list(n * 2)
          .filter((e) => e.result !== "dispatched")
          .slice(-n)
          .reverse()
          .map((e) => `${new Date(e.ts).toISOString().slice(11, 16)} · ${e.actor.startsWith("agent:") ? roleOf(e.actor.slice(6)) : e.actor === "owner" ? "הבעלים" : "המערכת"} · ${ACTION[e.action] ?? e.action} · ${e.result}`)
          .join("\n");
      }
      case "send_goal_to_manager": {
        const text = String(a.text ?? "").trim();
        if (!text || text.length > 300) throw new Forbidden("bad_goal", "המטרה צריכה להיות בין 1 ל-300 תווים");
        if (c.control.killSwitch) throw new Forbidden("kill_switch", "עצירת חירום פעילה");
        await log("manager");
        const r = await runGoal(c, text);
        this.work?.recordSteps(r.taskId, text, r.results);
        return "המנהל הראשי קיבל את המטרה:\n" + r.results.map((s) => `${s.step}: ${s.status === "executed" ? "בוצע בסימולציה" : s.status === "approval_required" ? "ממתין לאישור הבעלים" : s.status === "blocked" ? "נחסם (" + s.reason + ")" : s.status}`).join("\n");
      }
      case "set_agent_mode": {
        const id = String(a.agent_id ?? "");
        const mode = String(a.mode ?? "");
        if (mode !== "paused" && mode !== "off") throw new Forbidden("bad_mode", "מותר רק להשהות או לכבות");
        if (!c.agents.get(id)) throw new Forbidden("agent_not_found", "סוכן לא קיים");
        await c.agents.setMode(actor, id, mode);
        return `${roleOf(id)} עבר למצב ${MODE[mode]}.`;
      }
      case "open_tasks": {
        if (!this.work) throw new Forbidden("unavailable", "לא זמין");
        const t = this.work.openTasks();
        await log("work");
        const out: string[] = [];
        out.push(`המוח היום: ${t.brain.used} מתוך ${t.brain.limit} טיוטות.`);
        out.push("טיוטות שמחכות לתוכן:");
        out.push(...(t.drafts.length ? t.drafts.map((d) => `· ${d.id} · ${d.title} · ${d.body.filter((l) => l.startsWith("המטרה:") || l.startsWith("·")).join(" ").slice(0, 160)}`) : ["· אין"]));
        if (t.more > 0) out.push(`· ועוד ${t.more}. קודם מסיימים את אלה.`);
        out.push("יעדי השבוע:");
        out.push(...(t.goals.length ? t.goals.map((g) => `· ${g.title}: ${g.done} מתוך ${g.target}`) : ["· אין"]));
        out.push("רעיונות מבנק ההשראה (ללמוד מבנה, לא להעתיק):");
        out.push(...(t.ideas.length ? t.ideas.map((i) => `· ${i.title}${i.hook ? ` · פתיחה: ${i.hook}` : ""}${i.note ? ` · ${i.note}` : ""}${i.competitor ? ` · ${i.competitor}` : ""}`) : ["· אין"]));
        out.push("מתחרים במעקב:");
        out.push(...(t.competitors.length ? t.competitors.map((x) => `· ${x.name}${x.note ? ` · ${x.note}` : ""} · ${x.links.map((l: { url: string }) => l.url).join(" ")}`) : ["· אין"]));
        out.push("הנחיה: כותבים בעברית, בקול של פרוטרק (חם, קצר, גוף שני). לא ממציאים נתונים, מחירים, ציטוטים או המלצות של לקוחות.");
        out.push("מבנה תסריט שהבעלים קבע: 1) פתיחה שתופסת. 2) תוכן מעניין בעל ערך (עצה כללית, בלי מספרים שלא קיבלת). 3) הפתרון שהבעלים נותן. 4) רק אז האפליקציה, בהקלטת מסך. 5) סיום: 'תגיבו <מילה>' (למשל תוכנית, סוכן), ולמגיבים תישלח הודעה אוטומטית שהבעלים יקבע. בלי 'חודש חינם' ובלי מחירים.");
        out.push("חיסכון: עד 4 טיוטות בכל פעם, טיוטה קצרה (עד 25 שורות), בלי לקרוא שוב את open_tasks בין טיוטה לטיוטה.");
        out.push("סרטון: כותבים תיאורי סצנות להדבקה ב-Flow של גוגל, באנגלית, אחד לכל צילום, בלי טקסט בתוך התמונה. הטקסט בעברית נוסף בעריכה.");
        return out.join("\n");
      }
      case "save_draft": {
        if (!this.work) throw new Forbidden("unavailable", "לא זמין");
        const o = this.work.saveDraft({ outputId: a.output_id, kind: a.kind, title: a.title, body: a.body }, actorName(actor));
        await log(o.id, { kind: o.kind });
        return `נשמר כטיוטה: ${o.title}. הבעלים יראה אותה במסך הבית, בעמודת התוצרים.`;
      }
      case "emergency_stop": {
        await c.control.engage(actor, String(a.reason ?? "עצירת חירום מעוזר חיצוני").slice(0, 200));
        return "עצירת חירום הופעלה. כל הסוכנים חסומים. חידוש רק אצל הבעלים, עם מפתח גישה.";
      }
      default:
        throw new Forbidden("unknown_tool", "כלי לא קיים");
    }
  }
}

function actorName(a: Actor) {
  return a.kind === "system" ? `system:${a.name}` : a.kind;
}
function ok(id: unknown, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}
function err(id: unknown, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}
function rpcError(id: unknown, code: number, message: string) {
  return Response.json(err(id, code, message), { status: 400 });
}
