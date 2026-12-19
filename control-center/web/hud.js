"use strict";
// Protrack control center — HUD (stage C). Plain JS, no build step.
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
  "agent.activate": "הפעלת סוכן", "assistant.connect": "חיבור עוזר חיצוני", "assistant.revoke": "ניתוק עוזר חיצוני", "assistant.key_created": "יצירת מפתח אישי לעוזר", "assistant.deny": "דחיית חיבור עוזר", "assistant.get_status": "עוזר: קריאת מצב", "assistant.list_agents": "עוזר: רשימת סוכנים", "assistant.list_pending_approvals": "עוזר: בקשות ממתינות", "assistant.recent_activity": "עוזר: יומן פעילות", "assistant.send_goal_to_manager": "עוזר: מטרה למנהל", "assistant.set_agent_mode": "עוזר: שינוי מצב סוכן", "assistant.emergency_stop": "עוזר: עצירת חירום", "agent.rollback": "שחזור גרסה", "agent.update_config": "עדכון הגדרות", "agent.archive": "ארכוב סוכן",
  "approval.approve": "אישור", "approval.reject": "דחייה", "auth.login": "כניסה", "auth.passkey_registered": "רישום מפתח גישה",
  "auth.recovery_code_used": "כניסה עם קוד שחזור", recover: "שחזור אחרי קריסה",
};
const REASON = {
  kill_switch: "עצירת חירום", agent_off: "הסוכן כבוי", agent_paused: "הסוכן מושהה", agent_unknown: "סוכן לא קיים", policy_denied: "אסור במדיניות",
  not_allowed: "אין הרשאה לפעולה", space_denied: "אין הרשאה למידע הזה", target_not_allowed: "יעד לא מורשה", rate_limit: "חריגה ממכסה יומית",
  approval_rejected: "נדחה על ידך", approval_race: "האישור כבר נוצל", budget: "אין תקציב", no_adapter: "אין חיבור", idempotency_conflict: "התנגשות בקשות",
  in_progress: "כבר בביצוע", agent_cannot_create_agent: "סוכן לא יוצר סוכן", owner_only: "רק הבעלים", no_matching_approval: "אין אישור מתאים",
};
const RESULT = { ok: "בוצע", blocked: "נחסם", dispatched: "נשלח לביצוע", succeeded: "בוצע בסימולציה", approval_required: "ממתין לאישורך", duplicate: "כבר בוצע, לא חוזר", pending: "ממתין לאישור", unknown: "תוצאה לא ידועה", "failed:transient": "נכשל זמנית", "failed:permanent": "נכשל" };
const TARGET = { instagram: "אינסטגרם", "daily-report": "דוח יומי", trainees: "נתוני מתאמנים", vendor: "ספק", plan: "תוכנית", draft: "טיוטה", "site-traffic": "נתוני תנועה", "goal-summary": "סיכום מטרה", system: "המערכת", owner: "הבעלים", "owner-notes": "הערות אישיות" };
const MODE = { off: "כבוי", paused: "מושהה", simulation: "סימולציה", active: "פעיל" };
const STATUS = { pending: "ממתין", approved: "אושר", rejected: "נדחה", expired: "פג תוקף", consumed: "נוצל", revoked: "בוטל" };
const DECISION = { allow: "מותר", preapproved: "מאושר מראש", approval: "דורש אישור" };
const ENV = { dev: "פיתוח", test: "בדיקות", staging: "טרום-ייצור", prod: "ייצור" };

// ---------- state ----------
const S = { session: null, st: null, tab: "hud", sel: "mkt", lastSeq: 0, queue: [], running: false, log: [], timers: [], built: false };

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

// ---------- map geometry ----------
const M = { W: 800, H: 700, cx: 400, cy: 350 };
const SLOTS = ["mkt", "data", "prod", "ops", "cs", "new"];
const PTS = [-60, 0, 60, 120, 180, 240].map((a) => ({ x: M.cx + 285 * Math.cos((a * Math.PI) / 180), y: M.cy + 270 * Math.sin((a * Math.PI) / 180) }));
function pt(node, toward) {
  if (node !== "core") return PTS[SLOTS.indexOf(node)];
  if (!toward) return { x: M.cx, y: M.cy };
  const a = Math.atan2(toward.y - M.cy, toward.x - M.cx);
  return { x: M.cx + 86 * Math.cos(a), y: M.cy + 86 * Math.sin(a) };
}
function nodeOf(agentId) {
  const a = S.st?.agents.find((x) => x.id === agentId);
  if (!a || a.departmentId === "mgmt") return "core";
  return SLOTS.includes(a.departmentId) ? a.departmentId : "core";
}
const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function place(e, l, t, w, h) { e.style.left = l + "px"; e.style.top = t + "px"; if (w) e.style.width = w + "px"; if (h) e.style.height = h + "px"; }

// ---------- screens ----------
async function boot() {
  $("#today").textContent = new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" }) + " · שעון ירושלים";
  document.addEventListener("click", onClick);
  document.addEventListener("change", (e) => {
    const el = e.target.closest("[data-change]"); if (!el) return;
    if (el.dataset.change === "voice") { VOICE.voiceURI = el.value; localStorage.setItem("cc_voice", el.value); }
    if (el.dataset.change === "rate") { VOICE.rate = Number(el.value); localStorage.setItem("cc_rate", el.value); }
    if (el.dataset.change === "pitch") { VOICE.pitch = Number(el.value); localStorage.setItem("cc_pitch", el.value); }
  });
  document.addEventListener("submit", onSubmit);
  await route();
}
async function route() {
  S.session = await api("/api/session");
  stopTimers();
  if (!S.session.registered) return setupScreen();
  if (!S.session.loggedIn) return loginScreen();
  await refresh();
  if (!S.built) buildHud();
  S.lastSeq = S.st.audit.count;
  S.log = S.st.audit.recent.filter((e) => e.result !== "dispatched").slice(0, 6).reverse().map((e) => ({ t: time(e.ts), text: eventText(e), bad: e.result.startsWith("blocked") }));
  render();
  S.timers.push(setInterval(poll, 1500), setInterval(() => refresh().then(render).catch(() => {}), 3000));
}
function stopTimers() { S.timers.forEach(clearInterval); S.timers = []; }
async function refresh() { S.st = await api("/api/state"); }

