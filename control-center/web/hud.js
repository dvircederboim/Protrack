"use strict";
// Protrack control center — home screen: the main manager in the middle, department managers around it,
// each department manager with its own agents. Plain JS, no build step.
// CSP forbids inline styles and handlers: markup uses classes, positions are set via el.style,
// and all clicks go through one delegated listener ([data-act]).

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Hebrew labels ----------
const ACTION = {
  "model.generate": "ניסוח בעזרת מודל (דמה)", "report.write": "כתיבת דוח", "task.assign": "הקצאת משימה", "social.publish": "פרסום ברשתות",
  "analytics.read": "קריאת נתוני אתר", "memory.read": "קריאה מהזיכרון", "payment.send": "תשלום", "message.send": "שליחת הודעה", "code.push": "שינוי קוד",
  "kill_switch.engage": "עצירת חירום", "kill_switch.release": "חידוש פעילות", "agent.mode": "שינוי מצב סוכן", "agent.create": "יצירת סוכן",
  "department.create": "יצירת מחלקה", "agent.policy.request": "בקשת הרשאות", "agent.policy.apply": "החלת הרשאות", "agent.policy": "שינוי הרשאות",
  "agent.activate": "הפעלת סוכן", "assistant.connect": "חיבור עוזר חיצוני", "assistant.revoke": "ניתוק עוזר חיצוני", "assistant.key_created": "יצירת מפתח אישי לעוזר", "assistant.deny": "דחיית חיבור עוזר", "assistant.get_status": "עוזר: קריאת מצב", "assistant.list_agents": "עוזר: רשימת סוכנים", "assistant.list_pending_approvals": "עוזר: בקשות ממתינות", "assistant.recent_activity": "עוזר: יומן פעילות", "assistant.send_goal_to_manager": "עוזר: מטרה למנהל", "assistant.set_agent_mode": "עוזר: שינוי מצב סוכן", "assistant.emergency_stop": "עוזר: עצירת חירום", "assistant.open_tasks": "עוזר: קריאת משימות פתוחות", "assistant.save_draft": "עוזר: שמירת טיוטה", "brain.draft": "המוח כתב טיוטה", "competitor.edit": "עריכת מתחרה", "agent.rollback": "שחזור גרסה", "agent.relations": "שינוי שיוך למנהל", "agent.profile": "עדכון שם או פיילוט", "agent.update_config": "עדכון הגדרות", "agent.archive": "ארכוב סוכן",
  "competitor.add": "הוספת מתחרה", "competitor.delete": "מחיקת מתחרה", "inspiration.add": "שמירה בבנק ההשראה", "inspiration.delete": "מחיקה מבנק ההשראה",
  "goal.create": "הוספת יעד", "goal.delete": "מחיקת יעד", "budget.set": "שינוי תקציב", "department.budget": "שינוי תקציב מחלקה",
  "approval.approve": "אישור", "approval.reject": "דחייה", "auth.login": "כניסה", "auth.passkey_registered": "רישום מפתח גישה",
  "auth.recovery_code_used": "כניסה עם קוד שחזור", recover: "שחזור אחרי קריסה",
  "social.private_reply": "הודעה פרטית למגיב", "carousel.create": "פוסט גלילה חדש", "reply.settings": "הגדרות מענה אוטומטי", "webhook.refused": "התראה מאינסטגרם נדחתה",
};
const REASON = {
  kill_switch: "עצירת חירום", agent_off: "הסוכן כבוי", agent_paused: "הסוכן מושהה", agent_unknown: "סוכן לא קיים", policy_denied: "אסור במדיניות",
  not_allowed: "אין הרשאה לפעולה", space_denied: "אין הרשאה למידע הזה", target_not_allowed: "יעד לא מורשה", rate_limit: "חריגה ממכסה יומית",
  approval_rejected: "נדחה על ידך", approval_race: "האישור כבר נוצל", budget: "אין תקציב", no_adapter: "אין חיבור", idempotency_conflict: "התנגשות בקשות",
  in_progress: "כבר בביצוע", agent_cannot_create_agent: "סוכן לא יוצר סוכן", owner_only: "רק הבעלים", no_matching_approval: "אין אישור מתאים",
};
const RESULT = { ok: "בוצע", blocked: "נחסם", dispatched: "נשלח לביצוע", succeeded: "בוצע בסימולציה", approval_required: "ממתין לאישורך", duplicate: "כבר בוצע, לא חוזר", pending: "ממתין לאישור", unknown: "תוצאה לא ידועה", "failed:transient": "נכשל זמנית", "failed:permanent": "נכשל" };
const TARGET = { script: "תסריט", video: "סרטון", review: "חוות דעת", "dept-summary": "סיכום מחלקה", instagram: "אינסטגרם", "daily-report": "דוח יומי", trainees: "נתוני מתאמנים", vendor: "ספק", plan: "תוכנית", draft: "טיוטה", "site-traffic": "נתוני תנועה", "goal-summary": "סיכום מטרה", "rollup-report": "דוח מאוחד", "inspiration-bank": "בנק ההשראה", "inspiration-report": "דוח השראה", system: "המערכת", owner: "הבעלים", "owner-notes": "הערות אישיות" };
const MODE = { off: "כבוי", paused: "מושהה", simulation: "סימולציה", active: "פעיל" };
const STATUS = { pending: "ממתין", approved: "אושר", rejected: "נדחה", expired: "פג תוקף", consumed: "נוצל", revoked: "בוטל" };
const DECISION = { allow: "מותר", preapproved: "מאושר מראש", approval: "דורש אישור" };
const ENV = { dev: "פיתוח", test: "בדיקות", staging: "טרום-ייצור", prod: "ייצור" };

// ---------- state ----------
const REPLY_RESULT = { sent: "נשלח", off: "דולג: המענה כבוי", too_old: "דולג: עברו 7 ימים", already: "דולג: כבר קיבל", cap: "דולג: הגיע לתקרה", unknown_outcome: "לא ידוע אם נשלח", failed: "נכשל", other_word: "דולג: מילה אחרת", not_marked: "דולג: פוסט בלי מענה", own_comment: "דולג: תגובה שלך", seen: "דולג: כבר טופל" };
const replyResultHe = (r) => r.startsWith("blocked:") ? "נחסם: " + (REASON[r.slice(8)] || r.slice(8)) : REPLY_RESULT[r] || r;
const DEFAULT_REPLY = "היי, תודה שהגבת!\nProTrack זו מערכת למאמנים אונליין: אתה בונה תוכנית פעם אחת, המתאמן רואה אותה בטלפון, ואתה רואה מי התאמן ומי צריך דחיפה.\nאפשר להיכנס ולראות איך זה נראה כאן:\nhttps://dvircederboim.github.io/Protrack/\nכמה מתאמנים אונליין יש לך היום? אשמח להראות לך איך זה ייראה אצלך.";
const S = { slides: [], uploading: 0, session: null, st: null, tab: "home", open: "mkt", lastSeq: 0, queue: [], running: false, log: [], chat: [], timers: [], built: false, panelSig: "", mapSig: "", openOut: new Set(), outSig: "" };

