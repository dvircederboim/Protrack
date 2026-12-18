// Minimal management page for stage B (no visual design yet: that is stage C).
// Plain HTML + JS, Hebrew RTL. Script and style carry a per-response CSP nonce.

export function page(nonce: string): string {
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>חדר הבקרה · פרוטרק</title>
<style nonce="${nonce}">
:root{color-scheme:dark;--bg:#0b0d10;--card:#14181d;--line:#2a3038;--ink:#eef2f5;--t2:#a9b4bf;--acc:#3fe0ff;--bad:#ff5c5c;--ok:#5ce08a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,"Segoe UI",Arial,sans-serif}
main{max-width:1100px;margin:0 auto;padding:20px;display:grid;gap:16px}
h1{font-size:22px;margin:0}h2{font-size:17px;margin:0 0 10px}
section{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px}
button{font:inherit;min-height:44px;padding:0 16px;border-radius:10px;border:1px solid var(--line);background:#1d232a;color:var(--ink);cursor:pointer}
button.primary{background:var(--acc);color:#04121a;border:0;font-weight:700}button.danger{background:var(--bad);color:#fff;border:0;font-weight:700}
button:focus-visible,input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
input{font:inherit;min-height:44px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:#0f1317;color:var(--ink)}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{border-top:1px solid var(--line);padding:8px 6px;text-align:right;vertical-align:top}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.muted{color:var(--t2);font-size:14px}
.tag{display:inline-block;padding:2px 8px;border-radius:999px;border:1px solid var(--line);font-size:12px}
.kill{border-color:var(--bad)}#msg{min-height:24px}#msg.err{color:var(--bad)}#msg.ok{color:var(--ok)}
pre{direction:ltr;text-align:left;white-space:pre-wrap;background:#0f1317;padding:10px;border-radius:10px;font-size:13px;margin:8px 0 0}
.between{justify-content:space-between}.m0{margin:0}.mt{margin-top:12px}.scroll{overflow-x:auto}
.codes{font-family:ui-monospace,monospace;font-size:18px;letter-spacing:.05em;direction:ltr;text-align:left}
</style>
</head>
<body>
<main>
<header class="row between"><h1>חדר הבקרה · פרוטרק</h1><span id="envtag" class="tag"></span></header>
<div id="msg" role="status" aria-live="polite"></div>
<div id="app"><p class="muted">טוען…</p></div>
</main>
<script nonce="${nonce}">
const $ = (s) => document.querySelector(s);
const app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function say(t, kind) { const m = $("#msg"); m.textContent = t || ""; m.className = kind || ""; }

// ---- base64url helpers for WebAuthn ----
const b64u = { enc(buf) { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, ""); },
  dec(str) { const p = str.replace(/-/g, "+").replace(/_/g, "/"); const b = atob(p + "===".slice((p.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)).buffer; } };

async function api(path, data) {
  const r = await fetch(path, data === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.message || j.error || ("HTTP " + r.status)); e.code = j.error; throw e; }
  return j;
}

async function createPasskey(opts) {
  const pk = { ...opts, challenge: b64u.dec(opts.challenge), user: { ...opts.user, id: b64u.dec(opts.user.id) }, excludeCredentials: (opts.excludeCredentials || []).map((c) => ({ ...c, id: b64u.dec(c.id) })) };
  const c = await navigator.credentials.create({ publicKey: pk });
  return { id: c.id, rawId: b64u.enc(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults(), authenticatorAttachment: c.authenticatorAttachment || undefined,
    response: { clientDataJSON: b64u.enc(c.response.clientDataJSON), attestationObject: b64u.enc(c.response.attestationObject), transports: c.response.getTransports ? c.response.getTransports() : [] } };
}
async function getPasskey(opts) {
  const pk = { ...opts, challenge: b64u.dec(opts.challenge), allowCredentials: (opts.allowCredentials || []).map((c) => ({ ...c, id: b64u.dec(c.id) })) };
  const c = await navigator.credentials.get({ publicKey: pk });
  return { id: c.id, rawId: b64u.enc(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults(), authenticatorAttachment: c.authenticatorAttachment || undefined,
    response: { clientDataJSON: b64u.enc(c.response.clientDataJSON), authenticatorData: b64u.enc(c.response.authenticatorData), signature: b64u.enc(c.response.signature), userHandle: c.response.userHandle ? b64u.enc(c.response.userHandle) : undefined } };
}

async function stepUp() {
  say("נדרש אימות מפתח גישה…");
  const o = await api("/auth/stepup/options", {});
  await api("/auth/stepup/verify", { response: await getPasskey(o) });
  say("אומת.", "ok");
}
/** Runs an action; if the server asks for a fresh passkey, asks once and retries. */
async function act(path, data) {
  try { return await api(path, data); }
  catch (e) { if (e.code !== "step_up_required") throw e; await stepUp(); return await api(path, data); }
}
async function run(fn) { try { await fn(); } catch (e) { say(e.message, "err"); } await render(); }

async function render() {
  try { await renderInner(); } finally { window.__renders = (window.__renders || 0) + 1; }
}
async function renderInner() {
  const s = await api("/api/session");
  $("#envtag").textContent = "סביבה: " + ({ dev: "פיתוח", test: "בדיקות", staging: "טרום-ייצור", prod: "ייצור" }[s.env] || s.env);
  if (!s.registered) return renderSetup();
  if (!s.loggedIn) return renderLogin();
  const st = await api("/api/state");
  app.innerHTML = view(st);
  bind(st);
}

function renderSetup() {
  app.innerHTML = '<section><h2>הקמה: רישום מפתח הגישה של הבעלים</h2><p class="muted">רק פעם אחת. צריך את קוד ההקמה מהשרת.</p><div class="row"><label for="tok">קוד הקמה</label><input id="tok" autocomplete="off" dir="ltr"><button class="primary" id="reg">רישום מפתח גישה</button></div><div id="codes"></div></section>';
  $("#reg").onclick = async () => {
    try {
      const setupToken = $("#tok").value.trim();
      const o = await api("/auth/register/options", { setupToken });
      const r = await api("/auth/register/verify", { setupToken, response: await createPasskey(o) });
      say("מפתח הגישה נרשם.", "ok");
      if (r.recoveryCodes) return alertCodes(r.recoveryCodes);
      await render();
    } catch (e) { say(e.message, "err"); }
  };
}
function alertCodes(codes) {
  app.innerHTML = '<section><h2>קודי שחזור — שמור אותם עכשיו</h2><p class="muted">כל קוד עובד פעם אחת, אם מפתח הגישה יאבד. הם לא יוצגו שוב.</p><div class="codes" id="codelist">' + codes.map(esc).join("<br>") + '</div><p><button class="primary" id="done">שמרתי, המשך</button></p></section>';
  $("#done").onclick = () => render();
}
function renderLogin() {
  app.innerHTML = '<section><h2>כניסה</h2><div class="row"><button class="primary" id="login">כניסה עם מפתח גישה</button></div><details class="mt"><summary>כניסה עם קוד שחזור</summary><div class="row mt"><label for="rc">קוד</label><input id="rc" dir="ltr" autocomplete="off"><button id="rcgo">כניסה</button></div></details></section>';
  $("#login").onclick = () => run(async () => { const o = await api("/auth/login/options", {}); await api("/auth/login/verify", { response: await getPasskey(o) }); say("מחובר.", "ok"); });
  $("#rcgo").onclick = () => run(async () => { const r = await api("/auth/recover", { code: $("#rc").value }); say("נכנסת עם קוד שחזור. נותרו " + r.left + " קודים. מומלץ לרשום מפתח גישה חדש.", "ok"); });
}

const MODE = { off: "כבוי", paused: "מושהה", simulation: "סימולציה", active: "פעיל" };
const STATUS = { pending: "ממתין", approved: "אושר", rejected: "נדחה", expired: "פג תוקף", consumed: "נוצל", revoked: "בוטל" };
function view(st) {
  const dept = Object.fromEntries(st.departments.map((d) => [d.id, d.name]));
  const kill = st.killSwitch
    ? '<section class="kill"><h2>עצירת חירום פעילה</h2><p class="muted">כל הסוכנים חסומים בשרת.</p><button class="primary" id="resume">חידוש פעילות (מפתח גישה)</button></section>'
    : '<section class="kill"><div class="row between"><h2 class="m0">מצב: פועל</h2><button class="danger" id="kill">עצירת חירום</button></div></section>';
  const boot = st.agents.length ? "" : '<section><h2>אין עדיין מבנה ארגוני</h2><p class="muted">יוצר 6 מחלקות ו-19 סוכנים, כולם כבויים ובלי הרשאות. הרשאות הפיילוט נוצרות כבקשות אישור.</p><button class="primary" id="boot">הקמת מבנה ארגוני</button></section>';
  const pend = st.approvals.filter((a) => a.status === "pending" || (a.isChange && a.status === "approved"));
  const apRows = pend.map((a) => '<tr><td>' + esc(a.agentId) + '</td><td>' + esc(a.action) + ' → ' + esc(a.target) + '<div class="muted">' + esc(a.reason) + (a.risk ? " · סיכון: " + esc(a.risk) : "") + '</div></td><td>' + STATUS[a.status] + '<div class="muted">עד ' + new Date(a.expiresAt).toLocaleString("he-IL") + '</div></td><td class="row">' +
    (a.status === "pending" ? '<button class="primary" data-approve="' + a.id + '">אשר</button><button data-reject="' + a.id + '">דחה</button>' : '<button class="primary" data-apply="' + a.id + '">החל את השינוי</button>') + '</td></tr>').join("");
  const agRows = st.agents.map((a) => '<tr><td><b>' + esc(a.role) + '</b>' + (a.pilot ? ' <span class="tag">פיילוט</span>' : '') + '<div class="muted">' + esc(dept[a.departmentId] || a.departmentId) + ' · v' + a.version + '</div></td><td>' + MODE[a.mode] + '</td><td class="muted">' + (a.rules.length ? esc(a.rules.join(", ")) : "אין הרשאות") + '</td><td class="row">' +
    ["off", "paused", "simulation"].map((m) => '<button ' + (a.mode === m ? 'aria-pressed="true" disabled' : '') + ' data-mode="' + m + '" data-agent="' + a.id + '">' + MODE[m] + '</button>').join("") + '</td></tr>').join("");
  const sims = st.presets.map((p) => '<button data-sim="' + p.id + '">' + esc(p.label) + '</button>').join("");
  const alerts = st.alerts.map((a) => '<li>' + esc(new Date(a.at).toLocaleTimeString("he-IL")) + ' · ' + esc(a.message) + '</li>').join("") || '<li class="muted">אין התראות</li>';
  const audit = st.audit.recent.map((e) => '<tr><td class="muted">' + e.seq + '</td><td>' + esc(e.actor) + '</td><td>' + esc(e.action) + '</td><td>' + esc(e.target) + '</td><td>' + esc(e.result) + '</td></tr>').join("");
  return kill + boot +
    '<section><h2>ממתין לאישורך (' + pend.length + ')</h2>' + (pend.length ? '<table><thead><tr><th>סוכן</th><th>פעולה</th><th>מצב</th><th></th></tr></thead><tbody>' + apRows + '</tbody></table>' : '<p class="muted">אין בקשות פתוחות.</p>') + '</section>' +
    (st.agents.length ? '<section><h2>הדגמות בסימולציה</h2><p class="muted">כל פעולה עוברת בשכבת ההרשאות האמיתית ומבוצעת רק במתאם דמה.</p><div class="row">' + sims + '</div><pre id="simout" aria-live="polite"></pre></section>' : "") +
    (st.agents.length ? '<section><h2>סוכנים</h2><div class="scroll"><table><thead><tr><th>סוכן</th><th>מצב</th><th>הרשאות</th><th>שינוי מצב</th></tr></thead><tbody>' + agRows + '</tbody></table></div></section>' : "") +
    '<section><h2>התראות</h2><ul>' + alerts + '</ul></section>' +
    '<section><h2>יומן ביקורת</h2><p class="muted">' + st.audit.count + ' רשומות · ' + (st.audit.brokenAt === null ? "השרשרת תקינה" : "השרשרת שבורה ברשומה " + st.audit.brokenAt) + '</p><div class="scroll"><table><tbody>' + audit + '</tbody></table></div></section>' +
    '<section class="row between"><span class="muted">קודי שחזור שנותרו: ' + st.recoveryCodesLeft + '</span><button id="logout">יציאה</button></section>';
}

function bind(st) {
  const on = (sel, fn) => document.querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
  on("#kill", () => run(async () => { await api("/api/kill", {}); say("עצירת חירום הופעלה.", "ok"); }));
  on("#resume", () => run(async () => { await act("/api/resume", {}); say("הפעילות חודשה.", "ok"); }));
  on("#boot", () => run(async () => { const r = await act("/api/bootstrap", {}); say(r.created ? "המבנה הוקם. " + r.policyRequests.length + " בקשות הרשאה ממתינות לאישורך." : "המבנה כבר קיים.", "ok"); }));
  on("[data-approve]", (b) => run(async () => { await act("/api/approvals/" + b.dataset.approve + "/decide", { decision: "approve" }); say("אושר.", "ok"); }));
  on("[data-reject]", (b) => run(async () => { await act("/api/approvals/" + b.dataset.reject + "/decide", { decision: "reject" }); say("נדחה.", "ok"); }));
  on("[data-apply]", (b) => run(async () => { await act("/api/approvals/" + b.dataset.apply + "/apply", {}); say("השינוי הוחל כגרסה חדשה.", "ok"); }));
  on("[data-mode]", (b) => run(async () => { await act("/api/agents/" + b.dataset.agent + "/mode", { mode: b.dataset.mode }); say("המצב עודכן.", "ok"); }));
  on("[data-sim]", (b) => run(async () => { const r = await act("/api/simulate/" + b.dataset.sim, {}); window.__lastSim = r; sessionStorage.setItem("lastSim", JSON.stringify(r, null, 2)); say(simText(r), r.status === "executed" || r.status === "duplicate" || r.status === "approval_required" ? "ok" : "err"); }));
  on("#logout", () => run(async () => { await api("/auth/logout", {}); say("יצאת.", "ok"); }));
  const last = sessionStorage.getItem("lastSim"); if (last && $("#simout")) $("#simout").textContent = last;
}
function simText(r) {
  return ({ executed: "בוצע בסימולציה", blocked: "נחסם: " + r.reason, approval_required: "נדרש אישור: נוצרה בקשה", duplicate: "כבר בוצע בעבר (לא בוצע שוב)", failed: "נכשל: " + r.error, unknown_outcome: "תוצאה לא ידועה" })[r.status] || r.status;
}
render().catch((e) => say(e.message, "err"));
</script>
</body>
</html>`;
}