function setupScreen() {
  $("#tabs").hidden = true; $("#topchips").innerHTML = ""; S.built = false;
  $("#view").innerHTML = `<form class="panel auth" id="setup"><div class="hd"><h2>הקמה: רישום מפתח הגישה של הבעלים</h2><span class="tag">פעם אחת</span></div>
    <p class="muted">צריך את קוד ההקמה מהשרת. אחרי הרישום תקבל 10 קודי שחזור.</p>
    <label for="tok">קוד הקמה</label><div class="row"><input id="tok" class="field" dir="ltr" autocomplete="off" required><button class="btn primary">רישום מפתח גישה</button></div></form>`;
}
function loginScreen() {
  $("#tabs").hidden = true; $("#topchips").innerHTML = ""; S.built = false;
  $("#view").innerHTML = `<div class="panel auth"><div class="hd"><h2>כניסה לחדר הבקרה</h2><span class="tag">מפתח גישה</span></div>
    <button class="btn primary" data-act="login">כניסה עם מפתח גישה</button>
    <details><summary class="muted">כניסה עם קוד שחזור</summary><form id="recover" class="row"><label for="rc" class="sr">קוד שחזור</label><input id="rc" class="field" dir="ltr" autocomplete="off" required><button class="btn">כניסה</button></form></details></div>`;
}
function codesScreen(codes) {
  $("#view").innerHTML = `<div class="panel auth"><div class="hd"><h2>קודי שחזור: שמור אותם עכשיו</h2><span class="tag">מוצג פעם אחת</span></div>
    <p class="muted">כל קוד עובד פעם אחת, אם מפתח הגישה יאבד.</p><div class="codes" id="codelist">${codes.map(esc).join("<br>")}</div>
    <button class="btn primary" data-act="codes-done">שמרתי, המשך</button></div>`;
}

// ---------- HUD skeleton (built once) ----------
function buildHud() {
  S.built = true;
  $("#tabs").hidden = false;
  $("#view").innerHTML = `
  <section class="kpis" aria-label="מצב כללי" id="kpis"></section>
  <div id="tab-hud" class="grid3">
    <aside class="side">
      <section class="panel" id="p-sec" aria-labelledby="sec-h"><div class="hd"><h2 id="sec-h">מחלקה</h2><span class="tag">מחלקה נבחרת</span></div><div id="sector"></div></section>
      <section class="panel" id="p-bud" aria-labelledby="bud-h"><div class="hd"><h2 id="bud-h">עלות היום</h2><span class="tag">תקציב</span></div><div class="gauge" id="gauge"></div></section>
      <section class="panel" id="p-voice" aria-labelledby="voice-h"><div class="hd"><h2 id="voice-h">דיבור עם המנהל</h2><span class="tag">קול</span></div><div class="bars" id="bars" aria-hidden="true"></div><div id="voice"></div></section>
    </aside>
    <div class="center">
      <div class="mapbox" id="p-map"><div class="map" id="map"></div><div class="mlist" id="mlist" aria-label="מחלקות"></div></div>
      <section class="panel" id="p-log" aria-labelledby="log-h"><div class="hd"><h2 id="log-h">יומן המנהל הראשי</h2><span class="tag">חי · מודל דמה</span></div>
        <form id="goal" class="row"><label for="goaltext" class="sr">מטרה למנהל הראשי</label><input id="goaltext" class="field" maxlength="300" placeholder="מטרה למנהל הראשי, למשל: להכין קמפיין לחנוכה" required><button class="btn primary">שלח למנהל</button></form>
        <div class="log" id="log" aria-live="polite"></div></section>
    </div>
    <aside class="side">
      <section class="panel" id="p-ap" aria-labelledby="ap-h"><div class="hd"><h2 id="ap-h">ממתין לאישורך</h2><span class="tag">אבטחה</span></div><div id="aplist"></div></section>
      <section class="panel" id="p-al" aria-labelledby="al-h"><div class="hd"><h2 id="al-h">התראות והחלטות</h2><span class="tag">מקובץ</span></div><div id="alerts"></div></section>
      <section class="panel" id="p-as" aria-labelledby="as-h"><div class="hd"><h2 id="as-h">עוזרים חיצוניים</h2><span class="tag">חיבור</span></div><div id="assistants"></div></section>
    </aside>
  </div>
  <div id="tab-approvals" hidden></div>
  <div id="tab-agents" hidden></div>
  <div id="tab-audit" hidden></div>
  <section class="panel ticker" aria-label="יומן ביקורת רץ"><div class="track" id="ticker"></div></section>`;
  const bars = $("#bars");
  for (let i = 0; i < 30; i++) { const b = el("span"); b.style.animationDelay = `-${((i * 137) % 900) / 1000}s`; bars.append(b); }
  buildMap();
}

