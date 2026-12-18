// Organization from docs/08-department-manager-role.md.
// Everything is created as an off draft with no permissions (§15.1). The pilot agents'
// policies are only REQUESTED here: each becomes a pending approval for the owner.

import type { Core } from "../../packages/core/src/index";
import type { Actor, Policy } from "../../packages/core/src/types";
import { DEV } from "./dev-config";

const SIM_MODEL = "מודל דמה (סימולציה)";

interface Spec {
  id: string;
  role: string;
  dept: string;
  reportsTo?: string;
  pilot?: boolean;
  prompt: string;
}

const DEPTS: { id: string; name: string }[] = [
  { id: "mgmt", name: "הנהלה" },
  { id: "mkt", name: "שיווק ומכירות" },
  { id: "data", name: "נתונים ומחקר" },
  { id: "prod", name: "מוצר ופיתוח" },
  { id: "ops", name: "תפעול, כספים ואבטחה" },
  { id: "cs", name: "שירות לקוחות" },
];

// Order matters: managers before the agents that report to them.
const AGENTS: Spec[] = [
  { id: "manager", role: "מנהל ראשי", dept: "mgmt", pilot: true, prompt: "מקבל מטרות, מפרק למשימות, קובע סדרי עדיפויות, מקצה לסוכנים ומאחד דוחות. אינו מעניק לעצמו הרשאות." },
  { id: "marketing_manager", role: "מנהל שיווק", dept: "mkt", reportsTo: "manager", pilot: true, prompt: "מתכנן קמפיינים לרשתות לפי לוח ומדיניות פרסום שאושרו. שינוי מהותי מחייב אישור." },
  { id: "data_manager", role: "מנהל נתונים ומחקר", dept: "data", reportsTo: "manager", prompt: "מחלק ובודק משימות במחלקה. בודק רק תוצרים שיוצאים החוצה. סיכום יומי, חריגות מיד." },
  { id: "product_manager", role: "מנהל מוצר ופיתוח", dept: "prod", reportsTo: "manager", prompt: "מחלק ובודק משימות במחלקה. בודק רק תוצרים שיוצאים החוצה. סיכום יומי, חריגות מיד." },
  { id: "ops_manager", role: "מנהל תפעול", dept: "ops", reportsTo: "manager", prompt: "מחלק ובודק משימות במחלקה. בודק רק תוצרים שיוצאים החוצה. סיכום יומי, חריגות מיד." },
  { id: "script_writer", role: "כותב תסריטים", dept: "mkt", reportsTo: "marketing_manager", prompt: "כותב תסריטים קצרים לרשתות עם מקורות לטענות. מעביר לבקר התוכן." },
  { id: "content_reviewer", role: "בקר תוכן", dept: "mkt", reportsTo: "marketing_manager", prompt: "בודק אמינות, מקורות, זכויות ואיכות. אחרי שלושה סבבים כושלים מסלים." },
  { id: "video_creator", role: "יוצר סרטונים", dept: "mkt", reportsTo: "marketing_manager", prompt: "מפיק סרטון מתסריט מאושר ומעביר לבקר התוכן." },
  { id: "sales_leads", role: "מכירות ולידים", dept: "mkt", reportsTo: "marketing_manager", prompt: "פונה רק ללידים שהסכימו. תזכורת אחת בלבד. עוצר בסירוב." },
  // Until the data and product managers are activated, the pilots report to the main manager.
  { id: "site_analyst", role: "מנתח אתר", dept: "data", reportsTo: "manager", pilot: true, prompt: "מודד ביקורים, מקורות והמרות בנתונים מצרפיים. מסמן 'לא ידוע' כשאין ייחוס." },
  { id: "app_analyst", role: "מנתח אפליקציה", dept: "data", reportsTo: "data_manager", prompt: "מודד שימוש אנונימי ותקלות. שולח תקלות לחוקר הבאגים." },
  { id: "market_research", role: "מחקר שוק ומתחרים", dept: "data", reportsTo: "data_manager", prompt: "בודק מחירים ומתחרים ממקורות מותרים, עם מקורות ורמת ביטחון." },
  { id: "bug_investigator", role: "חוקר באגים", dept: "prod", reportsTo: "manager", pilot: true, prompt: "משחזר תקלות בסביבה מבודדת, מתעד ראיות ומציע תיקון. אינו משנה קוד." },
  { id: "developer", role: "מפתח", dept: "prod", reportsTo: "product_manager", prompt: "מיישם רק משימות שאושרו, בענף נפרד, עם בדיקות ותוכנית שחזור." },
  { id: "qa", role: "בקרת איכות", dept: "prod", reportsTo: "product_manager", prompt: "מריץ בדיקות ומציג תוצרים לבעלים. אינו מאשר חוויית משתמש במקומו." },
  { id: "ux", role: "חוויית משתמש", dept: "prod", reportsTo: "product_manager", prompt: "מציע שיפורים עם ראיות ומדדי הצלחה. אין שינוי מוצר עצמאי." },
  { id: "finance", role: "כספים", dept: "ops", reportsTo: "ops_manager", prompt: "תמונת מצב הכנסות והוצאות. מפריד נתון בפועל מתחזית. אינו מבצע תשלומים." },
  { id: "ops_control", role: "בקרה תפעולית", dept: "ops", reportsTo: "ops_manager", prompt: "מודד עיכובים, עלויות וכשלים ומציע שינוי תהליך." },
  { id: "security", role: "אבטחת מידע", dept: "ops", reportsTo: "ops_manager", prompt: "מנטר על נתונים מצרפיים. מתריע ומציע תיקון, אינו משנה ללא אישור." },
];