// ---------- network ----------
async function api(path, data) {
  const r = await fetch(path, data === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.message || j.error || "HTTP " + r.status); e.code = j.error; throw e; }
  return j;
}
const b64u = {
  enc(buf) { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  dec(str) { const p = str.replace(/-/g, "+").replace(/_/g, "/"); const b = atob(p + "===".slice((p.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)).buffer; },
};
async function createPasskey(o) {
  const c = await navigator.credentials.create({ publicKey: { ...o, challenge: b64u.dec(o.challenge), user: { ...o.user, id: b64u.dec(o.user.id) }, excludeCredentials: (o.excludeCredentials || []).map((x) => ({ ...x, id: b64u.dec(x.id) })) } });
  return { id: c.id, rawId: b64u.enc(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults(), authenticatorAttachment: c.authenticatorAttachment || undefined,
    response: { clientDataJSON: b64u.enc(c.response.clientDataJSON), attestationObject: b64u.enc(c.response.attestationObject), transports: c.response.getTransports ? c.response.getTransports() : [] } };
}
async function getPasskey(o) {
  const c = await navigator.credentials.get({ publicKey: { ...o, challenge: b64u.dec(o.challenge), allowCredentials: (o.allowCredentials || []).map((x) => ({ ...x, id: b64u.dec(x.id) })) } });
  return { id: c.id, rawId: b64u.enc(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults(), authenticatorAttachment: c.authenticatorAttachment || undefined,
    response: { clientDataJSON: b64u.enc(c.response.clientDataJSON), authenticatorData: b64u.enc(c.response.authenticatorData), signature: b64u.enc(c.response.signature), userHandle: c.response.userHandle ? b64u.enc(c.response.userHandle) : undefined } };
}
async function stepUp() {
  say("נדרש אימות מפתח גישה…");
  const o = await api("/auth/stepup/options", {});
  await api("/auth/stepup/verify", { response: await getPasskey(o) });
  say("אומת.");
}
/** Runs an action; if the server asks for a fresh passkey, asks once and retries. */
async function act(path, data) {
  try { return await api(path, data); } catch (e) { if (e.code !== "step_up_required") throw e; await stepUp(); return api(path, data); }
}
function say(t, bad) { const m = $("#msg"); m.textContent = t || ""; m.classList.toggle("bad", !!bad); }

// ---------- labels ----------
function agentName(id) { return (S.st?.agents.find((a) => a.id === id) || {}).role || id; }
function actorHe(a) { return a === "owner" ? "אתה" : a.startsWith("agent:") ? agentName(a.slice(6)) : a.startsWith("system:assistant:") ? "עוזר חיצוני" : "המערכת"; }
const SPACE = { business: "המרחב העסקי", customers: "מרחב הלקוחות", personal: "המרחב האישי" };
function targetHe(t) {
  if (S.st?.agents.some((a) => a.id === t)) return agentName(t);
  const d = S.st?.departments.find((x) => x.id === t); if (d) return "מחלקת " + d.name;
  if (/^apr_/.test(t)) return "בקשת אישור";
  if (/^goal_/.test(t)) return "יעד";
  if (/^comp_/.test(t)) return "מתחרה";
  if (/^idea_/.test(t)) return "פריט השראה";
  if (/^out_/.test(t)) return "תוצר";
  if (t === "work") return "המשימות הפתוחות";
  if (/^cl_/.test(t)) return "עוזר חיצוני";
  if (t === "manager") return "המנהל הראשי";
  if (t === "agents") return "רשימת הסוכנים";
  if (t === "approvals") return "הבקשות הממתינות";
  if (t === "audit") return "יומן הביקורת";
  return TARGET[t] || SPACE[t] || t;
}
/** Server alert texts embed technical ids; show them in Hebrew. */
function heFix(text) {
  return String(text).replace(/[A-Za-z][A-Za-z0-9_.:-]*/g, (tok) => {
    if (ACTION[tok]) return ACTION[tok];
    if (tok.startsWith("agent:")) return agentName(tok.slice(6));
    if (tok.startsWith("dept:")) return targetHe(tok.slice(5));
    if (tok === "system") return "המערכת";
    const h = targetHe(tok); return h === tok ? "מזהה" : h;
  });
}
function resultHe(r) { if (r.startsWith("blocked:")) return "נחסם: " + (REASON[r.slice(8)] || r.slice(8)); return RESULT[r] || r; }
function eventText(e) { return `${actorHe(e.actor)} · ${ACTION[e.action] || e.action}${e.target && e.target !== "system" ? " ← " + targetHe(e.target) : ""} · ${resultHe(e.result)}`; }
const time = (t) => new Date(t).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });


// ---------- organization helpers ----------
const isOn = (a) => !!a && (a.mode === "simulation" || a.mode === "active");
const SLOTS = [
  { id: "mkt", x: 600, y: 62 },
  { id: "data", x: 612, y: 262 },
  { id: "prod", x: 120, y: 62 },
  { id: "ops", x: 108, y: 262 },
  { id: "cs", x: 360, y: 440 },
];
/** Base slots plus one place on top of the map for the first department the owner adds. */
function slots() {
  const extra = (S.st?.departments || []).filter((d) => d.id !== "mgmt" && !SLOTS.some((s) => s.id === d.id));
  return extra.length ? [...SLOTS, { id: extra[0].id, x: 360, y: 52 }] : SLOTS;
}
/** Every department but the main manager's, in a stable order: the five known ones first. */
function allDepts() {
  const ds = (S.st?.departments || []).filter((d) => d.id !== "mgmt");
  return [...SLOTS.map((s) => s.id).filter((id) => ds.some((d) => d.id === id)), ...ds.map((d) => d.id).filter((id) => !SLOTS.some((s) => s.id === id))];
}
const M = { W: 720, H: 500, cx: 360, cy: 235, r: 92, cw: 212, ch: 96 };
/** Department manager: the agent of the department that reports to the main manager. */
function deptManager(deptId) { return S.st?.agents.find((a) => a.departmentId === deptId && a.reportsTo === "manager"); }
function deptAgents(deptId) { const m = deptManager(deptId); return (S.st?.agents || []).filter((a) => a.departmentId === deptId && a !== m && a.lifecycle !== "archived"); }
function deptName(id) { return S.st?.departments.find((d) => d.id === id)?.name || ""; }
function deptOf(agentId) { return S.st?.agents.find((a) => a.id === agentId)?.departmentId; }
/** The line from the brain's ring to the edge of a department card. */
function seg(slot) {
  const dx = slot.x - M.cx, dy = slot.y - M.cy, d = Math.hypot(dx, dy);
  const sx = M.cx + (dx / d) * (M.r + 28), sy = M.cy + (dy / d) * (M.r + 28);
  const t = Math.min(dx ? (M.cw / 2 + 4) / Math.abs(dx) : 9e9, dy ? (M.ch / 2 + 4) / Math.abs(dy) : 9e9);
  return { a: { x: Math.round(sx), y: Math.round(sy) }, b: { x: Math.round(slot.x - dx * t), y: Math.round(slot.y - dy * t) } };
}
const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function place(e, l, t, w, h) { e.style.left = l + "px"; e.style.top = t + "px"; if (w) e.style.width = w + "px"; if (h) e.style.height = h + "px"; }
const MIC = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;

// ---------- screens ----------
async function boot() {
  document.addEventListener("click", onClick);
  document.addEventListener("change", (e) => {
    const t = e.target.closest("[data-change]"); if (!t) return;
    if (t.dataset.change === "voice") { VOICE.voiceURI = t.value; localStorage.setItem("cc_voice", t.value); }
    if (t.dataset.change === "rate") { VOICE.rate = Number(t.value); localStorage.setItem("cc_rate", t.value); }
    if (t.dataset.change === "pitch") { VOICE.pitch = Number(t.value); localStorage.setItem("cc_pitch", t.value); }
    if (t.dataset.change === "slides") addSlides([...t.files]).catch((err) => say(err.message, true)).finally(() => { t.value = ""; });
  });
  document.addEventListener("submit", onSubmit);
  document.addEventListener("toggle", (e) => { const d = e.target.closest?.("[data-out]"); if (d) d.open ? S.openOut.add(d.dataset.out) : S.openOut.delete(d.dataset.out); }, true);
  await route();
}
async function route() {
  S.session = await api("/api/session");
  stopTimers();
  if (!S.session.registered) return setupScreen();
  if (!S.session.loggedIn) return loginScreen();
  await refresh();
  if (!S.built) buildHome();
  S.lastSeq = S.st.audit.count;
  const last = S.st.audit.recent.filter((e) => e.result !== "dispatched").slice(0, 1)[0];
  S.log = last ? [{ t: time(last.ts), text: eventText(last), shown: eventText(last), bad: last.result.startsWith("blocked") }] : [];
  render();
  S.timers.push(setInterval(poll, 1500), setInterval(() => refresh().then(render).catch(() => {}), 3000));
}
function stopTimers() { S.timers.forEach(clearInterval); S.timers = []; }
async function refresh() { S.st = await api("/api/state"); }

function bareChrome() { $("#tabs").hidden = true; $("#topctl").innerHTML = ""; $("#status").textContent = ""; S.built = false; }
function setupScreen() {
  bareChrome();
  $("#view").innerHTML = `<form class="hud auth" id="setup"><h2>הקמה: רישום מפתח הגישה של הבעלים</h2>
    <p class="muted">צריך את קוד ההקמה מהשרת. אחרי הרישום תקבל 10 קודי שחזור.</p>
    <label for="tok">קוד הקמה</label><div class="row"><input id="tok" class="field" dir="ltr" autocomplete="off" required><button class="btn primary">רישום מפתח גישה</button></div></form>`;
}
function loginScreen() {
  bareChrome();
  $("#view").innerHTML = `<div class="hud auth"><h2>כניסה לחדר הבקרה</h2>
    <button class="btn primary" data-act="login">כניסה עם מפתח גישה</button>
    <details><summary class="muted">כניסה עם קוד שחזור</summary><form id="recover" class="row"><label for="rc" class="sr">קוד שחזור</label><input id="rc" class="field" dir="ltr" autocomplete="off" required><button class="btn">כניסה</button></form></details></div>`;
}
function codesScreen(codes) {
  $("#view").innerHTML = `<div class="hud auth"><h2>קודי שחזור: שמור אותם עכשיו</h2>
    <p class="muted">כל קוד עובד פעם אחת, אם מפתח הגישה יאבד. הם מוצגים רק עכשיו.</p><div class="codes" id="codelist">${codes.map(esc).join("<br>")}</div>
    <button class="btn primary" data-act="codes-done">שמרתי, המשך</button></div>`;
}

// ---------- skeleton (built once) ----------
function buildHome() {
  S.built = true;
  $("#tabs").hidden = false;
  $("#view").innerHTML = `
  <div id="tab-home" class="home">
    <div class="col col-talk">
      <section class="hud" id="p-talk" aria-labelledby="talk-h">
        <div class="cap" id="talk-h">שיחה עם המנהל הראשי</div>
        <button class="bigmic" data-act="voice-toggle" aria-pressed="false" id="bigmic"><span class="rings" aria-hidden="true"></span>${MIC}<b id="bigmic-l">דבר איתי</b></button>
        <div class="chat" id="chat" aria-live="polite"></div>
        <div id="vbox"></div>
        <form id="goal" class="ask"><button type="button" class="mic" data-act="voice-toggle" aria-pressed="false" aria-label="דבר עם המנהל">${MIC}</button>
          <label for="goaltext" class="sr">מטרה למנהל הראשי</label><input id="goaltext" class="field" maxlength="300" placeholder="כתוב מטרה למנהל, או לחץ על המיקרופון" required><button class="btn primary">שלח</button></form>
      </section>
      <section class="hud warm" id="p-need" aria-labelledby="need-h"><div class="hdr"><span class="cap" id="need-h">דורש אותך</span><span class="dim" id="need-n"></span></div><div id="need"></div></section>
    </div>
    <div class="col col-brain">
      <section class="brainmap" id="map" aria-label="המנהל הראשי ומנהלי המחלקות"></section>
      <div class="hud thought" id="p-thought"><span class="cap">חושב עכשיו</span><span id="thought" aria-live="polite"></span></div>
      <section class="hud" id="p-dept" aria-labelledby="dept-h"><div class="hdr"><span class="cap" id="dept-h"></span><span class="dim">מנהל המחלקה מחלק לסוכנים ובודק את מה שיוצא החוצה</span></div><div id="deptbody"></div></section>
      <section class="hud" id="p-mdepts" aria-labelledby="mdepts-h"><div class="hdr"><span class="cap" id="mdepts-h">המחלקות</span><span class="dim">לחץ על מחלקה לפתיחה</span></div><div id="mdepts"></div></section>
    </div>
    <div class="col col-results">
      <section class="hud" id="p-out" aria-labelledby="out-h"><div class="hdr"><span class="cap" id="out-h">תוצרים אחרונים</span><span class="dim">מהסימולציה</span></div><div id="outputs"></div></section>
      <section class="hud" id="p-goals" aria-labelledby="goals-h"><div class="hdr"><span class="cap" id="goals-h">יעדי השבוע</span><span class="dim" id="goals-w"></span></div><div id="goals"></div>
        <details class="addgoal" id="addgoal"><summary class="muted">יעד חדש</summary><form id="goalform" class="gform"></form></details></section>
      <section class="hud" id="p-reports" aria-labelledby="rep-h"><div class="hdr"><span class="cap" id="rep-h">דוחות המנהל הראשי</span><span class="dim" id="rep-next"></span></div><div id="reports"></div>
        <div class="row"><button class="btn sm" data-act="report-now" data-id="daily">הכן דוח יומי עכשיו</button><button class="btn sm" data-act="report-now" data-id="rollup">דוח 3 ימים עכשיו</button></div></section>
    </div>
  </div>
  <div id="tab-chat" hidden></div>
  <div id="tab-depts" hidden></div>
  <div id="tab-ideas" hidden></div>
  <div id="tab-social" hidden></div>
  <div id="tab-approvals" hidden></div>
  <div id="tab-audit" hidden></div>
  <div id="tab-settings" hidden></div>`;
  buildMap();
}

function buildMap() {
  const map = $("#map");
  map.innerHTML = "";
  S.mapSig = slots().map((s) => s.id).join();
  const lines = svgEl("svg", { class: "layer", width: M.W, height: M.H, viewBox: `0 0 ${M.W} ${M.H}`, "aria-hidden": "true" });
  for (const s of slots()) {
    const { a, b } = seg(s);
    lines.append(svgEl("line", { id: "ln-" + s.id, class: "link", x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
  }
  const brain = svgEl("g", { class: "brain" });
  const { cx, cy, r } = M;
  brain.append(
    svgEl("circle", { class: "r1", cx, cy, r: r + 26, fill: "none", "stroke-dasharray": "2 8", "stroke-opacity": ".4" }),
    Object.assign(svgEl("g", { class: "r2" }), {}),
    svgEl("circle", { cx, cy, r: r - 18, class: "coreglow" }),
    svgEl("circle", { cx, cy, r: r - 18, fill: "none", "stroke-width": "1.5" }),
  );
  brain.children[1].append(svgEl("circle", { cx, cy, r: r + 10, fill: "none", "stroke-width": "3", "stroke-dasharray": "70 40 20 90", "stroke-linecap": "round" }));
  const r3 = svgEl("g", { class: "r3" }); r3.append(svgEl("circle", { cx, cy, r: r - 8, fill: "none", "stroke-width": "1.5", "stroke-dasharray": "4 6", "stroke-opacity": ".7" }));
  brain.append(r3);
  const icon = svgEl("g", { class: "breathe", transform: `translate(${cx - 22} ${cy - 52})`, fill: "none", "stroke-width": "2" });
  for (const [x, y, rr] of [[22, 18, 6], [4, 4, 3], [40, 4, 3], [4, 34, 3], [40, 34, 3]]) icon.append(svgEl("circle", { cx: x, cy: y, r: rr }));
  icon.append(svgEl("path", { d: "M6 6l11 8M38 6l-11 8M6 32l11-9M38 32l-11-9" }));
  brain.append(icon);
  lines.append(brain);
  map.append(lines);
  const core = el("div", "corelabel"); core.id = "core"; place(core, M.cx - 100, M.cy + 2, 200);
  core.innerHTML = `<b>המנהל הראשי</b><span id="corestate">מנטר</span>`;
  map.append(core);
  const pk = el("div", "packet"); pk.id = "packet"; map.append(pk);
  for (const s of slots()) {
    const card = el("div", "dept"); card.id = "d-" + s.id;
    place(card, s.x - M.cw / 2, s.y - M.ch / 2, M.cw, M.ch);
    map.append(card);
  }
}

// ---------- render ----------
function render() {
  const st = S.st; if (!st || !S.built) return;
  document.body.classList.toggle("halt", st.killSwitch);
  $("#haltbar").hidden = !st.killSwitch;
  const pc = st.pendingConnections || [];
  $("#pendingbar").hidden = !pc.length;
  $("#pendingbar").innerHTML = pc.map((r) => `<div class="pbar"><span><b>בקשת חיבור מעוזר: ${esc(r.clientName)}</b> · ודא שהקוד זהה לקוד אצל העוזר</span><span class="code num">${esc(r.code.slice(0, 3) + " " + r.code.slice(3))}</span>
    <span class="row"><button class="btn primary sm" data-act="pending-approve" data-id="${esc(r.id)}">אשר עם מפתח גישה</button><button class="btn sm" data-act="pending-deny" data-id="${esc(r.id)}">דחה</button></span></div>`).join("");
  const deptOn = allDepts().filter((id) => isOn(deptManager(id))).length;
  const agentsOn = st.agents.filter((a) => isOn(a) && a.id !== "manager" && a.reportsTo !== "manager").length;
  $("#status").textContent = st.killSwitch ? "עצירת חירום פעילה" : `${ENV[st.env] || st.env} · סימולציה · ${deptOn} מחלקות · ${agentsOn} סוכנים פועלים`;
  $("#topctl").innerHTML = (st.killSwitch ? '<button class="btn kill" data-act="resume">חידוש פעילות</button>' : '<button class="btn kill" data-act="kill">עצירת חירום</button>') + '<button class="btn sm ghost" data-act="logout">יציאה</button>';
  const tabs = [["home", "בית"], ["chat", "צ'אט"], ["depts", "מחלקות"], ["ideas", "השראה"], ["social", "רשתות"], ["approvals", "אישורים"], ["audit", "יומן"], ["settings", "הגדרות"]];
  const pend = st.approvals.filter((a) => a.status === "pending").length;
  $("#tabs").innerHTML = tabs.map(([id, n]) => `<button data-act="tab" data-id="${id}" ${S.tab === id ? 'aria-current="page"' : ""}>${n}${id === "approvals" && pend ? ` <span class="badge num">${pend}</span>` : ""}</button>`).join("");
  for (const [id] of tabs) $("#tab-" + id).hidden = S.tab !== id;
  if (S.tab === "home") { renderMap(); renderPanel(); renderMobileDepts(); renderNeed(); renderOutputs(); renderGoals(); renderReports(); renderChat(); renderThought(); if (!VOICE.listening) renderVoice(); }
  if (S.tab === "chat") renderChatTab();
  if (S.tab === "depts") renderDeptsTab();
  if (S.tab === "ideas") renderIdeasTab();
  if (S.tab === "social") renderSocialTab();
  if (S.tab === "approvals") renderApprovalsTab();
  if (S.tab === "audit") renderAuditTab();
  if (S.tab === "settings") renderSettingsTab();
}

function sw(act, id, on, label, disabled) {
  return `<button class="sw" role="switch" data-act="${act}" data-id="${esc(id)}" aria-checked="${on}" aria-label="${esc(label)}"${disabled ? " disabled" : ""}><span></span></button>`;
}
function deptSummary(id) {
  const m = deptManager(id), ag = deptAgents(id);
  if (!m) return { m, ag, on: false, sub: "מחלקה עתידית · עוד לא הוקמה", act: 0 };
  const on = isOn(m) && !S.st.killSwitch, act = ag.filter((a) => isOn(a)).length;
  return { m, ag, on, act, sub: S.st.killSwitch ? "עצור" : on ? `${act} מתוך ${ag.length} סוכנים פועלים` : "המחלקה כבויה" };
}

function renderMap() {
  if (S.mapSig !== slots().map((s) => s.id).join()) buildMap();
  for (const s of slots()) {
    const d = deptSummary(s.id), card = $("#d-" + s.id), line = $("#ln-" + s.id);
    card.className = `dept ${d.on ? "on" : ""} ${S.open === s.id ? "sel" : ""} ${d.m ? "" : "future"}`;
    card.innerHTML = `<button class="deptbtn" data-act="open-dept" data-id="${s.id}" aria-pressed="${S.open === s.id}"${d.m ? "" : " disabled"}>
      <span class="cap">${esc(deptName(s.id))}</span><b>${esc(d.m ? d.m.role : "מחלקה עתידית")}</b><span class="sub">${esc(d.sub)}</span></button>
      ${d.m ? sw("dept-switch", s.id, d.on, "מחלקת " + deptName(s.id)) : ""}`;
    line.setAttribute("class", `link ${d.on ? "live" : ""} ${S.open === s.id ? "sel" : ""}`);
  }
  const mgr = S.st.agents.find((a) => a.id === "manager");
  if (!S.running) $("#corestate").textContent = S.st.killSwitch ? "עצור" : VOICE.listening ? "מקשיב לך…" : isOn(mgr) ? "מנטר" : "כבוי";
}

/** The open department: its manager on top, the agents below, a line to each. Rebuilt only when something changed. */
function renderPanel() {
  const st = S.st, id = S.open, m = deptManager(id);
  const ag = deptAgents(id);
  const sig = JSON.stringify([id, st.killSwitch, m?.mode, ag.map((a) => [a.id, a.mode, a.role])]);
  $("#dept-h").textContent = "מחלקת " + deptName(id);
  if (sig === S.panelSig && $("#dpanel")) return;
  S.panelSig = sig;
  const body = $("#deptbody");
  if (!m) { body.innerHTML = `<p class="muted center">למחלקה הזו עוד אין מנהל וסוכנים. היא נשארת בידיך עד שתחליט להקים אותה.</p>`; return; }
  const W = 720, AW = 164, AH = 92, AY = 150, MY = 40, n = ag.length, gap = 12;
  const total = n * AW + Math.max(0, n - 1) * gap, x0 = (W - total) / 2;
  const xs = ag.map((_, k) => Math.round(W - (x0 + k * (AW + gap)) - AW / 2));
  const mOn = isOn(m) && !st.killSwitch;
  body.innerHTML = "";
  const box = el("div", "dpanel"); box.id = "dpanel";
  const svg = svgEl("svg", { class: "layer", width: W, height: 200, viewBox: `0 0 ${W} 200`, "aria-hidden": "true" });
  ag.forEach((a, k) => svg.append(svgEl("line", { id: "pl-" + a.id, class: `link ${mOn && isOn(a) ? "live" : ""}`, x1: W / 2, y1: MY + 30, x2: xs[k], y2: AY - AH / 2 - 4 })));
  box.append(svg);
  const mc = el("div", `pmgr ${mOn ? "on" : ""}`); mc.id = "pm"; place(mc, W / 2 - 120, MY - 30, 240, 60);
  mc.innerHTML = `<span class="ldot"></span><span><b>${esc(m.role)}</b><span class="sub">${st.killSwitch ? "עצור" : mOn ? "פועל · מחלק ובודק" : "כבוי"}</span></span>`;
  box.append(mc);
  ag.forEach((a, k) => {
    const on = mOn && isOn(a);
    const c = el("div", `pagent ${on ? "on" : ""}`); c.id = "pa-" + a.id; place(c, xs[k] - AW / 2, AY - AH / 2, AW, AH);
    c.innerHTML = `<div class="top2"><b>${esc(a.role)}</b>${sw("agent-switch", a.id, isOn(a), a.role, !mOn)}</div><span class="sub">${st.killSwitch ? "עצור" : !mOn ? "המחלקה כבויה" : on ? (a.pilot ? "פועל בסימולציה" : "פועל") : a.pilot ? "כבוי" : "כבוי · לא בפיילוט"}</span>`;
    box.append(c);
  });
  const pp = el("div", "packet"); pp.id = "ppacket"; box.append(pp);
  body.append(box);
}

function renderMobileDepts() {
  $("#mdepts").innerHTML = allDepts().map((id) => ({ id })).map((s) => {
    const d = deptSummary(s.id), open = S.open === s.id && d.m;
    return `<div class="mdept ${d.on ? "on" : ""}" id="m-${s.id}"><div class="mrow">
      <button class="mopen" data-act="open-dept" data-id="${s.id}" aria-expanded="${!!open}"${d.m ? "" : " disabled"}><span class="ldot"></span><span><b>${esc(deptName(s.id))}</b><span class="sub">${esc(d.m ? d.m.role + " · " + d.sub : d.sub)}</span></span><span class="chev" aria-hidden="true">${d.m ? (open ? "▲" : "▼") : ""}</span></button>
      ${d.m ? sw("dept-switch", s.id, d.on, "מחלקת " + deptName(s.id)) : ""}</div>
      ${open ? `<div class="msub">${d.ag.map((a) => `<div class="mrow"><span><b>${esc(a.role)}</b><span class="sub">${!d.on ? "המחלקה כבויה" : isOn(a) ? "פועל" : "כבוי"}</span></span>${sw("agent-switch", a.id, isOn(a), a.role, !d.on)}</div>`).join("")}</div>` : ""}</div>`;
  }).join("");
}

function renderNeed() {
  const st = S.st;
  const items = st.approvals.filter((a) => a.status === "pending" || (a.isChange && a.status === "approved"));
  let html = "";
  if (!st.agents.length) html += `<div class="needitem"><b>עדיין אין מבנה ארגוני</b><span class="sub">5 מחלקות עם מנהלים וסוכנים. כולם נוצרים כבויים ובלי הרשאות.</span><button class="btn primary" data-act="bootstrap">הקמת מבנה ארגוני</button></div>`;
  const lim = st.systemLimit?.monthly, want = st.decisions?.monthlyBudgetIls;
  if (st.agents.length && want !== undefined && lim !== want) html += `<div class="needitem"><b>תקרת תקציב: ${want} ₪ לחודש</b><span class="sub">זו ההחלטה שלך. כרגע התקרה במערכת היא ${lim ?? "—"}. השינוי נשמר עם מפתח גישה.</span><button class="btn primary" data-act="budget-set" data-id="${want}">קבע ${want} ₪ לחודש</button></div>`;
  const fresh = newAlerts();
  if (fresh.length) html += `<div class="needitem alert"><b>התראות (${fresh.length})</b>${fresh.slice(0, 3).map((x) => `<span class="sub">${esc(heFix(x.message))} · ${time(x.at)}</span>`).join("")}<button class="btn sm" data-act="alerts-seen" data-id="${fresh[0].id}">ראיתי</button></div>`;
  if (st.orgUpdateAvailable) html += `<div class="needitem"><b>עדכון הארגון</b><span class="sub">יש שינוי במבנה או הרשאה חדשה, למשל מענה אוטומטי בהודעה פרטית למנהל השיווק. כל הרשאה חדשה תחכה לאישור שלך, אחת אחת.</span><button class="btn primary" data-act="org-update">עדכן עם מפתח גישה</button></div>`;
  html += items.slice(0, 3).map((a) => `<div class="needitem"><span class="sub">${esc(agentName(a.agentId))}</span><b>${esc(ACTION[a.action] || a.action)} ← ${esc(targetHe(a.target))}</b><span class="sub">${esc(a.reason)}${a.risk ? " · " + esc(a.risk) : ""}</span>${postPreview(a)}
    <div class="row">${a.status === "pending" ? `<button class="btn primary" data-act="approve" data-id="${a.id}">אשר</button><button class="btn" data-act="reject" data-id="${a.id}">דחה</button>` : `<button class="btn primary" data-act="apply" data-id="${a.id}">החל את השינוי</button>`}</div></div>`).join("");
  if (items.length > 3) html += `<button class="btn sm" data-act="tab" data-id="approvals">עוד ${items.length - 3} בקשות במסך האישורים</button>`;
  $("#need").innerHTML = html || `<p class="muted">אין שום דבר שמחכה לך.</p>`;
  $("#need-n").textContent = items.length ? `${items.length} בקשות` : fresh.length ? `${fresh.length} התראות` : "";
  $("#p-need").classList.toggle("quiet", !html);
}

/** D-12: these kinds reach the owner at once; seen ones are hidden. */
const IMMEDIATE = ["budget_warning", "budget_stop", "escalation", "security", "policy_block", "approval_stale", "unknown_outcome", "reply_cap"];
function newAlerts() { const st = S.st; return (st.alerts || []).filter((a) => IMMEDIATE.includes(a.kind) && a.id > (st.alertsSeen || 0)); }
const OUT_STATUS = { draft: ["טיוטה בסימולציה", "ok"], waiting: ["מחכה לאישורך", "wait"], published: ["פורסם בסימולציה", "ok"], rejected: ["נדחה", "bad"] };
function outRow(o) {
  const [chip, cls] = OUT_STATUS[o.status] || ["", ""];
  return `<details class="orow" data-out="${esc(o.id)}"${S.openOut.has(o.id) ? " open" : ""}><summary><span><b>${esc(o.title)}</b><span class="sub">${esc(agentName(o.agentId))} · ${time(o.ts)}</span></span><span class="chip ${cls}">${esc(chip)}</span></summary>
    <div class="obody">${o.body.map((l) => `<p>${esc(l)}</p>`).join("")}${(o.body[0] || "").startsWith("נכתב על ידי המוח") ? `<div class="row"><button class="btn sm" data-act="copy-out" data-id="${esc(o.id)}">העתק את הטקסט</button></div>` : ""}${o.status === "waiting" && o.approvalId ? `<div class="row"><button class="btn primary sm" data-act="approve" data-id="${esc(o.approvalId)}">אשר פרסום</button><button class="btn sm" data-act="reject" data-id="${esc(o.approvalId)}">דחה</button></div>` : ""}</div></details>`;
}
/** Lists of expandable items are rebuilt only when their content changed, so an open item stays open. */
function setIfChanged(sel, key, html) {
  const box = $(sel); if (!box) return;
  if (S[key] === html) return;
  S[key] = html; box.innerHTML = html;
}
function renderOutputs() {
  const rows = (S.st.outputs || []).slice(0, 6);
  setIfChanged("#outputs", "outSig", rows.map(outRow).join("") || `<p class="muted">עוד אין תוצרים. שלח מטרה למנהל הראשי, ומה שהסוכנים יסיימו יופיע כאן.</p>`);
}
function renderReports() {
  const st = S.st, n = st.schedule?.next || {};
  $("#rep-next").textContent = n.daily ? `הבא: ${n.daily}` : "";
  setIfChanged("#reports", "repSig", (st.reports || []).slice(0, 3).map(outRow).join("") || `<p class="muted">עוד אין דוחות. הדוח היומי מוכן כל בוקר ב-0${st.decisions?.dailyReportHour ?? 8}:00, ודוח מאוחד כל 3 ימים.</p>`);
}
function renderGoals() {
  const st = S.st, gs = st.goals || [];
  $("#goals-w").textContent = gs[0] ? `מיום ראשון ${gs[0].weekOf.split("-").reverse().join(".")}` : "";
  setIfChanged("#goals", "goalSig", gs.map((g) => {
    const m = deptManager(g.dept);
    return `<div class="goal"><div class="row2"><b>${esc(g.title)}</b><button class="btn sm ghost" data-act="goal-del" data-id="${esc(g.id)}" aria-label="מחק את היעד ${esc(g.title)}">מחק</button></div>
      <progress max="${g.target}" value="${Math.min(g.done, g.target)}" aria-label="${esc(g.title)}"></progress>
      <span class="sub"><span class="num">${g.done}</span> מתוך <span class="num">${g.target}</span> · ${esc(g.metricLabel)} · אחראי: ${esc(m ? m.role : deptName(g.dept))}${g.waiting ? ` · ${g.waiting} מחכים לאישורך` : ""}</span></div>`;
  }).join("") || `<p class="muted">עוד לא הגדרת יעדים. אפשר להוסיף יעד שבועי, ומנהל המחלקה יהיה אחראי עליו.</p>`);
  const f = $("#goalform");
  if (f && !f.dataset.built && st.agents.length) {
    f.dataset.built = "1";
    f.innerHTML = `<label for="g-title" class="dim">שם היעד</label><input id="g-title" class="field" maxlength="60" required>
      <label for="g-dept" class="dim">מחלקה</label><select id="g-dept" class="field">${allDepts().filter((id) => deptManager(id)).map((id) => `<option value="${esc(id)}">${esc(deptName(id))}</option>`).join("")}</select>
      <label for="g-metric" class="dim">מה סופרים</label><select id="g-metric" class="field">${(st.metrics || []).map((m) => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join("")}</select>
      <label for="g-target" class="dim">כמה בשבוע</label><input id="g-target" class="field num" type="number" min="1" max="100" value="3" required>
      <button class="btn primary sm">הוסף יעד</button>`;
  }
}
function renderChat() {
  $("#chat").innerHTML = S.chat.slice(-4).map((c) => `<div class="bubble ${c.who}">${esc(c.text)}</div>`).join("") ||
    `<div class="bubble mgr">שלום. תן לי מטרה, ואני אעביר אותה למנהלי המחלקות.</div>`;
  const listening = VOICE.listening;
  document.querySelectorAll('[data-act="voice-toggle"]').forEach((b) => { b.setAttribute("aria-pressed", String(listening)); b.classList.toggle("listening", listening); });
  if ($("#bigmic-l")) $("#bigmic-l").textContent = listening ? "מקשיב…" : "דבר איתי";
}
function renderThought() {
  const last = S.log[S.log.length - 1];
  $("#thought").innerHTML = last ? `<span class="${last.bad ? "badt" : ""}">${esc(last.shown ?? last.text)}</span><span class="cursor">▍</span>` : `<span class="muted">ממתין למטרה ממך</span><span class="cursor">▍</span>`;
}

// ---------- voice (browser speech, free) ----------
// Spoken text -> the manager repeats what it understood -> the owner confirms -> action.
// Read-only questions are answered at once. Approvals are never done by voice.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const VOICE = { listening: false, rec: null, heard: "", pending: null, speak: localStorage.getItem("cc_speak") !== "0", note: "", voiceURI: localStorage.getItem("cc_voice") || "", rate: Number(localStorage.getItem("cc_rate")) || 1, pitch: Number(localStorage.getItem("cc_pitch")) || 1 };
function hebrewVoices() { return (window.speechSynthesis?.getVoices() || []).filter((v) => /^he|^iw/i.test(v.lang)); }
function hebrewVoice() { const all = hebrewVoices(); return all.find((v) => v.voiceURI === VOICE.voiceURI) || all[0]; }
if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => { if (S.tab === "settings") renderSettingsTab(); };
function chat(who, text) { S.chat.push({ who, text }); if (S.chat.length > 20) S.chat.shift(); if (S.built && S.tab === "home") renderChat(); }
function speak(text) {
  chat("mgr", text);
  if (!VOICE.speak || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "he-IL";
  const v = hebrewVoice(); if (v) u.voice = v;
  u.rate = VOICE.rate; u.pitch = VOICE.pitch;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
function renderVoice() {
  const box = $("#vbox"); if (!box) return;
  const p = VOICE.pending;
  box.innerHTML = (!SR ? '<p class="dim">הדפדפן הזה לא תומך בזיהוי דיבור. אפשר לכתוב למנהל בתיבה למטה.</p>' : "") +
    (VOICE.heard ? `<div class="dim">שמעתי: ${esc(VOICE.heard)}</div>` : "") +
    (p ? `<div class="confirm"><b>${esc(p.question)}</b><div class="row"><button class="btn primary sm" data-act="voice-confirm">כן, בצע</button><button class="btn sm" data-act="voice-cancel">לא, בטל</button></div></div>` : "") +
    (VOICE.note ? `<div class="dim">${esc(VOICE.note)}</div>` : "");
}
function voiceToggle() {
  if (!SR) { VOICE.note = "הדפדפן הזה לא תומך בזיהוי דיבור. זיהוי דיבור עובד בכרום ובספארי."; return renderVoice(); }
  if (VOICE.listening) { VOICE.rec?.stop(); return; }
  const rec = new SR();
  rec.lang = "he-IL"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let final = "", conf = 1;
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { final += r[0].transcript; conf = r[0].confidence; } else interim += r[0].transcript;
    }
    VOICE.heard = (final || interim).trim(); renderVoice();
  };
  rec.onerror = (e) => { VOICE.note = e.error === "not-allowed" ? "אין הרשאה למיקרופון. אפשר לאשר אותה בהגדרות הדפדפן." : "שגיאה בזיהוי הדיבור. נסה שוב."; };
  rec.onend = () => { VOICE.listening = false; renderChat(); renderVoice(); if (S.st) renderMap(); if (final.trim()) interpret(final.trim(), conf); };
  VOICE.rec = rec; VOICE.listening = true; VOICE.heard = ""; VOICE.note = ""; VOICE.pending = null;
  renderChat(); renderVoice(); renderMap();
  try { rec.start(); } catch { VOICE.listening = false; renderChat(); renderVoice(); }
}
/** Decides what was asked. Anything that acts needs a click to confirm first. */
function interpret(text, confidence) {
  const t = text.replace(/[.,!?״"]/g, " ").replace(/\s+/g, " ").trim();
  chat("me", t);
  if (t.length < 3 || (confidence > 0 && confidence < 0.5)) return speak("לא הבנתי בוודאות. אפשר לחזור על זה?");
  const st = S.st;
  if (/(^|\s)(תאשר|אשר|לאשר|תדחה|דחה)(\s|$)/.test(t)) return speak("אישורים לא נעשים בקול. אפשר לאשר במסך, עם מפתח גישה.");
  if (/מה (ה)?מצב|סטטוס|מה קורה/.test(t)) {
    const on = allDepts().filter((id) => isOn(deptManager(id))).length, all = allDepts().filter((id) => deptManager(id)).length;
    const pend = st.approvals.filter((a) => a.status === "pending").length;
    return speak(`${st.killSwitch ? "עצירת חירום פעילה." : "המערכת פועלת במצב סימולציה."} ${on} מתוך ${all} מחלקות פועלות. ${pend ? pend + " בקשות ממתינות לאישורך." : "אין בקשות שממתינות לאישורך."}`);
  }
  if (/ממתין|מחכה לאישור|מה לאשר/.test(t)) {
    const pend = st.approvals.filter((a) => a.status === "pending");
    return speak(pend.length ? `יש ${pend.length} בקשות שממתינות לאישורך. הראשונה: ${ACTION[pend[0].action] || "פעולה"} של ${agentName(pend[0].agentId)}. אפשר לאשר במסך.` : "אין בקשות שממתינות לאישורך.");
  }
  if (/עצור הכל|עצירת חירום|תעצור את כולם/.test(t)) { VOICE.pending = { kind: "stop", question: "להפעיל עצירת חירום? כל הסוכנים ייחסמו." }; renderVoice(); return speak(VOICE.pending.question); }
  VOICE.pending = { kind: "goal", text: t, question: `הבנתי שהמטרה היא: ${t}. להעביר למנהלי המחלקות?` };
  renderVoice();
  speak(VOICE.pending.question);
}
async function sendGoal(text) {
  const r = await act("/api/manager/goal", { text });
  const ok = r.results.filter((x) => x.status === "executed").length, blocked = r.results.filter((x) => x.status === "blocked").length, wait = r.results.filter((x) => x.status === "approval_required").length;
  speak(`קיבלתי והעברתי למנהלי המחלקות. ${ok} צעדים בוצעו בסימולציה${blocked ? ", " + blocked + " נחסמו" : ""}${wait ? ", " + wait + " ממתינים לאישורך" : ""}.`);
}
async function voiceConfirm() {
  const p = VOICE.pending; VOICE.pending = null; renderVoice();
  if (!p) return;
  if (p.kind === "stop") { await api("/api/kill", {}); speak("עצירת חירום הופעלה. חידוש רק במסך עם מפתח גישה."); return; }
  await sendGoal(p.text);
}

// ---------- other tabs ----------
/** True while the owner is typing in a field of this tab: re-rendering would wipe it. */
// ---------- the chat with the main manager ----------
const CM = { msgs: [], usage: null, brain: false, busy: false, open: new Set(), ref: null, sig: "", built: false, loaded: false, voice: false };
const NOTE_RE = /^(נכתב על ידי המוח|עדיין לא מחובר מוח)/;
const QUICK = ["התסריט של היום", "הסרטון של היום", "מה מחכה לאישור", "הדוח היומי"];
const STATUS_HE = { draft: "טיוטה", waiting: "מחכה לאישור", published: "פורסם", rejected: "נדחה" };
function findCard(id) { for (const m of CM.msgs) for (const c of m.cards || []) if (c.id === id) return c; return null; }
function cardLines(c) { return (c.body || []).filter((l) => !NOTE_RE.test(l)); }
function cardText(c) { return [c.title, ...cardLines(c)].join("\n"); }
async function loadChat() {
  try { const r = await api("/api/chat"); CM.msgs = r.messages; CM.usage = r.usage; CM.brain = r.brain; CM.loaded = true; CM.sig = ""; if (S.tab === "chat") renderChatTab(); } catch (e) { say(e.message, true); }
}
function renderChatTab() {
  const box = $("#tab-chat"); if (!box) return;
  if (!CM.built) {
    CM.built = true; CM.sig = "";
    box.innerHTML = `<section class="hud cm" aria-label="צ'אט עם המנהל הראשי">
      <div class="cm-top"><span class="cm-av" aria-hidden="true">מ</span><span><b>המנהל הראשי</b><span class="dim" id="cm-sub"></span></span></div>
      <div class="cm-feed" id="cm-feed" aria-live="polite"></div>
      <div class="cm-quick">${QUICK.map((q) => `<button class="cmchip" data-act="cm-send" data-text="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      <div id="cm-ref"></div>
      <form id="cm-form" class="cm-in" autocomplete="off">
        <button type="button" class="cm-ib" data-act="cm-mic" aria-label="הקלטה"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
        <input id="cm-in" maxlength="1000" placeholder="כתוב למנהל…" aria-label="הודעה למנהל הראשי">
        <button class="cm-ib send" aria-label="שליחה"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg></button>
      </form></section>`;
  }
  const u = CM.usage;
  $("#cm-sub").textContent = (CM.brain ? "מחובר · עונה בעזרת המוח" : "בלי מוח מחובר: מבין בקשות קצרות") + (u ? ` · ${u.used} מתוך ${u.limit} הודעות היום` : "");
  renderChatFeed(); renderChatRef();
}
function renderChatRef() {
  const c = CM.ref && findCard(CM.ref); const box = $("#cm-ref"); if (!box) return;
  box.innerHTML = c ? `<div class="cm-refbar"><span>משנה את: <b>${esc(c.title)}</b></span><button class="cmchip" data-act="cm-unref">ביטול</button></div>` : "";
}
function cardHtml(c) {
  const lines = cardLines(c), open = CM.open.has(c.id), en = c.kind === "video";
  const shown = open ? lines : lines.filter((l) => l.trim()).slice(0, 3);
  const more = lines.filter((l) => l.trim()).length - 3;
  return `<div class="cm-card"><div class="cm-ch"><b>${c.title.startsWith(c.kindHe) ? esc(c.title) : `${esc(c.kindHe)} · ${esc(c.title)}`}</b><span class="tag">${STATUS_HE[c.status] || ""}</span></div>
    <div class="cm-cb"${en ? ' dir="auto"' : ""}>${shown.map((l) => `<p dir="auto">${esc(l) || "&nbsp;"}</p>`).join("")}${!open && more > 0 ? `<p class="dim">עוד ${more} שורות</p>` : ""}</div>
    <div class="cm-ca"><button class="btn sm primary" data-act="cm-open" data-id="${esc(c.id)}">${open ? "סגור" : "פתח מלא"}</button><button class="btn sm" data-act="cm-copy" data-id="${esc(c.id)}">${en ? "העתק לפלואו" : "העתק"}</button>${c.status === "draft" ? `<button class="btn sm" data-act="cm-edit" data-id="${esc(c.id)}">שנה משהו</button>` : ""}</div></div>`;
}
function renderChatFeed() {
  const feed = $("#cm-feed"); if (!feed) return;
  const html = (CM.msgs.length ? "" : `<div class="cm-b him">${CM.loaded ? "שלום. מה תרצה לראות? אפשר לבקש את התסריט או הסרטון של היום, מה מחכה לאישור, או לבקש שאכתוב משהו חדש." : "טוען…"}</div>`) +
    CM.msgs.map((m) => `<div class="cm-b ${m.role === "owner" ? "me" : "him"}">${esc(m.text).replace(/\n/g, "<br>")}<span class="cm-t">${time(m.ts)}</span></div>` +
      (m.cards || []).map(cardHtml).join("") +
      (m.options?.length ? `<div class="cm-opts">${m.options.map((o) => `<button class="cmchip" data-act="cm-send" data-text="${esc(o)}">${esc(o)}</button>`).join("")}</div>` : "")).join("") +
    (CM.busy ? `<div class="cm-typing">המנהל כותב…</div>` : "");
  if (html === CM.sig) return;
  const atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
  CM.sig = html; feed.innerHTML = html;
  if (atEnd || CM.busy) feed.scrollTop = feed.scrollHeight;
}
async function chatSend(text) {
  if (!text || CM.busy) return;
  const ref = CM.ref; CM.ref = null; renderChatRef(); const i = $("#cm-in"); if (i) i.placeholder = "כתוב למנהל…";
  CM.msgs.push({ id: "tmp", ts: Date.now(), role: "owner", text }); CM.busy = true; renderChatFeed();
  try {
    const r = await api("/api/chat", ref ? { text, ref } : { text });
    CM.msgs.pop(); CM.msgs.push(...r.messages); CM.usage = r.usage;
    if (CM.voice) { CM.voice = false; speak(r.messages[1]?.text || ""); }
  } catch (e) { CM.msgs.pop(); say(e.message, true); }
  CM.busy = false; renderChatTab();
}
function chatMic() {
  if (!SR) return say("הדפדפן הזה לא תומך בזיהוי דיבור. זיהוי דיבור עובד בכרום ובספארי.", true);
  const rec = new SR(); rec.lang = "he-IL"; rec.interimResults = true; rec.continuous = false;
  const i = $("#cm-in"); let final = "";
  rec.onresult = (e) => { let interim = ""; for (let k = e.resultIndex; k < e.results.length; k++) { const r = e.results[k]; if (r.isFinal) final += r[0].transcript; else interim += r[0].transcript; } i.value = (final || interim).trim(); };
  rec.onerror = (e) => say(e.error === "not-allowed" ? "אין הרשאה למיקרופון. אפשר לאשר אותה בהגדרות הדפדפן." : "שגיאה בזיהוי הדיבור. נסה שוב.", true);
  rec.onend = () => { $("[data-act=cm-mic]")?.classList.remove("listening"); const t = final.trim(); if (t) { i.value = ""; CM.voice = true; chatSend(t); } };
  $("[data-act=cm-mic]")?.classList.add("listening");
  try { rec.start(); } catch { /* already listening */ }
}
function typing(tab) { const a = document.activeElement; return !!a?.closest?.(tab) && a.matches("input:not([type=checkbox]):not([type=range]), select, textarea"); }
function renderDeptsTab() {
  const st = S.st;
  if (typing("#tab-depts")) return; // don't rebuild under the owner's typing
  const groups = st.departments.map((d) => {
    const ag = st.agents.filter((a) => a.departmentId === d.id);
    if (!ag.length) return `<section class="hud"><div class="hdr"><span class="cap">מחלקת ${esc(d.name)}</span></div><p class="muted">עוד לא הוקמה.</p></section>`;
    const rows = ag.map((a) => `<tr><td><b>${esc(a.role)}</b>${a.pilot ? ' <span class="tag">פיילוט</span>' : ""}<div class="dim">גרסה ${a.version}${a.reportsTo ? " · מדווח ל" + esc(agentName(a.reportsTo)) : " · מדווח אליך"}</div></td><td>${MODE[a.mode]}</td>
      <td class="dim">${a.rules.length ? a.rules.map((r) => { const [ac, dec] = r.split(":"); return esc((ACTION[ac] || ac) + " (" + (DECISION[dec] || dec) + ")"); }).join(" · ") : "אין הרשאות"}</td>
      <td><div class="row">${["off", "paused", "simulation"].map((m) => `<button class="btn sm" data-act="mode" data-id="${a.id}" data-mode="${m}" aria-pressed="${a.mode === m}">${MODE[m]}</button>`).join("")}</div></td></tr>`).join("");
    return `<section class="hud"><div class="hdr"><span class="cap">מחלקת ${esc(d.name)}</span><span class="dim">${ag.length} סוכנים</span></div><div class="scroll"><table class="t"><thead><tr><th>סוכן</th><th>מצב</th><th>הרשאות</th><th>שינוי מצב</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }).join("");
  const keep = (id) => $(id)?.value ?? "";
  const vals = { ar: keep("#w-role"), ad: keep("#w-dept"), ap: keep("#w-prompt"), dn: keep("#w-dname"), dm: keep("#w-dmgr") };
  const wizard = st.agents.length ? `<section class="hud" id="p-wizard"><div class="hdr"><span class="cap">הוספה</span><span class="dim">נוצר כבוי ובלי הרשאות. ההרשאות מחכות לאישור שלך.</span></div>
    <div class="wiz"><form id="newagent" class="gform"><b>סוכן חדש</b>
      <label for="w-role" class="dim">שם התפקיד</label><input id="w-role" class="field" maxlength="40" required>
      <label for="w-dept" class="dim">מחלקה (הסוכן יעבוד דרך מנהל המחלקה)</label><select id="w-dept" class="field">${allDepts().filter((id) => deptManager(id)).map((id) => `<option value="${esc(id)}">${esc(deptName(id))}</option>`).join("")}</select>
      <label for="w-prompt" class="dim">מה הוא עושה</label><input id="w-prompt" class="field" maxlength="300">
      <button class="btn primary sm">צור סוכן</button></form>
    <form id="newdept" class="gform"><b>מחלקה חדשה</b>
      <label for="w-dname" class="dim">שם המחלקה</label><input id="w-dname" class="field" maxlength="30" required>
      <label for="w-dmgr" class="dim">שם מנהל המחלקה</label><input id="w-dmgr" class="field" maxlength="40" placeholder="למשל: מנהל לוגיסטיקה">
      <button class="btn primary sm">צור מחלקה</button></form></div></section>` : "";
  $("#tab-depts").innerHTML = `<div class="stack">${wizard}${groups || '<p class="muted">עדיין אין מבנה ארגוני.</p>'}</div>`;
  for (const [sel, v] of [["#w-role", vals.ar], ["#w-prompt", vals.ap], ["#w-dname", vals.dn], ["#w-dmgr", vals.dm]]) if (v && $(sel)) $(sel).value = v;
  if (vals.ad && $("#w-dept")) $("#w-dept").value = vals.ad;
}
function renderApprovalsTab() {
  const rows = S.st.approvals.map((a) => `<tr><td>${esc(agentName(a.agentId))}</td><td>${esc(ACTION[a.action] || a.action)} ← ${esc(targetHe(a.target))}<div class="dim">${esc(a.reason)}</div>${a.status === "pending" ? postPreview(a) : ""}</td><td>${STATUS[a.status] || a.status}<div class="dim">עד ${new Date(a.expiresAt).toLocaleString("he-IL")}</div></td>
    <td>${a.status === "pending" ? `<div class="row"><button class="btn primary sm" data-act="approve" data-id="${a.id}">אשר</button><button class="btn sm" data-act="reject" data-id="${a.id}">דחה</button></div>` : a.isChange && a.status === "approved" ? `<button class="btn primary sm" data-act="apply" data-id="${a.id}">החל</button>` : ""}</td></tr>`).join("");
  $("#tab-approvals").innerHTML = `<section class="hud"><div class="hdr"><span class="cap">מרכז אישורים</span><span class="dim">${S.st.approvals.length} בקשות</span></div><div class="scroll"><table class="t"><thead><tr><th>סוכן</th><th>פעולה</th><th>מצב</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="muted">אין בקשות.</td></tr>'}</tbody></table></div></section>`;
}
function renderAuditTab() {
  const rows = S.st.audit.recent.map((e) => `<tr><td class="num">${e.seq}</td><td>${new Date(e.ts).toLocaleString("he-IL")}</td><td>${esc(actorHe(e.actor))}</td><td>${esc(ACTION[e.action] || e.action)}</td><td>${esc(targetHe(e.target))}</td><td>${esc(resultHe(e.result))}</td></tr>`).join("");
  $("#tab-audit").innerHTML = `<section class="hud"><div class="hdr"><span class="cap">יומן ביקורת</span><span class="dim">${S.st.audit.brokenAt === null ? "השרשרת תקינה" : "השרשרת שבורה ברשומה " + S.st.audit.brokenAt}</span></div><p class="dim">${S.st.audit.count} רשומות. מוצגות 25 האחרונות. היומן שומר טביעת אצבע של כל פעולה ולא את התוכן שלה.</p><div class="scroll"><table class="t"><thead><tr><th>#</th><th>זמן</th><th>מי</th><th>פעולה</th><th>יעד</th><th>תוצאה</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
const LINK_HE = { instagram: "אינסטגרם", youtube: "יוטיוב", tiktok: "טיקטוק", facebook: "פייסבוק", site: "אתר" };
const ext = (url, label) => `<a class="ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(label)} ↗</a>`;
function renderIdeasTab() {
  if (typing("#tab-ideas")) return;
  // Open forms stay open across refreshes, by name, not by position (the list of competitors changes).
  const openForms = new Set([...document.querySelectorAll("#tab-ideas details.addgoal[open]")].map((d) => d.dataset.k));
  queueMicrotask(() => document.querySelectorAll("#tab-ideas details.addgoal").forEach((d) => { if (openForms.has(d.dataset.k)) d.open = true; }));
  const st = S.st, comps = st.competitors || [], ideas = st.ideas || [], F = st.formats || {};
  const rep = (st.reports || []).find((r) => r.title.startsWith("דוח השראה"));
  const compHtml = comps.map((c) => `<div class="comp"><div class="row2"><b>${esc(c.name)}</b><button class="btn sm ghost" data-act="comp-del" data-id="${esc(c.id)}" aria-label="מחק את ${esc(c.name)}">מחק</button></div>
    <div class="row">${c.links.map((l) => ext(l.url, LINK_HE[l.kind] || "קישור")).join("")}${ext(c.adLibrary, "מודעות פעילות במטא")}</div>
    <span class="sub">${c.items} פריטים בבנק${c.note ? " · " + esc(c.note) : ""}</span>
    <details class="addgoal" data-k="edit-${esc(c.id)}"><summary class="muted">עריכה והוספת קישור</summary><form class="gform compedit" data-id="${esc(c.id)}">
      <label for="ce-name-${esc(c.id)}" class="dim">שם</label><input id="ce-name-${esc(c.id)}" name="name" class="field" maxlength="60" required value="${esc(c.name)}">
      <label for="ce-links-${esc(c.id)}" class="dim">קישורים, אחד בכל שורה (עד 8). כדי להוסיף קישור, הוסף שורה</label><textarea id="ce-links-${esc(c.id)}" name="links" class="field" rows="${Math.max(3, c.links.length + 1)}" dir="ltr">${esc(c.links.map((l) => l.url).join("\n"))}</textarea>
      <label for="ce-note-${esc(c.id)}" class="dim">הערה</label><input id="ce-note-${esc(c.id)}" name="note" class="field" maxlength="200" value="${esc(c.note)}">
      <button class="btn primary sm">שמור שינויים</button></form></details></div>`).join("") || '<p class="muted">עוד אין מתחרים. שלח לי קישורים, או הוסף כאן.</p>';
  const ideaHtml = ideas.map((i) => `<div class="idea"><div class="row2"><b>${esc(i.title)}</b><span class="row"><span class="chip ${i.usedAt ? "ok" : "wait"}">${i.usedAt ? "שומש בתסריט" : "ממתין לתסריט"}</span><button class="btn sm ghost" data-act="idea-del" data-id="${esc(i.id)}" aria-label="מחק את ${esc(i.title)}">מחק</button></span></div>
    <span class="sub">${esc(F[i.format] || i.format)}${i.competitor ? " · " + esc(i.competitor) : ""} · ${ext(i.url, "לפוסט")}</span>
    ${i.hook ? `<span class="sub">פתיחה: ${esc(i.hook)}</span>` : ""}${i.note ? `<span class="sub">למה זה עובד: ${esc(i.note)}</span>` : ""}</div>`).join("") || '<p class="muted">הבנק ריק. שמור כאן פוסט שעבד, עם מה שתפס בו.</p>';
  $("#tab-ideas").innerHTML = `<div class="stack">
  <section class="hud" id="p-irep"><div class="hdr"><span class="cap">דוח השראה שבועי</span><span class="dim">${esc(st.schedule?.next?.research ? "הבא: " + st.schedule.next.research : "")}</span></div>
    <p class="dim">מחקר שוק ומתחרים מסכם מה עובד, ומנהל השיווק מעביר לכותב התסריטים. לומדים את המבנה: פתיחה, פורמט, נושא ותזמון. לא מעתיקים תוכן.</p>
    <div id="irep">${rep ? outRow(rep) : '<p class="muted">עוד אין דוח השראה.</p>'}</div>
    <div class="row"><button class="btn sm" data-act="research-run">הכן דוח השראה עכשיו</button></div></section>
  <section class="hud" id="p-comps"><div class="hdr"><span class="cap">מתחרים</span><span class="dim">${comps.length} במעקב</span></div>${compHtml}
    <details class="addgoal" data-k="newcomp"><summary class="muted">מתחרה חדש</summary><form id="compform" class="gform">
      <label for="c-name" class="dim">שם</label><input id="c-name" class="field" maxlength="60" required>
      <label for="c-links" class="dim">קישורים (אינסטגרם, יוטיוב, טיקטוק, אתר), אחד בכל שורה</label><textarea id="c-links" class="field" rows="3" dir="ltr"></textarea>
      <label for="c-note" class="dim">הערה</label><input id="c-note" class="field" maxlength="200">
      <button class="btn primary sm">הוסף מתחרה</button></form></details></section>
  <section class="hud" id="p-bank"><div class="hdr"><span class="cap">בנק השראה</span><span class="dim">${ideas.filter((i) => !i.usedAt).length} ממתינים לתסריט</span></div>${ideaHtml}
    <details class="addgoal" data-k="newidea"><summary class="muted">שמור פוסט שעבד</summary><form id="ideaform" class="gform">
      <label for="i-url" class="dim">קישור לפוסט</label><input id="i-url" class="field" type="url" dir="ltr" required>
      <label for="i-title" class="dim">במה מדובר</label><input id="i-title" class="field" maxlength="80" required>
      <label for="i-comp" class="dim">של מי</label><select id="i-comp" class="field"><option value="">לא משויך</option>${comps.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select>
      <label for="i-format" class="dim">פורמט</label><select id="i-format" class="field">${Object.entries(F).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join("")}</select>
      <label for="i-hook" class="dim">מה תפס בשנייה הראשונה</label><input id="i-hook" class="field" maxlength="160">
      <label for="i-note" class="dim">למה זה עובד</label><input id="i-note" class="field" maxlength="300">
      <button class="btn primary sm">שמור בבנק</button></form></details></section>
  </div>`;
}
const EVENT = { pending: "בקשת חיבור ממתינה לאישורך", register: "עוזר נרשם", authorize: "נפתח דף אישור", token: "העוזר קיבל אישור גישה", unauthorized: "פנייה בלי הרשאה תקפה", error: "שגיאה בתהליך החיבור", call: "קריאה מעוזר מחובר" };
/** The slides, caption and reply word of a post, on its approval card. */
function postPreview(a) {
  if (!a.images?.length) return "";
  return `<div class="thumbs">${a.images.map((id, i) => `<img src="/media/${esc(id)}.jpg" alt="שקופית ${i + 1}" loading="lazy">`).join("")}</div>
    ${a.caption ? `<div class="cappv">${esc(a.caption)}</div>` : ""}${a.keyword ? `<span class="sub">מענה אוטומטי למי שמגיב ״${esc(a.keyword)}״</span>` : ""}`;
}

// ---------- social: carousel posts and the automatic private reply ----------
/** A picture file → JPEG bytes under the server's limit (Instagram takes JPEG). */
async function toJpeg(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1440 / bmp.width);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.92, 0.85, 0.75, 0.6]) {
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= 1_150_000) return blob;
  }
  throw new Error("התמונה גדולה מדי גם אחרי דחיסה");
}
async function addSlides(files) {
  const room = 10 - S.slides.length;
  if (!files.length) return;
  if (files.length > room) say(`אפשר עד 10 שקופיות. נוספו ${Math.max(room, 0)} הראשונות.`, true);
  for (const f of files.slice(0, Math.max(room, 0))) {
    S.uploading++; renderSocialTab(true);
    try {
      const body = await toJpeg(f);
      const r = await fetch("/api/media", { method: "POST", credentials: "same-origin", headers: { "content-type": "image/jpeg" }, body });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || "ההעלאה נכשלה");
      S.slides.push({ id: j.id, name: f.name });
    } finally { S.uploading--; }
  }
  renderSocialTab(true);
}
function renderSocialTab(force) {
  if (!force && typing("#tab-social")) return;
  const st = S.st, rp = st.replies || { settings: {}, log: [], posts: [] }, set = rp.settings || {};
  // Keep what the owner typed across re-renders.
  const keep = (sel, dflt) => { const e = $(sel); return e ? e.value : dflt; };
  const cap = keep("#cr-caption", ""), kw = keep("#cr-kw", "תוכנית"), msg = keep("#rp-msg", set.message || DEFAULT_REPLY), capN = keep("#rp-cap", String(set.cap || 50));
  const slides = S.slides.map((sl, i) => `<div class="slide"><img src="/media/${esc(sl.id)}.jpg" alt="שקופית ${i + 1}"><span class="num">${i + 1}</span>
    <span class="row"><button type="button" class="btn sm ghost" data-act="slide-up" data-id="${i}" aria-label="הזז קדימה"${i ? "" : " disabled"}>→</button><button type="button" class="btn sm ghost" data-act="slide-del" data-id="${i}" aria-label="הסר שקופית ${i + 1}">✕</button></span></div>`).join("");
  const posts = (rp.posts || []);
  $("#tab-social").innerHTML = `<div class="stack">
  <section class="hud" id="p-carousel"><div class="hdr"><span class="cap">פוסט גלילה חדש</span><span class="dim">${S.slides.length} מתוך 10</span></div>
    <form id="carouselform" class="stack">
      <label class="btn" for="cr-files">בחירת שקופיות (לפי הסדר)</label><input id="cr-files" type="file" accept="image/*" multiple data-change="slides" class="vh">
      ${S.uploading ? `<p class="dim">מעלה ${S.uploading} תמונות…</p>` : ""}
      ${slides ? `<div class="slides">${slides}</div>` : '<p class="dim">2 עד 10 תמונות, לפי הסדר שבו ייגללו. כל תמונה מוקטנת ונשמרת כאן עד שבוע אחרי הפרסום.</p>'}
      <label class="dim" for="cr-caption">כיתוב</label><textarea id="cr-caption" class="field" maxlength="2200" rows="5">${esc(cap)}</textarea>
      <label class="dim" for="cr-kw">מילה שמפעילה מענה אוטומטי (ריק: בלי מענה)</label><input id="cr-kw" class="field" maxlength="30" value="${esc(kw)}">
      <button class="btn primary"${S.slides.length < 2 || S.uploading ? " disabled" : ""}>שליחה לאישור</button>
      <p class="dim">מנהל השיווק יבקש אישור עם כל השקופיות והכיתוב. שום דבר לא מתפרסם לפני שתאשר.</p>
    </form></section>
  <section class="hud" id="p-reply"><div class="hdr"><span class="cap">מענה אוטומטי</span><span class="dim">${set.enabled ? `פעיל · היום ${rp.sentToday || 0} מתוך ${set.cap}` : "כבוי"}</span></div>
    <form id="replyform" class="stack">
      <label class="row"><input type="checkbox" id="rp-on" ${set.enabled ? "checked" : ""}> לשלוח הודעה פרטית אחת למי שמגיב את המילה</label>
      <label class="dim" for="rp-msg">נוסח ההודעה</label><textarea id="rp-msg" class="field" maxlength="1000" rows="7">${esc(msg)}</textarea>
      <label class="dim" for="rp-cap">תקרה ביום (עד 50)</label><input id="rp-cap" class="field num" type="number" min="1" max="50" value="${esc(capN)}">
      <button class="btn primary">שמור עם מפתח גישה</button>
      ${set.enabled ? '<button type="button" class="btn" data-act="reply-off">כבה עכשיו</button>' : ""}
      <p class="dim">הנוסח הוא אישור מראש: כל שינוי בו דורש מפתח גישה. הודעה אחת לכל אדם בכל פוסט, בתוך 7 ימים מהתגובה. אין הודעות המשך. עצירת חירום עוצרת גם את המענה.</p>
      ${rp.webhookReady ? "" : '<p class="dim">החיבור שמודיע על תגובות מאינסטגרם עוד לא הוגדר. צריך סביבת ייצור ושני סודות של אפליקציית מטא (פירוט במסמך הייצור).</p>'}
    </form></section>
  <section class="hud" id="p-replylog"><div class="hdr"><span class="cap">יומן המענה</span></div>
    <div class="list">${(rp.log || []).map((l) => `<div><span>${esc(l.username || "—")} · ״${esc(l.text)}״</span><span class="dim">${esc(replyResultHe(l.result))} · ${time(l.ts)}</span></div>`).join("") || '<div><span class="muted">עדיין אין תגובות.</span></div>'}</div>
    ${posts.length ? `<div class="dim">פוסטים עם מענה: ${posts.map((p) => `״${esc(p.keyword)}״`).join(", ")}</div>` : ""}
    ${rp.canTry && posts.length ? `<form id="tryform" class="row"><label class="vh" for="try-text">תגובה לניסיון</label><input id="try-text" class="field" placeholder="תגובה לניסיון, למשל: תוכנית" maxlength="100"><select id="try-post" class="field" aria-label="פוסט">${posts.map((p) => `<option value="${esc(p.mediaKey)}">״${esc(p.keyword)}״</option>`).join("")}</select><button class="btn sm">נסה</button></form><p class="dim">ניסיון בסימולציה: לא נשלח שום דבר החוצה.</p>` : ""}
  </section>
  </div>`;
}

function renderSettingsTab() {
  if (typing("#tab-settings")) return;
  const st = S.st, list = st.assistants || [], url = location.origin + "/mcp";
  const spent = st.systemUsage?.spentMonth ?? 0, monthLim = st.systemLimit?.monthly, d = st.decisions || {}, nx = st.schedule?.next || {};
  const alerts = st.alerts.filter((x) => x.kind !== "approval_request").slice(0, 5).map((x) => `<div><span>${esc(heFix(x.message))}</span><span class="dim">${time(x.at)}</span></div>`).join("");
  // Keep an open voice section open across re-renders.
  const vOpen = $("#vset")?.open ? " open" : "";
  $("#tab-settings").innerHTML = `<div class="stack">
  <section class="hud" id="p-voiceset"><div class="hdr"><span class="cap">קול המנהל</span></div>
    <label class="row"><input type="checkbox" data-act="voice-speak" ${VOICE.speak ? "checked" : ""}> הקראת תשובות בקול</label>
    <details class="vset" id="vset"${vOpen}><summary class="muted">בחירת קול, מהירות וגובה</summary>
      ${hebrewVoices().length ? `<label class="dim" for="voicesel">קול</label><select id="voicesel" data-change="voice">${hebrewVoices().map((v) => `<option value="${esc(v.voiceURI)}" ${hebrewVoice()?.voiceURI === v.voiceURI ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select>` : '<p class="dim">לא נמצא קול עברי במכשיר.</p>'}
      <label class="dim" for="vrate">מהירות</label><input id="vrate" type="range" min="0.7" max="1.4" step="0.05" value="${VOICE.rate}" data-change="rate">
      <label class="dim" for="vpitch">גובה</label><input id="vpitch" type="range" min="0.6" max="1.4" step="0.05" value="${VOICE.pitch}" data-change="pitch">
      <button class="btn sm" data-act="voice-test">השמע דוגמה</button>
      <p class="dim">רוצה עוד קולות? במק: הגדרות מערכת ← נגישות ← תוכן מוקרא ← קול המערכת ← ניהול קולות ← עברית. באייפון: הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית. אחרי ההורדה מרעננים את הדף.</p>
    </details>
    <p class="dim">הדיבור מעובד בשרתים של יצרן הדפדפן (גוגל בכרום, אפל בספארי). אישורים לא נעשים בקול, רק במסך עם מפתח גישה.</p></section>
  <section class="hud" id="assistants"><div class="hdr"><span class="cap">עוזרים חיצוניים</span></div>
    <div class="dim">כתובת לחיבור עוזר חיצוני, למשל מיוז של מטא:</div><div class="url" dir="ltr">${esc(url)}</div>
    <div class="list">${list.map((a) => `<div><span>${esc(a.name)}<span class="dim"> · ${a.lastUsed ? "פעיל לאחרונה " + time(a.lastUsed) : "עוד לא פעל"}</span></span><button class="btn sm" data-act="revoke" data-id="${esc(a.clientId)}">נתק</button></div>`).join("") || '<div><span class="muted">אין עוזרים מחוברים.</span></div>'}</div>
    <div class="dim">העוזר יכול לקרוא מצב, לשלוח מטרה למנהל, להשהות סוכן ולהפעיל עצירת חירום. אישורים נשארים רק אצלך.</div>
    <div class="row"><button class="btn sm" data-act="newkey">צור מפתח אישי לעוזר</button></div>
    ${S.newKey ? `<div class="confirm"><b>המפתח מוצג פעם אחת. העתק אותו עכשיו:</b><div class="url" dir="ltr">${esc(S.newKey)}</div><div class="dim">בעוזר: כותרת הרשאה מסוג נושא (Bearer) עם המפתח הזה. תוקף: 90 יום. אפשר לנתק בכל רגע.</div><button class="btn sm" data-act="hidekey">הסתר</button></div>` : ""}
    <div class="dim">ניסיונות חיבור אחרונים</div>
    <div class="list">${(st.assistantEvents || []).map((e) => `<div><span>${esc(EVENT[e.kind] || e.kind)}<span class="dim"> · ${time(e.at)}</span>${e.detail ? `<details><summary class="dim">פרטים טכניים</summary><div class="url" dir="ltr">${esc(e.detail)}</div></details>` : ""}</span></div>`).join("") || '<div><span class="muted">עדיין לא היו ניסיונות.</span></div>'}</div></section>
  <section class="hud" id="p-budget"><div class="hdr"><span class="cap">תקציב</span></div>
    <div class="kpi-v num">${spent} ₪</div><div class="dim">הוצאה החודש, מתוך תקרה של ${monthLim ?? "—"} ₪. כרגע הכול בסימולציה ולכן אין הוצאה. ב-${Math.round((d.budgetWarnAt ?? 0.8) * 100)}% תקבל התראה, ובתקרה הכול נעצר.</div>
    <form id="budgetform" class="row"><label for="b-month" class="dim">תקרה חודשית בשקלים</label><input id="b-month" class="field num" type="number" min="0" max="100000" value="${monthLim ?? d.monthlyBudgetIls ?? 0}"><button class="btn sm">שמור עם מפתח גישה</button></form></section>
  <section class="hud" id="p-sched"><div class="hdr"><span class="cap">לוח זמנים</span></div><div class="list">
    <div><span>דוח יומי מהמנהל הראשי</span><span class="dim">${esc(nx.daily || "")}</span></div>
    <div><span>דוח מאוחד כל 3 ימים</span><span class="dim">${esc(nx.rollup || "")}</span></div>
    <div><span>פוסט וידאו (ימים ${(d.contentDays || []).map((x) => ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"][x]).join(", ")})</span><span class="dim">${esc(nx.content || "")}</span></div></div>
    <p class="dim">כל פוסט הוא טיוטה ומחכה לאישור שלך לפני פרסום. תמונות רק לפי בקשה.</p>
    <button class="btn sm" data-act="content-run">נסה יום תוכן עכשיו</button></section>
  <section class="hud"><div class="hdr"><span class="cap">התראות</span></div><div class="list">${alerts || '<div><span class="muted">אין התראות</span></div>'}</div>
    <p class="dim">התראה מיידית כשההוצאה עוברת ${Math.round((d.budgetWarnAt ?? 0.8) * 100)}%, כשסוכן נכשל ${d.escalateAfterFailures ?? 3} פעמים ברצף, כשפעולה נחסמת במדיניות, וכשבקשה מחכה לך יותר מ-${d.approvalStaleHours ?? 24} שעות.</p></section>
  <section class="hud"><div class="hdr"><span class="cap">שמירת מידע</span></div><p class="dim">תוצרים נשמרים ${d.outputRetentionDays ?? 90} יום ונמחקים אחר כך. יומן הביקורת נשמר לתמיד.</p></section>
  <section class="hud" id="p-brain"><div class="hdr"><span class="cap">המוח</span><span class="dim">${st.brain?.used ?? 0} מתוך ${st.brain?.limit ?? 12} טיוטות היום</span></div>
    ${st.brain?.auto
      ? `<p><span class="tag">מוח אוטומטי מחובר</span> <span class="dim">${st.brain.auto.provider === "anthropic" ? "קלוד של אנתרופיק" : "ג׳מיני של גוגל"}</span></p>
    <p class="dim">כל ${d.brainEveryHours ?? 3} שעות, בין ${(d.brainHours ?? [8, 22])[0]}:00 ל-${(d.brainHours ?? [8, 22])[1]}:00, הוא כותב עד ${d.brainBatch ?? 4} טיוטות מתוך המשימות הפתוחות. הכול נשאר טיוטה עד שתאשר. עצירת חירום עוצרת גם אותו.</p>
    <button class="btn sm" data-act="brain-run">הרץ את המוח עכשיו</button>`
      : `<p class="dim">מוח אוטומטי: לא מחובר. כדי לחבר, מוסיפים את המפתח לכספת של גיטהאב ומריצים את הפריסה פעם אחת. ההוראות במדריך חיבור המוח.</p>`}
    <p class="dim">קלוד עובד כמוח כשאתה מבקש ממנו באפליקציה שלו. הוא קורא פעם אחת את המשימות הפתוחות, כותב עד 4 טיוטות קצרות בכל פעם, ויש תקרה של ${st.brain?.limit ?? 12} טיוטות ביום. כך הוא לא מכלה את המכסה של המנוי שלך. את המכסה עצמה רואים בהגדרות של קלוד.</p>
    <p class="dim">סרטונים: עורך הסרטונים מקבל ממנו תיאורי סצנות. לוחצים "העתק את הטקסט", מדביקים בכלי הווידאו של גוגל (פלואו), ואת הטקסט בעברית מוסיפים בעריכה.</p></section>
  <section class="hud"><div class="hdr"><span class="cap">מה מחכה לחיבור בתשלום</span></div><div class="list">
    ${st.brain?.auto ? "" : '<div><span>מוח שעובד לבד, בלי שתבקש (מפתח למודל שפה)</span><span class="tag">החלטות 4, 5</span></div>'}
    <div><span>מקור נתוני אתר</span><span class="tag">החלטה 18</span></div>
    <div><span>וואטסאפ וטלפון</span><span class="tag">החלטות 6, 7</span></div></div></section>
  </div>`;
}

// ---------- live feed → transfers ----------
async function poll() {
  if (!S.st) return;
  let r;
  try { r = await api(`/api/events?after=${S.lastSeq}`); } catch { return; }
  if (!r.events.length) return;
  S.lastSeq = r.events[r.events.length - 1].seq;
  let needRefresh = false;
  for (const e of r.events) {
    if (e.result === "dispatched") continue;
    if (!e.actor.startsWith("agent:") || e.result !== "succeeded") needRefresh = true;
    S.queue.push(visualOf(e));
  }
  if (needRefresh) refresh().then(render).catch(() => {});
  if (!S.running) runQueue();
}
/**
 * Where a real event travels. The main manager talks to department managers (map lines);
 * a department manager talks to its agents (lines in the open department).
 */
function visualOf(e) {
  const v = { text: eventText(e), t: time(e.ts), bad: e.result.startsWith("blocked"), kind: "ok", from: null, to: null, dept: null, pfrom: null, pto: null };
  if (!e.actor.startsWith("agent:")) return v;
  const aid = e.actor.slice(6), a = S.st.agents.find((x) => x.id === aid);
  if (!a) return v;
  const isCore = aid === "manager", isMgr = a.reportsTo === "manager", dept = a.departmentId;
  v.dept = isCore ? null : dept;
  if (v.bad) { v.kind = "bad"; v.from = isCore ? "core" : dept; return v; }
  if (e.result === "approval_required") { v.kind = "wait"; v.from = dept; v.to = "core"; return v; }
  if (e.result !== "succeeded") return v;
  if (e.action === "task.assign") {
    if (isCore) { v.from = "core"; v.to = deptOf(e.target) || null; v.dept = v.to; v.pto = "mgr"; return v; }
    v.from = dept; v.pfrom = "mgr"; v.pto = e.target; return v;
  }
  if (isCore) { v.from = "core"; return v; }
  if (isMgr) { v.from = dept; v.to = "core"; return v; }
  v.from = dept; v.pfrom = aid; v.pto = "mgr"; return v;
}
async function runQueue() {
  S.running = true;
  while (S.queue.length) await show(S.queue.shift());
  S.running = false;
}
function slotPoint(id, toward) {
  if (id === "core") { const s = slots().find((x) => x.id === toward); return s ? seg(s).a : { x: M.cx, y: M.cy }; }
  const s = slots().find((x) => x.id === id); return s ? seg(s).b : null;
}
function panelPoint(id) {
  if (id === "mgr") { const l = document.querySelector("#dpanel line"); return l ? { x: +l.getAttribute("x1"), y: +l.getAttribute("y1") } : null; }
  const l = $("#pl-" + id); return l ? { x: +l.getAttribute("x2"), y: +l.getAttribute("y2") } : null;
}
function fly(pk, a, b, kind) {
  if (!pk || !a || !b) return;
  pk.className = "packet";
  pk.style.offsetPath = `path("M ${a.x} ${a.y} L ${b.x} ${b.y}")`;
  void pk.offsetWidth;
  pk.classList.add(kind === "bad" ? "stop" : kind === "wait" ? "wait" : kind === "back" ? "back" : "go");
}
async function show(v) {
  S.log.push({ t: v.t, text: v.text, shown: RM.matches ? v.text : "", bad: v.bad });
  if (S.log.length > 30) S.log.shift();
  const home = S.built && S.tab === "home";
  if (home) {
    $("#corestate").textContent = v.kind === "bad" && v.from === "core" ? "חוסם" : v.from === "core" ? "משדר" : v.to === "core" ? "קולט" : "מנטר";
    $("#core").classList.toggle("hot", v.from === "core" || v.to === "core");
    if (v.from && v.from !== "core") $("#d-" + v.from)?.classList.add(v.kind === "bad" ? "bad" : "hot");
    $("#m-" + (v.dept || v.from))?.classList.add(v.kind === "bad" ? "bad" : "hot");
    if (v.from && v.to) {
      const a = v.from === "core" ? slotPoint("core", v.to) : slotPoint(v.from), b = v.to === "core" ? slotPoint("core", v.from) : slotPoint(v.to);
      fly($("#packet"), a, b, v.to === "core" && v.kind === "ok" ? "back" : v.kind);
      $("#ln-" + (v.from === "core" ? v.to : v.from))?.classList.add("hot");
    }
    if (v.pfrom && v.pto && v.dept === S.open) {
      fly($("#ppacket"), panelPoint(v.pfrom), panelPoint(v.pto), v.pto === "mgr" ? "back" : "go");
      $("#pa-" + (v.pfrom === "mgr" ? v.pto : v.pfrom))?.classList.add("hot");
    }
    const last = S.log[S.log.length - 1];
    if (!RM.matches) { for (let i = 0; i <= last.text.length; i += 3) { last.shown = last.text.slice(0, i); renderThought(); await sleep(16); } }
    last.shown = last.text; renderThought();
    await sleep(RM.matches ? 250 : 900);
    if (v.to && v.to !== "core" && v.kind !== "bad") $("#d-" + v.to)?.classList.add("hot");
    await sleep(RM.matches ? 150 : 400);
    document.querySelectorAll(".hot, .bad").forEach((x) => { if (!x.classList.contains("btn")) x.classList.remove("hot", "bad"); });
    for (const id of ["#packet", "#ppacket"]) { const p = $(id); if (p) p.className = "packet"; }
    $("#corestate").textContent = S.st.killSwitch ? "עצור" : "מנטר";
  } else {
    const last = S.log[S.log.length - 1]; last.shown = last.text;
  }
}

// ---------- actions ----------
/** A department switch: on starts its manager in simulation; off pauses the manager and every agent in it. */
async function deptSwitch(id) {
  const m = deptManager(id); if (!m) return;
  if (isOn(m)) {
    for (const a of [m, ...deptAgents(id)].filter(isOn)) await act(`/api/agents/${a.id}/mode`, { mode: "paused" });
    say(`מחלקת ${deptName(id)} הושהתה.`);
  } else {
    await act(`/api/agents/${m.id}/mode`, { mode: "simulation" });
    say(`${m.role} הופעל בסימולציה. את הסוכנים מדליקים אחד אחד.`);
  }
}
async function agentSwitch(id) {
  const a = S.st.agents.find((x) => x.id === id); if (!a) return;
  await act(`/api/agents/${id}/mode`, { mode: isOn(a) ? "paused" : "simulation" });
  say(isOn(a) ? `${a.role} הושהה.` : `${a.role} הופעל בסימולציה.`);
}
async function onClick(ev) {
  const b = ev.target.closest("[data-act]"); if (!b || b.disabled) return;
  const id = b.dataset.id;
  try {
    switch (b.dataset.act) {
      case "voice-toggle": return voiceToggle();
      case "voice-test": { const was = VOICE.speak; VOICE.speak = true; speak("שלום, אני המנהל הראשי. כך אני נשמע עכשיו."); VOICE.speak = was; return; }
      case "voice-speak": VOICE.speak = b.checked; localStorage.setItem("cc_speak", VOICE.speak ? "1" : "0"); if (!VOICE.speak) window.speechSynthesis?.cancel(); return;
      case "voice-confirm": await voiceConfirm(); break;
      case "voice-cancel": VOICE.pending = null; renderVoice(); speak("בוטל."); return;
      case "login": { const o = await api("/auth/login/options", {}); await api("/auth/login/verify", { response: await getPasskey(o) }); say(""); return route(); }
      case "codes-done": return route();
      case "logout": await api("/auth/logout", {}); S.built = false; S.st = null; say("יצאת."); return route();
      case "tab": S.tab = id; S.panelSig = ""; window.scrollTo(0, 0); if (id === "chat") { CM.built = false; loadChat(); } return render();
      case "cm-send": return chatSend(b.dataset.text);
      case "cm-open": CM.open.has(id) ? CM.open.delete(id) : CM.open.add(id); CM.sig = ""; return renderChatFeed();
      case "cm-copy": { const c = findCard(id); if (!c) return; await navigator.clipboard.writeText(cardText(c)).then(() => say("הטקסט הועתק."), () => say("ההעתקה נכשלה. אפשר לפתוח ולסמן ידנית.", true)); return; }
      case "cm-edit": { const c = findCard(id); if (!c) return; CM.ref = id; const i = $("#cm-in"); i.placeholder = `מה לשנות ב"${c.title}"?`; i.focus(); renderChatRef(); return; }
      case "cm-unref": CM.ref = null; $("#cm-in").placeholder = "כתוב למנהל…"; renderChatRef(); return;
      case "cm-mic": return chatMic();
      case "open-dept": S.open = S.open === id && window.matchMedia("(max-width: 760px)").matches ? "" : id; return render();
      case "dept-switch": await deptSwitch(id); break;
      case "agent-switch": await agentSwitch(id); break;
      case "kill": await api("/api/kill", {}); say("עצירת חירום הופעלה."); break;
      case "resume": await act("/api/resume", {}); say("הפעילות חודשה."); break;
      case "bootstrap": { const r = await act("/api/bootstrap", {}); say(r.created ? `המבנה הוקם. ${r.policyRequests.length} בקשות הרשאה ממתינות לאישורך.` : "המבנה כבר קיים."); break; }
      case "org-update": { const r = await act("/api/org/update", {}); say(`המבנה עודכן: ${r.changed.length} סוכנים שויכו מחדש. ${r.policyRequests.length} בקשות הרשאה ממתינות לאישורך.`); break; }
      case "approve": { const r = await act(`/api/approvals/${id}/decide`, { decision: "approve" }); say(r.post === "published" ? "אושר. הפוסט פורסם בסימולציה." : "אושר."); break; }
      case "reject": await act(`/api/approvals/${id}/decide`, { decision: "reject" }); say("נדחה."); break;
      case "apply": await act(`/api/approvals/${id}/apply`, {}); say("השינוי הוחל כגרסה חדשה."); break;
      case "mode": await act(`/api/agents/${id}/mode`, { mode: b.dataset.mode }); say("המצב עודכן."); break;
      case "revoke": await api(`/api/assistants/${id}/revoke`, {}); say("העוזר נותק."); break;
      case "pending-approve": await act(`/api/assistants/pending/${id}/approve`, {}); say("החיבור אושר. העוזר ימשיך לבד."); break;
      case "pending-deny": await api(`/api/assistants/pending/${id}/deny`, {}); say("בקשת החיבור נדחתה."); break;
      case "newkey": { const k = await act("/api/assistants/key", { name: "מפתח אישי" }); S.newKey = k.key; say("נוצר מפתח אישי."); break; }
      case "hidekey": S.newKey = null; return render();
      case "budget-set": await act("/api/budget", { monthly: Number(id) }); say(`התקרה נקבעה: ${id} ₪ לחודש.`); break;
      case "alerts-seen": await api("/api/alerts/seen", { upTo: Number(id) }); break;
      case "copy-out": {
        const o = [...(S.st.outputs || []), ...(S.st.reports || [])].find((x) => x.id === id);
        if (o) { await navigator.clipboard.writeText(o.body.slice(1).join("\n")); say("הטקסט הועתק. אפשר להדביק בפלואו."); }
        break;
      }
      case "report-now": { const r = await act(`/api/reports/${id}`, {}); say(r.status === "executed" ? "הדוח מוכן." : "הדוח לא הוכן: " + (REASON[r.reason] || "המנהל הראשי לא פועל")); break; }
      case "brain-run": { say("המוח כותב…"); const r = await act("/api/brain/run", {}); say(r.written ? `המוח כתב ${r.written} טיוטות.${r.errors.length ? " " + r.errors[0] : ""}` : (r.errors[0] || "אין משימות פתוחות למוח, או שהגעת לתקרה היומית."), !r.written && r.errors.length > 0); break; }
      case "content-run": { const r = await act("/api/content/run", {}); say(r.post ? "יום תוכן רץ. הפוסט מחכה לאישורך." : "יום התוכן נעצר: אחד הסוכנים לא פועל."); break; }
      case "comp-del": await api(`/api/competitors/${id}/delete`, {}); say("המתחרה נמחק."); break;
      case "idea-del": await api(`/api/inspiration/${id}/delete`, {}); say("נמחק מהבנק."); break;
      case "research-run": { const r = await act("/api/research/run", {}); say(r.report ? "דוח ההשראה מוכן והועבר לשיווק." : "הדוח לא הוכן: אחד הסוכנים בדרך לא פועל."); break; }
      case "goal-del": await act(`/api/goals/${id}/delete`, {}); say("היעד נמחק."); break;
      case "slide-del": S.slides.splice(Number(id), 1); return renderSocialTab(true);
      case "slide-up": { const i = Number(id); if (i > 0) [S.slides[i - 1], S.slides[i]] = [S.slides[i], S.slides[i - 1]]; return renderSocialTab(true); }
      case "reply-off": await api("/api/replies/settings", { enabled: false }); say("המענה האוטומטי כבוי."); break;
      default: return;
    }
    await refresh(); render(); poll();
  } catch (e) { say(e.message, true); }
}
async function onSubmit(ev) {
  ev.preventDefault();
  const f = ev.target;
  if (f.id === "cm-form") { const i = $("#cm-in"); const t = i.value.trim(); if (t) { i.value = ""; chatSend(t); } return; }
  try {
    if (f.id === "setup") {
      const setupToken = $("#tok").value.trim();
      const o = await api("/auth/register/options", { setupToken });
      const r = await api("/auth/register/verify", { setupToken, response: await createPasskey(o) });
      say("מפתח הגישה נרשם.");
      return r.recoveryCodes ? codesScreen(r.recoveryCodes) : route();
    }
    if (f.id === "recover") { const r = await api("/auth/recover", { code: $("#rc").value }); say(`נכנסת עם קוד שחזור. נותרו ${r.left} קודים.`); return route(); }
    if (f.id === "goalform") {
      await act("/api/goals", { title: $("#g-title").value.trim(), dept: $("#g-dept").value, metric: $("#g-metric").value, target: Number($("#g-target").value) });
      $("#g-title").value = ""; $("#addgoal").open = false; say("היעד נוסף.");
      await refresh(); return render();
    }
    if (f.id === "compform") {
      await api("/api/competitors", { name: $("#c-name").value, links: $("#c-links").value, note: $("#c-note").value });
      say("המתחרה נוסף."); document.activeElement?.blur(); await refresh(); return render();
    }
    if (f.classList.contains("compedit")) {
      await api(`/api/competitors/${f.dataset.id}`, { name: f.querySelector("[name=name]").value, links: f.querySelector("[name=links]").value, note: f.querySelector("[name=note]").value });
      say("המתחרה עודכן."); document.activeElement?.blur(); await refresh(); return render();
    }
    if (f.id === "ideaform") {
      await api("/api/inspiration", { url: $("#i-url").value, title: $("#i-title").value, competitorId: $("#i-comp").value, format: $("#i-format").value, hook: $("#i-hook").value, note: $("#i-note").value });
      say("נשמר בבנק ההשראה."); document.activeElement?.blur(); await refresh(); return render();
    }
    if (f.id === "carouselform") {
      const r = await api("/api/carousel", { media: S.slides.map((x) => x.id), caption: $("#cr-caption").value, keyword: $("#cr-kw").value });
      S.slides = []; $("#cr-caption").value = ""; document.activeElement?.blur();
      say(r.approvalId ? "הפוסט נשלח לאישור. הוא מחכה לך במסך האישורים." : "נשמר."); await refresh(); return render();
    }
    if (f.id === "replyform") {
      await act("/api/replies/settings", { enabled: $("#rp-on").checked, message: $("#rp-msg").value, cap: Number($("#rp-cap").value) });
      document.activeElement?.blur(); say("הגדרות המענה נשמרו."); await refresh(); return renderSocialTab(true);
    }
    if (f.id === "tryform") {
      const r = await api("/api/replies/try", { mediaKey: $("#try-post").value, text: $("#try-text").value });
      say("תוצאת הניסיון: " + replyResultHe(r.result)); await refresh(); return renderSocialTab(true);
    }
    if (f.id === "budgetform") { const v = Number($("#b-month").value); await act("/api/budget", { monthly: v }); say(`התקרה נקבעה: ${v} ₪ לחודש.`); await refresh(); return render(); }
    if (f.id === "newagent") {
      const r = await act("/api/agents/new", { role: $("#w-role").value, dept: $("#w-dept").value, prompt: $("#w-prompt").value });
      $("#w-role").value = ""; $("#w-prompt").value = "";
      say(`הסוכן נוצר כבוי. ${r.policyRequests.length} בקשות הרשאה מחכות לאישורך.`); await refresh(); return render();
    }
    if (f.id === "newdept") {
      const r = await act("/api/departments/new", { name: $("#w-dname").value, managerRole: $("#w-dmgr").value });
      $("#w-dname").value = ""; $("#w-dmgr").value = "";
      say(`המחלקה נוצרה עם מנהל, כבויה. ${r.policyRequests.length} בקשות הרשאה מחכות לאישורך.`); await refresh(); return render();
    }
    if (f.id === "goal") {
      const text = $("#goaltext").value.trim(); if (!text) return;
      chat("me", text);
      $("#goaltext").value = "";
      await sendGoal(text);
      await poll();
    }
  } catch (e) { say(e.message, true); }
}

window.__hudIdle = () => !S.running && S.queue.length === 0;
window.__hudSteps = () => S.log.map((l) => l.text);
boot().catch((e) => say(e.message, true));