function buildMap() {
  const map = $("#map");
  const base = svgEl("svg", { class: "layer", width: M.W, height: M.H, viewBox: `0 0 ${M.W} ${M.H}`, "aria-hidden": "true" });
  SLOTS.forEach((id, i) => {
    const p = PTS[i]; const s = pt("core", p);
    base.append(svgEl("line", { x1: s.x, y1: s.y, x2: p.x, y2: p.y, stroke: "currentColor", "stroke-opacity": ".35", "stroke-dasharray": id === "cs" || id === "new" ? "3 6" : "none" }));
    if (id !== "cs" && id !== "new") base.append(svgEl("line", { class: "flow", x1: s.x, y1: s.y, x2: p.x, y2: p.y, stroke: "currentColor", "stroke-width": "2", "stroke-dasharray": "3 22" }));
    base.append(svgEl("circle", { cx: s.x, cy: s.y, r: "3", fill: "currentColor" }));
  });
  map.append(base);
  const hot = svgEl("svg", { class: "layer", id: "hot", width: M.W, height: M.H, viewBox: `0 0 ${M.W} ${M.H}`, "aria-hidden": "true" });
  map.append(hot);
  // reactor
  const r = svgEl("svg", { class: "reactor", width: 360, height: 360, viewBox: "-210 -210 420 420", "aria-hidden": "true" });
  place(r, M.cx - 180, M.cy - 180);
  r.append(svgEl("circle", { r: 204, fill: "none", stroke: "currentColor", "stroke-opacity": ".18" }));
  const ticks = svgEl("g", { class: "spin" });
  for (let i = 0; i < 72; i++) ticks.append(svgEl("line", { x1: 0, y1: -(i % 6 ? 186 : 196), x2: 0, y2: -178, transform: `rotate(${i * 5})`, stroke: "currentColor", "stroke-opacity": i % 6 ? ".45" : ".9", "stroke-width": i % 6 ? 1 : 2 }));
  const dash = svgEl("g", { class: "spinr" });
  dash.append(svgEl("circle", { r: 166, fill: "none", stroke: "currentColor", "stroke-width": 3, "stroke-dasharray": "70 18 12 18 140 30", "stroke-opacity": ".75" }));
  const txt = svgEl("g", { class: "spin2" });
  txt.append(svgEl("path", { id: "rt", d: "M -150 0 A 150 150 0 1 1 150 0 A 150 150 0 1 1 -150 0", fill: "none" }));
  const t = svgEl("text", { "font-size": 11, "letter-spacing": 1.5, fill: "currentColor", "fill-opacity": ".8" });
  const tp = svgEl("textPath", { href: "#rt", id: "ringtext" }); t.append(tp); txt.append(t);
  r.append(ticks, dash, txt, svgEl("circle", { r: 132, fill: "none", stroke: "currentColor", "stroke-opacity": ".35" }), svgEl("circle", { r: 128, fill: "none", stroke: "currentColor", "stroke-opacity": ".15", "stroke-width": 8 }));
  map.append(r);
  const sw = el("div", "sweep"); place(sw, M.cx - 110, M.cy - 110, 220, 220); map.append(sw);
  const core = el("div", "core"); core.id = "core"; place(core, M.cx - 86, M.cy - 86, 172, 172);
  core.innerHTML = `<svg aria-hidden="true" width="52" height="52" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="coreicon"><circle cx="32" cy="14" r="5"/><circle cx="14" cy="38" r="5"/><circle cx="50" cy="38" r="5"/><circle cx="32" cy="52" r="4"/><circle cx="32" cy="32" r="7"/><path d="M32 19v6M19 36l7-2M45 36l-7-2M32 39v9M18 34l10-16M46 34 36 18"/></svg><b>המנהל הראשי</b><span class="dim" id="corestate">מנטר</span>`;
  core.querySelector("svg").style.color = "var(--a)";
  map.append(core);
  const pk = el("div", "packet"); pk.id = "packet"; map.append(pk);
  SLOTS.forEach((id, i) => {
    const b = el("button", "node"); b.dataset.act = "select"; b.dataset.id = id; b.id = "node-" + id;
    place(b, Math.round(PTS[i].x - 112), Math.round(PTS[i].y - 60));
    map.append(b);
  });
  const ban = el("div", "banner"); ban.id = "banner"; ban.setAttribute("role", "status"); ban.textContent = "ממתין לפעילות"; map.append(ban);
}

// ---------- render from state ----------
function render() {
  const st = S.st; if (!st || !S.built) return;
  document.body.classList.toggle("halt", st.killSwitch);
  $("#haltbar").hidden = !st.killSwitch;
  const pc = st.pendingConnections || [];
  $("#pendingbar").hidden = !pc.length;
  $("#pendingbar").innerHTML = pc.map((r) => `<div class="pbar"><span><b>בקשת חיבור מעוזר: ${esc(r.clientName)}</b> · ודא שהקוד זהה לקוד אצל העוזר</span><span class="code num">${esc(r.code.slice(0, 3) + " " + r.code.slice(3))}</span>
    <span class="row"><button class="btn primary sm" data-act="pending-approve" data-id="${esc(r.id)}">אשר עם מפתח גישה</button><button class="btn sm" data-act="pending-deny" data-id="${esc(r.id)}">דחה</button></span></div>`).join("");
  $("#mbar").innerHTML = `<button class="btn primary" data-act="voice-toggle">${VOICE.listening ? "מקשיב…" : "לחץ ודבר"}</button>${st.killSwitch ? '<button class="btn kill" data-act="resume">חידוש פעילות</button>' : '<button class="btn kill" data-act="kill">עצירת חירום</button>'}`;
  $("#mbar").hidden = false;
  $("#topchips").innerHTML = `<span class="chip">סביבה: ${esc(ENV[st.env] || st.env)}</span><span class="chip"><span class="dot"></span>מצב: ${st.killSwitch ? "עצירה" : "סימולציה"}</span>
    ${st.killSwitch ? '<button class="btn kill" data-act="resume">חידוש פעילות · מפתח גישה</button>' : '<button class="btn kill" data-act="kill">עצירת חירום</button>'}<button class="btn sm" data-act="logout">יציאה</button>`;
  const tabs = [["hud", "מרכז השליטה"], ["approvals", "אישורים"], ["agents", "סוכנים"], ["audit", "יומן ביקורת"]];
  $("#tabs").innerHTML = tabs.map(([id, n]) => `<button data-act="tab" data-id="${id}" ${S.tab === id ? 'aria-current="page"' : ""}>${n}</button>`).join("") +
    ["כספים", "למידה", "הגדרות"].map((n) => `<button disabled>${n} <span class="later">· שלב מאוחר</span></button>`).join("");
  for (const id of ["hud", "approvals", "agents", "audit"]) $("#tab-" + id).hidden = S.tab !== id;

  const pilots = st.agents.filter((a) => a.pilot);
  const pend = st.approvals.filter((a) => a.status === "pending");
  $("#kpis").innerHTML = kpi("סוכני פיילוט בסימולציה", `${pilots.filter((a) => a.mode === "simulation" || a.mode === "active").length}/${pilots.length || 4}`, `${st.agents.length - pilots.length} מתוכננים, כבויים`) +
    kpi("ממתין לאישורך", String(pend.length), pend.length ? "יש בקשות פתוחות" : "אין בקשות") +
    kpi("מתאמים חיים", String(st.liveAdapters ?? 0), "סימולציה בלבד") +
    kpi("יומן ביקורת", st.audit.brokenAt === null ? "תקין" : "שבור", `${st.audit.count} רשומות`);

  $("#ringtext").textContent = `ליבת הבקרה של פרוטרק · מצב ${st.killSwitch ? "עצירה" : "סימולציה"} · סוכני פיילוט ${pilots.filter((a) => a.mode === "simulation").length} מתוך ${pilots.length} · מתאמים חיים 0 · יומן ביקורת ${st.audit.brokenAt === null ? "תקין" : "שבור"} · `;
  renderNodes(); renderMobileList(); renderSector(); renderApprovals(); renderAlerts(); renderAssistants(); if (!VOICE.listening) renderVoice(); renderGauge(); renderLog(); renderTicker();
  if (S.tab === "approvals") renderApprovalsTab();
  if (S.tab === "agents") renderAgentsTab();
  if (S.tab === "audit") renderAuditTab();
}
const kpi = (label, v, sub) => `<div class="panel kpi"><div class="muted">${esc(label)}</div><div class="v num">${esc(v)}</div><div class="dim">${esc(sub)}</div></div>`;