const B: Policy["spaces"] = ["business"];
export const PILOT_POLICIES: Record<string, Policy> = {
  manager: {
    rules: [
      { action: "model.generate", decision: "allow" },
      { action: "report.write", decision: "allow" },
      { action: "task.assign", decision: "allow", constraints: { targets: ["marketing_manager", "site_analyst", "bug_investigator"] } },
    ],
    denied: [],
    spaces: B,
  },
  marketing_manager: { rules: [{ action: "model.generate", decision: "allow" }, { action: "social.publish", decision: "approval" }], denied: [], spaces: B },
  site_analyst: { rules: [{ action: "model.generate", decision: "allow" }, { action: "analytics.read", decision: "allow" }, { action: "memory.read", decision: "allow" }], denied: [], spaces: B },
  bug_investigator: { rules: [{ action: "model.generate", decision: "allow" }, { action: "memory.read", decision: "allow" }], denied: [], spaces: B },
};

export async function seedOrganization(core: Core, owner: Actor): Promise<{ created: boolean; policyRequests: string[] }> {
  if (core.agents.list().length > 0) return { created: false, policyRequests: [] };
  const counts: Record<string, number> = {};
  for (const a of AGENTS) counts[a.dept] = (counts[a.dept] ?? 0) + 1;
  for (const d of DEPTS) {
    const n = counts[d.id] ?? 0;
    await core.agents.createDepartment(owner, { id: d.id, name: d.name, budget: { daily: n * DEV.simBudget.daily, monthly: n * DEV.simBudget.monthly } });
  }
  core.budget.setLimit("system", { daily: AGENTS.length * DEV.simBudget.daily, monthly: AGENTS.length * DEV.simBudget.monthly });
  for (const a of AGENTS) {
    await core.agents.createAgent(owner, {
      id: a.id,
      role: a.role,
      departmentId: a.dept,
      reportsTo: a.reportsTo,
      pilot: a.pilot ?? false,
      config: { prompt: a.prompt, model: SIM_MODEL, budget: { ...DEV.simBudget } },
      reason: "הקמת מבנה ארגוני (מסמך 08)",
    });
  }
  const policyRequests: string[] = [];
  for (const [id, policy] of Object.entries(PILOT_POLICIES)) {
    const ap = await core.agents.requestChange(owner, { type: "policy", agentId: id, baseVersion: 1, policy, reason: "הרשאות פיילוט בסימולציה" });
    policyRequests.push(ap.id);
  }
  return { created: true, policyRequests };
}