function renderMobileList() {
  const st = S.st, box = $("#mlist"); if (!box) return;
  const dept = Object.fromEntries(st.departments.map((d) => [d.id, d]));
  const core = `<div class="mcore" id="m-core"><span class="mdot"></span><span><b>המנהל הראשי</b> · <span id="m-corestate">${$("#corestate")?.textContent || "מנטר"}</span></span></div>`;
  box.innerHTML = core + SLOTS.filter((id) => id !== "new").map((id, i) => {
    const d = dept[id]; if (!d) return "";
    const ag = st.agents.filter((a) => a.departmentId === id);
    const on = ag.filter((a) => a.mode === "simulation" || a.mode === "active").length;
    return `<button class="mnode ${S.sel === id ? "sel" : ""} ${ag.length ? "" : "locked"}" id="m-node-${id}" data-act="select" data-id="${id}" aria-pressed="${S.sel === id}">
      <span class="nm"><span>${esc(d.name)}</span><span class="num tag">0${i + 1}</span></span>
      <span class="segs">${ag.map((a) => `<span class="${a.mode === "simulation" || a.mode === "active" ? "on" : ""}"></span>`).join("") || "<span></span>"}</span>
      <span class="dim">${ag.length ? `${on} פועלים · ${ag.length - on} כבויים` : "נעולה · נשארת בידיך"}</span></button>`;
  }).join("");
}

function renderNodes() {
  const st = S.st;
  const dept = Object.fromEntries(st.departments.map((d) => [d.id, d]));
  SLOTS.forEach((id, i) => {
    const b = $("#node-" + id);
    b.classList.toggle("sel", S.sel === id);
    b.setAttribute("aria-pressed", S.sel === id ? "true" : "false");
    if (id === "new") { b.innerHTML = `<span class="nm"><span>מחלקה חדשה</span><span class="num tag">חדש</span></span><span class="muted">אשף יצירה, בלי קוד</span><span class="dim">בשלב הבא</span>`; b.classList.add("locked"); return; }
    const d = dept[id];
    const ag = st.agents.filter((a) => a.departmentId === id);
    if (!d) { b.innerHTML = `<span class="nm"><span>—</span></span><span class="muted">טרם הוקם</span>`; return; }
    const mgr = ag.find((a) => a.reportsTo === "manager" && !a.pilot) || ag.find((a) => a.reportsTo === "manager");
    const on = ag.filter((a) => a.mode === "simulation" || a.mode === "active").length;
    b.classList.toggle("locked", ag.length === 0);
    b.innerHTML = `<span class="nm"><span>${esc(d.name)}</span><span class="num tag">0${i + 1}</span></span>
      <span class="muted">${ag.length ? "מנהל: " + esc(mgr ? mgr.role : "—") : "נעולה · נשארת בידיך"}</span>
      <span class="segs">${ag.map((a) => `<span class="${a.mode === "simulation" || a.mode === "active" ? "on" : ""}"></span>`).join("") || "<span></span>"}</span>
      <span class="dim">${ag.length ? `${on} פועלים · ${ag.length - on} כבויים` : "אין סוכנים"}</span>`;
  });
}

function renderSector() {
  const st = S.st;
  const d = st.departments.find((x) => x.id === S.sel);
  $("#sec-h").textContent = S.sel === "new" ? "מחלקה חדשה" : d ? d.name : "מחלקה";
  if (S.sel === "new") { $("#sector").innerHTML = `<p class="muted">אשף יצירת מחלקה וסוכן ייבנה בשלב הבא. סוכן חדש ייווצר כבוי ובלי הרשאות, ויופעל רק אחרי סימולציה ואישור שלך.</p>`; return; }
  const ag = st.agents.filter((a) => a.departmentId === S.sel);
  if (!ag.length) { $("#sector").innerHTML = `<p class="muted">${S.sel === "cs" ? "שירות הלקוחות נשאר בידיך. אין להפעיל כאן סוכן בשלב זה." : "אין סוכנים."}</p>`; return; }
  $("#sector").innerHTML = `<div class="list">${ag.map((a) => `<div><span><span class="agent-dot ${a.mode === "simulation" || a.mode === "active" ? "on" : ""}"></span>${esc(a.role)}${a.pilot ? ' <span class="tag">פיילוט</span>' : ""}</span>
    <span class="row">${["off", "paused", "simulation"].map((m) => `<button class="btn sm" data-act="mode" data-id="${a.id}" data-mode="${m}" aria-pressed="${a.mode === m}">${MODE[m]}</button>`).join("")}</span></div>`).join("")}</div>`;
}