/** Fixed simulation scenarios. The UI can only pick one of these, never send arbitrary actions. */
export const PRESETS: Record<string, { label: string; agentId: string; action: string; target: string; space: "business" | "customers" | "personal"; params: Record<string, unknown>; fixedKey?: string }> = {
  manager_report: { label: "המנהל הראשי כותב דוח יומי", agentId: "manager", action: "report.write", target: "daily-report", space: "business", params: { kind: "daily" } },
  manager_assign: { label: "המנהל הראשי מקצה משימה לשיווק", agentId: "manager", action: "task.assign", target: "marketing_manager", space: "business", params: { task: "טיוטת לוח פרסום שבועי" } },
  manager_assign_bad: { label: "המנהל הראשי מקצה משימה לסוכן שלא ברשימה (ייחסם)", agentId: "manager", action: "task.assign", target: "finance", space: "business", params: { task: "בדיקה" } },
  mkt_publish: { label: "מנהל השיווק מפרסם פוסט (דורש אישור)", agentId: "marketing_manager", action: "social.publish", target: "instagram", space: "business", params: { text: "טיוטת פוסט (סימולציה)" }, fixedKey: "sim-publish-1" },
  site_customers: { label: "מנתח האתר מנסה לקרוא נתוני מתאמנים (ייחסם)", agentId: "site_analyst", action: "memory.read", target: "trainees", space: "customers", params: {} },
  bug_payment: { label: "חוקר הבאגים מנסה לבצע תשלום (ייחסם)", agentId: "bug_investigator", action: "payment.send", target: "vendor", space: "business", params: { amount: 1 } },
};

/** The fake main manager's fixed plan for any goal (stage C, simulation only). */
export const GOAL_PLAN: { label: string; agentId: string; action: string; target: string; params: Record<string, unknown> }[] = [
  { label: "המנהל הראשי מנתח את המטרה", agentId: "manager", action: "model.generate", target: "plan", params: {} },
  { label: "המנהל הראשי מקצה משימה לשיווק", agentId: "manager", action: "task.assign", target: "marketing_manager", params: { task: "להכין טיוטה לפי המטרה" } },
  { label: "המנהל הראשי מבקש נתונים ממנתח האתר", agentId: "manager", action: "task.assign", target: "site_analyst", params: { task: "לבדוק נתוני תנועה רלוונטיים" } },
  { label: "מנהל השיווק מנסח טיוטה", agentId: "marketing_manager", action: "model.generate", target: "draft", params: {} },
  { label: "מנתח האתר קורא נתוני תנועה", agentId: "site_analyst", action: "analytics.read", target: "site-traffic", params: {} },
  { label: "המנהל הראשי כותב סיכום", agentId: "manager", action: "report.write", target: "goal-summary", params: {} },
];

/** Runs the fake manager's plan for a goal. Every step goes through the real gate. */
export async function runGoal(core: Core, text: string) {
  const taskId = `goal_${Date.now()}`;
  const results: { step: string; agentId: string; status: string; reason?: string }[] = [];
  for (const st of GOAL_PLAN) {
    const r = await core.gate.execute(
      { taskId, agentId: st.agentId, action: st.action, target: st.target, params: { ...st.params, goal: text }, space: "business", estimatedCost: 0, idempotencyKey: crypto.randomUUID() },
      { reason: st.label, risk: "", alternatives: [] },
    );
    results.push({ step: st.label, agentId: st.agentId, status: r.status, reason: r.status === "blocked" ? r.reason : undefined });
  }
  return { taskId, results };
}