function renderApprovals() {
  const st = S.st;
  const items = st.approvals.filter((a) => a.status === "pending" || (a.isChange && a.status === "approved"));
  if (!st.agents.length) { $("#aplist").innerHTML = `<p class="muted">עדיין אין מבנה ארגוני.</p><button class="btn primary" data-act="bootstrap">הקמת מבנה ארגוני</button><p class="dim">6 מחלקות ו-19 סוכנים, כולם כבויים ובלי הרשאות.</p>`; return; }
  if (!items.length) { $("#aplist").innerHTML = `<p class="muted">אין בקשות פתוחות.</p>`; return; }
  $("#aplist").innerHTML = items.slice(0, 4).map((a) => `<div class="ap"><div class="dim">${esc(agentName(a.agentId))}</div><b>${esc(ACTION[a.action] || a.action)} ← ${esc(targetHe(a.target))}</b>
    <div class="dim">${esc(a.reason)}${a.risk ? " · סיכון: " + esc(a.risk) : ""}</div>
    <div class="row">${a.status === "pending" ? `<button class="btn primary sm" data-act="approve" data-id="${a.id}">אשר עם מפתח גישה</button><button class="btn sm" data-act="reject" data-id="${a.id}">דחה</button>` : `<button class="btn primary sm" data-act="apply" data-id="${a.id}">החל את השינוי</button>`}</div></div>`).join("") +
    (items.length > 4 ? `<button class="btn sm" data-act="tab" data-id="approvals">עוד ${items.length - 4} בקשות</button>` : "");
}

function renderAlerts() {
  const st = S.st;
  const a = st.alerts.slice(0, 3).map((x) => `<div><span>${esc(heFix(x.message))}</span><span class="dim">${time(x.at)}</span></div>`).join("");
  $("#alerts").innerHTML = `<div class="list">${a || '<div><span class="muted">אין התראות</span></div>'}</div>
    <div class="dim">החלטות פתוחות</div><div class="list"><div><span>אין מקור נתוני אתר</span><span class="tag">החלטה 18</span></div><div><span>תקציבים ושעת דוח יומי</span><span class="tag">החלטות 8, 10</span></div><div><span>מודל לכל סוכן</span><span class="tag">החלטה 4</span></div></div>`;
}

function renderAssistants() {
  const list = S.st.assistants || [];
  const url = location.origin + "/mcp";
  const pend = S.st.pendingConnections || [];
  $("#assistants").innerHTML = (pend.length ? `<div class="dim">יש בקשת חיבור ממתינה: ראה את הפס בראש המסך.</div>` : "") +
    `<div class="dim">כתובת לחיבור עוזר חיצוני, למשל מיוז של מטא:</div><div class="url" dir="ltr">${esc(url)}</div>
    <div class="list">${list.map((a) => `<div><span>${esc(a.name)}<span class="dim"> · ${a.lastUsed ? "פעיל לאחרונה " + time(a.lastUsed) : "עוד לא פעל"}</span></span><button class="btn sm" data-act="revoke" data-id="${esc(a.clientId)}">נתק</button></div>`).join("") || '<div><span class="muted">אין עוזרים מחוברים.</span></div>'}</div>
    <div class="dim">העוזר יכול לקרוא מצב, לשלוח מטרה למנהל, להשהות סוכן ולהפעיל עצירת חירום. אישורים נשארים רק אצלך.</div>
    <div class="row"><button class="btn sm" data-act="newkey">צור מפתח אישי לעוזר</button></div>
    ${S.newKey ? `<div class="ap"><b>המפתח מוצג פעם אחת. העתק אותו עכשיו:</b><div class="url" dir="ltr">${esc(S.newKey)}</div><div class="dim">בעוזר: כותרת הרשאה מסוג נושא (Bearer) עם המפתח הזה. תוקף: 90 יום. אפשר לנתק בכל רגע.</div><button class="btn sm" data-act="hidekey">הסתר</button></div>` : ""}
    <div class="dim">ניסיונות חיבור אחרונים</div>
    <div class="list">${(S.st.assistantEvents || []).map((e) => `<div><span>${esc(EVENT[e.kind] || e.kind)}<span class="dim"> · ${time(e.at)}</span>${e.detail ? `<details><summary class="dim">פרטים טכניים</summary><div class="url" dir="ltr">${esc(e.detail)}</div></details>` : ""}</span></div>`).join("") || '<div><span class="muted">עדיין לא היו ניסיונות.</span></div>'}</div>`;
}
const EVENT = { pending: "בקשת חיבור ממתינה לאישורך", register: "עוזר נרשם", authorize: "נפתח דף אישור", token: "העוזר קיבל אישור גישה", unauthorized: "פנייה בלי הרשאה תקפה", error: "שגיאה בתהליך החיבור", call: "קריאה מעוזר מחובר" };

function renderGauge() {
  const st = S.st; const used = st.systemUsage?.spentDay ?? 0; const lim = st.systemLimit?.daily ?? 0;
  const ratio = lim > 0 ? Math.min(1, used / lim) : 0;
  $("#gauge").innerHTML = `<svg aria-hidden="true" width="90" height="90" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="8" stroke-dasharray="188 251" transform="rotate(135 50 50)"/><circle id="garc" cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="8" transform="rotate(135 50 50)"/></svg>
    <div><div class="num kpi-v">${used}</div><div class="dim">מתוך ${lim || "—"} יחידות סימולציה היום. תקציב אמיתי בשקלים טרם נקבע (החלטה 8).</div></div>`;
  $("#gauge svg").style.color = "var(--a)";
  $("#garc").setAttribute("stroke-dasharray", `${Math.max(2, 188 * ratio)} 251`);
}

// ---------- voice (browser speech, free) ----------
// Spoken text -> the manager repeats what it understood -> the owner confirms -> action.
// Read-only questions are answered at once. Approvals are never done by voice.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const VOICE = { listening: false, rec: null, heard: "", pending: null, speak: localStorage.getItem("cc_speak") !== "0", note: "", voiceURI: localStorage.getItem("cc_voice") || "", rate: Number(localStorage.getItem("cc_rate")) || 1, pitch: Number(localStorage.getItem("cc_pitch")) || 1 };
function hebrewVoices() { return (window.speechSynthesis?.getVoices() || []).filter((v) => /^he|^iw/i.test(v.lang)); }
function hebrewVoice() { const all = hebrewVoices(); return all.find((v) => v.voiceURI === VOICE.voiceURI) || all[0]; }
if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => renderVoice();
function speak(text) {
  logLine("המנהל: " + text);
  if (!VOICE.speak || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "he-IL";
  const v = hebrewVoice(); if (v) u.voice = v;
  u.rate = VOICE.rate; u.pitch = VOICE.pitch;
  u.onstart = () => $("#bars")?.classList.add("talk");
  u.onend = () => $("#bars")?.classList.remove("talk");
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
function logLine(text, bad) { S.log.push({ t: time(Date.now()), text, shown: text, bad }); if (S.log.length > 30) S.log.shift(); renderLog(); }
function renderVoice() {
  const box = $("#voice"); if (!box) return;
  if (!SR) { box.innerHTML = '<p class="muted">הדפדפן הזה לא תומך בזיהוי דיבור. אפשר להקליד למנהל בתיבה שמתחת למפה. זיהוי דיבור עובד בכרום ובספארי.</p>'; return; }
  const p = VOICE.pending;
  box.innerHTML = `<div class="row"><button class="btn ${VOICE.listening ? "" : "primary"}" data-act="voice-toggle" aria-pressed="${VOICE.listening}">${VOICE.listening ? "מקשיב… לחץ לעצירה" : "לחץ ודבר"}</button>
    <label class="row dim"><input type="checkbox" data-act="voice-speak" ${VOICE.speak ? "checked" : ""}> הקראת תשובות</label></div>
    <details class="vset"><summary class="dim">הגדרות קול</summary>
      ${hebrewVoices().length ? `<label class="dim" for="voicesel">קול</label><select id="voicesel" data-change="voice">${hebrewVoices().map((v) => `<option value="${esc(v.voiceURI)}" ${hebrewVoice()?.voiceURI === v.voiceURI ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select>` : '<p class="dim">לא נמצא קול עברי במכשיר.</p>'}
      <label class="dim" for="vrate">מהירות</label><input id="vrate" type="range" min="0.7" max="1.4" step="0.05" value="${VOICE.rate}" data-change="rate">
      <label class="dim" for="vpitch">גובה</label><input id="vpitch" type="range" min="0.6" max="1.4" step="0.05" value="${VOICE.pitch}" data-change="pitch">
      <button class="btn sm" data-act="voice-test">השמע דוגמה</button>
      <p class="dim">רוצה עוד קולות? במק: הגדרות מערכת ← נגישות ← תוכן מוקרא ← קול המערכת ← ניהול קולות ← עברית. באייפון: הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית. מומלץ להוריד גרסה "משופרת". אחרי ההורדה מרעננים את הדף.</p>
    </details>
    ${VOICE.heard ? `<div class="dim">שמעתי: ${esc(VOICE.heard)}</div>` : ""}
    ${p ? `<div class="ap"><b>${esc(p.question)}</b><div class="row"><button class="btn primary sm" data-act="voice-confirm">כן, בצע</button><button class="btn sm" data-act="voice-cancel">לא, בטל</button></div></div>` : ""}
    ${VOICE.note ? `<div class="dim">${esc(VOICE.note)}</div>` : ""}
    <div class="dim">הדיבור מעובד בשרתים של יצרן הדפדפן (גוגל בכרום, אפל בספארי). אישורים לא נעשים בקול, רק במסך עם מפתח גישה.</div>`;
}
function voiceToggle() {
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
  rec.onend = () => { VOICE.listening = false; const mb = document.querySelector('#mbar [data-act="voice-toggle"]'); if (mb) mb.textContent = "לחץ ודבר"; $("#bars")?.classList.remove("talk"); renderVoice(); if (final.trim()) interpret(final.trim(), conf); };
  VOICE.rec = rec; VOICE.listening = true; VOICE.heard = ""; VOICE.note = ""; VOICE.pending = null;
  const mb = document.querySelector('#mbar [data-act="voice-toggle"]'); if (mb) mb.textContent = "מקשיב…";
  $("#bars")?.classList.add("talk");
  renderVoice();
  try { rec.start(); } catch { VOICE.listening = false; renderVoice(); }
}
/** Decides what was asked. Anything that acts needs a click to confirm first. */
function interpret(text, confidence) {
  const t = text.replace(/[.,!?״"]/g, " ").replace(/\s+/g, " ").trim();
  logLine("אמרת: " + t);
  if (t.length < 3 || (confidence > 0 && confidence < 0.5)) return speak("לא הבנתי בוודאות. אפשר לחזור על זה?");
  const st = S.st;
  if (/(^|\s)(תאשר|אשר|לאשר|תדחה|דחה)(\s|$)/.test(t)) return speak("אישורים לא נעשים בקול. אפשר לאשר במסך, עם מפתח גישה.");
  if (/מה (ה)?מצב|סטטוס|מה קורה/.test(t)) {
    const pilots = st.agents.filter((a) => a.pilot), on = pilots.filter((a) => a.mode === "simulation" || a.mode === "active").length;
    const pend = st.approvals.filter((a) => a.status === "pending").length;
    return speak(`${st.killSwitch ? "עצירת חירום פעילה." : "המערכת פועלת במצב סימולציה."} ${on} מתוך ${pilots.length} סוכני פיילוט פועלים. ${pend ? pend + " בקשות ממתינות לאישורך." : "אין בקשות שממתינות לאישורך."}`);
  }
  if (/ממתין|מחכה לאישור|מה לאשר/.test(t)) {
    const pend = st.approvals.filter((a) => a.status === "pending");
    return speak(pend.length ? `יש ${pend.length} בקשות שממתינות לאישורך. הראשונה: ${ACTION[pend[0].action] || "פעולה"} של ${agentName(pend[0].agentId)}. אפשר לאשר במסך.` : "אין בקשות שממתינות לאישורך.");
  }
  if (/עצור הכל|עצירת חירום|תעצור את כולם/.test(t)) { VOICE.pending = { kind: "stop", question: "להפעיל עצירת חירום? כל הסוכנים ייחסמו." }; renderVoice(); return speak(VOICE.pending.question); }
  VOICE.pending = { kind: "goal", text: t, question: `הבנתי שהמטרה היא: ${t}. לשלוח למנהל הראשי?` };
  renderVoice();
  speak(VOICE.pending.question);
}
async function voiceConfirm() {
  const p = VOICE.pending; VOICE.pending = null; renderVoice();
  if (!p) return;
  if (p.kind === "stop") { await api("/api/kill", {}); speak("עצירת חירום הופעלה. חידוש רק במסך עם מפתח גישה."); return; }
  const r = await act("/api/manager/goal", { text: p.text });
  const ok = r.results.filter((x) => x.status === "executed").length, blocked = r.results.filter((x) => x.status === "blocked").length, wait = r.results.filter((x) => x.status === "approval_required").length;
  speak(`קיבלתי. ${ok} צעדים בוצעו בסימולציה${blocked ? ", " + blocked + " נחסמו" : ""}${wait ? ", " + wait + " ממתינים לאישורך" : ""}.`);
}

function renderLog() {
  const box = $("#log"); if (!box) return;
  box.innerHTML = S.log.slice(-7).map((l, i, arr) => `<div class="${i === arr.length - 1 ? "now" : ""} ${l.bad ? "bad" : ""}"><span class="t num">${esc(l.t)}</span><span>${esc(l.shown ?? l.text)}${i === arr.length - 1 ? '<span class="cursor">▍</span>' : ""}</span></div>`).join("") || '<div class="muted">אין עדיין פעילות.</div>';
}
function renderTicker() {
  const items = S.st.audit.recent.filter((e) => e.result !== "dispatched").slice(0, 12).map((e) => `<span>◆ ${time(e.ts)} · ${esc(eventText(e))}</span>`).join("");
  $("#ticker").innerHTML = items + items;
}

// ---------- other tabs ----------
function renderApprovalsTab() {
  const rows = S.st.approvals.map((a) => `<tr><td>${esc(agentName(a.agentId))}</td><td>${esc(ACTION[a.action] || a.action)} ← ${esc(targetHe(a.target))}<div class="dim">${esc(a.reason)}</div></td><td>${STATUS[a.status] || a.status}<div class="dim">עד ${new Date(a.expiresAt).toLocaleString("he-IL")}</div></td>
    <td>${a.status === "pending" ? `<div class="row"><button class="btn primary sm" data-act="approve" data-id="${a.id}">אשר</button><button class="btn sm" data-act="reject" data-id="${a.id}">דחה</button></div>` : a.isChange && a.status === "approved" ? `<button class="btn primary sm" data-act="apply" data-id="${a.id}">החל</button>` : ""}</td></tr>`).join("");
  $("#tab-approvals").innerHTML = `<section class="panel"><div class="hd"><h2>מרכז אישורים</h2><span class="tag">${S.st.approvals.length} בקשות</span></div><div class="mapbox"><table class="t"><thead><tr><th>סוכן</th><th>פעולה</th><th>מצב</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="muted">אין בקשות.</td></tr>'}</tbody></table></div></section>`;
}
function renderAgentsTab() {
  const dept = Object.fromEntries(S.st.departments.map((d) => [d.id, d.name]));
  const rows = S.st.agents.map((a) => `<tr><td><b>${esc(a.role)}</b>${a.pilot ? ' <span class="tag">פיילוט</span>' : ""}<div class="dim">${esc(dept[a.departmentId] || "")} · גרסה ${a.version}${a.reportsTo ? " · מדווח ל" + esc(agentName(a.reportsTo)) : ""}</div></td><td>${MODE[a.mode]}</td>
    <td class="dim">${a.rules.length ? a.rules.map((r) => { const [act, dec] = r.split(":"); return esc((ACTION[act] || act) + " (" + (DECISION[dec] || dec) + ")"); }).join(" · ") : "אין הרשאות"}</td>
    <td><div class="row">${["off", "paused", "simulation"].map((m) => `<button class="btn sm" data-act="mode" data-id="${a.id}" data-mode="${m}" aria-pressed="${a.mode === m}">${MODE[m]}</button>`).join("")}</div></td></tr>`).join("");
  $("#tab-agents").innerHTML = `<section class="panel"><div class="hd"><h2>סוכנים</h2><span class="tag">${S.st.agents.length} סוכנים</span></div><div class="mapbox"><table class="t"><thead><tr><th>סוכן</th><th>מצב</th><th>הרשאות</th><th>שינוי מצב</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
function renderAuditTab() {
  const rows = S.st.audit.recent.map((e) => `<tr><td class="num">${e.seq}</td><td>${new Date(e.ts).toLocaleString("he-IL")}</td><td>${esc(actorHe(e.actor))}</td><td>${esc(ACTION[e.action] || e.action)}</td><td>${esc(targetHe(e.target))}</td><td>${esc(resultHe(e.result))}</td></tr>`).join("");
  $("#tab-audit").innerHTML = `<section class="panel"><div class="hd"><h2>יומן ביקורת</h2><span class="tag">${S.st.audit.brokenAt === null ? "השרשרת תקינה" : "השרשרת שבורה ברשומה " + S.st.audit.brokenAt}</span></div><p class="dim">${S.st.audit.count} רשומות. מוצגות 25 האחרונות. היומן שומר טביעת אצבע של כל פעולה ולא את התוכן שלה.</p><div class="mapbox"><table class="t"><thead><tr><th>#</th><th>זמן</th><th>מי</th><th>פעולה</th><th>יעד</th><th>תוצאה</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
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
function visualOf(e) {
  const v = { text: eventText(e), t: time(e.ts), bad: e.result.startsWith("blocked"), from: null, to: null, kind: "ok", core: false };
  if (!e.actor.startsWith("agent:")) return v;
  const aid = e.actor.slice(6); const s = nodeOf(aid);
  if (e.result.startsWith("blocked")) { v.kind = "bad"; v.from = s; v.to = s === "core" ? null : "core"; v.core = s === "core"; return v; }
  if (e.result === "approval_required") { v.kind = "wait"; v.from = s; v.to = s === "core" ? null : "core"; v.core = true; return v; }
  if (e.result === "succeeded" && e.action === "task.assign") { const d = nodeOf(e.target); v.from = s; v.to = d === s ? null : d; v.core = s === "core"; return v; }
  if (e.result === "succeeded") { v.from = s; v.to = s === "core" ? null : "core"; v.core = true; return v; }
  return v;
}
async function runQueue() {
  S.running = true;
  while (S.queue.length) {
    const v = S.queue.shift();
    await show(v);
  }
  S.running = false;
}
async function show(v) {
  const banner = $("#banner"), core = $("#core"), packet = $("#packet"), bars = $("#bars");
  if (!banner) return;
  S.log.push({ t: v.t, text: v.text, shown: RM.matches ? v.text : "", bad: v.bad });
  if (S.log.length > 30) S.log.shift();
  banner.textContent = (v.kind === "bad" ? "נחסם · " : v.kind === "wait" ? "ממתין לאישורך · " : v.from ? "העברה · " : "פעולה · ") + v.text;
  banner.classList.toggle("bad", v.kind === "bad");
  $("#corestate").textContent = v.kind === "bad" && v.core ? "חוסם" : v.from === "core" ? "משדר" : v.to === "core" ? "קולט" : "מנטר";
  if ($("#m-corestate")) $("#m-corestate").textContent = $("#corestate").textContent;
  $("#m-core")?.classList.toggle("hot", v.core && v.kind !== "bad");
  $("#m-core")?.classList.toggle("bad", v.core && v.kind === "bad");
  if (v.from && v.from !== "core") $("#m-node-" + v.from)?.classList.add(v.kind === "bad" ? "bad" : "hot");
  core.classList.toggle("hot", v.core && v.kind !== "bad");
  core.classList.toggle("bad", v.core && v.kind === "bad");
  bars.classList.toggle("talk", v.core);
  let line = null;
  if (v.from && v.to) {
    const a = v.from === "core" ? pt("core", pt(v.to)) : pt(v.from);
    const b = v.to === "core" ? pt("core", pt(v.from)) : pt(v.to);
    line = svgEl("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "currentColor", class: v.kind === "bad" ? "hot-bad" : v.kind === "wait" ? "hot-wait" : "hot" });
    $("#hot").append(line);
    packet.className = "packet";
    packet.style.offsetPath = `path("M ${a.x.toFixed(0)} ${a.y.toFixed(0)} L ${b.x.toFixed(0)} ${b.y.toFixed(0)}")`;
    void packet.offsetWidth;
    packet.classList.add(v.kind === "bad" ? "stop" : v.kind === "wait" ? "wait" : "go");
  } else if (v.from && v.from !== "core") {
    $("#node-" + v.from)?.classList.add(v.kind === "bad" ? "bad" : "hot");
  }
  // typing
  const last = S.log[S.log.length - 1];
  if (!RM.matches) { for (let i = 0; i <= last.text.length; i += 3) { last.shown = last.text.slice(0, i); renderLog(); await sleep(18); } }
  last.shown = last.text; renderLog();
  await sleep(RM.matches ? 250 : 700);
  if (v.to && v.to !== "core" && v.kind !== "bad") { $("#node-" + v.to)?.classList.add("hot"); $("#m-node-" + v.to)?.classList.add("hot"); }
  await sleep(RM.matches ? 150 : 500);
  line?.remove();
  packet.className = "packet";
  SLOTS.forEach((id) => { $("#node-" + id)?.classList.remove("hot", "bad"); $("#m-node-" + id)?.classList.remove("hot", "bad"); });
  $("#m-core")?.classList.remove("hot", "bad"); if ($("#m-corestate")) $("#m-corestate").textContent = "מנטר";
  core.classList.remove("hot", "bad"); bars.classList.remove("talk");
  $("#corestate").textContent = "מנטר";
}

// ---------- actions ----------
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
      case "tab": S.tab = id; return render();
      case "select": S.sel = id; return render();
      case "kill": await api("/api/kill", {}); say("עצירת חירום הופעלה."); break;
      case "resume": await act("/api/resume", {}); say("הפעילות חודשה."); break;
      case "bootstrap": { const r = await act("/api/bootstrap", {}); say(r.created ? `המבנה הוקם. ${r.policyRequests.length} בקשות הרשאה ממתינות לאישורך.` : "המבנה כבר קיים."); break; }
      case "approve": await act(`/api/approvals/${id}/decide`, { decision: "approve" }); say("אושר."); break;
      case "reject": await act(`/api/approvals/${id}/decide`, { decision: "reject" }); say("נדחה."); break;
      case "apply": await act(`/api/approvals/${id}/apply`, {}); say("השינוי הוחל כגרסה חדשה."); break;
      case "mode": await act(`/api/agents/${id}/mode`, { mode: b.dataset.mode }); say("המצב עודכן."); break;
      case "revoke": await api(`/api/assistants/${id}/revoke`, {}); say("העוזר נותק."); break;
      case "pending-approve": await act(`/api/assistants/pending/${id}/approve`, {}); say("החיבור אושר. העוזר ימשיך לבד."); break;
      case "pending-deny": await api(`/api/assistants/pending/${id}/deny`, {}); say("בקשת החיבור נדחתה."); break;
      case "newkey": { const k = await act("/api/assistants/key", { name: "מפתח אישי" }); S.newKey = k.key; say("נוצר מפתח אישי."); break; }
      case "hidekey": S.newKey = null; return render();
      default: return;
    }
    await refresh(); render(); poll();
  } catch (e) { say(e.message, true); }
}
async function onSubmit(ev) {
  ev.preventDefault();
  const f = ev.target;
  try {
    if (f.id === "setup") {
      const setupToken = $("#tok").value.trim();
      const o = await api("/auth/register/options", { setupToken });
      const r = await api("/auth/register/verify", { setupToken, response: await createPasskey(o) });
      say("מפתח הגישה נרשם.");
      return r.recoveryCodes ? codesScreen(r.recoveryCodes) : route();
    }
    if (f.id === "recover") { const r = await api("/auth/recover", { code: $("#rc").value }); say(`נכנסת עם קוד שחזור. נותרו ${r.left} קודים.`); return route(); }
    if (f.id === "goal") {
      const text = $("#goaltext").value.trim(); if (!text) return;
      S.log.push({ t: time(Date.now()), text: "מטרה חדשה ממך: " + text, shown: "מטרה חדשה ממך: " + text });
      renderLog();
      $("#goaltext").value = "";
      await act("/api/manager/goal", { text });
      await poll();
    }
  } catch (e) { say(e.message, true); }
}

window.__hudIdle = () => !S.running && S.queue.length === 0;
boot().catch((e) => say(e.message, true));
