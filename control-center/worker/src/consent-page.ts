// Consent page for connecting an external assistant. Shown at /oauth/authorize.
// The owner signs in (if needed) and approves with a fresh passkey.

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function consentPage(nonce: string, clientName: string, params: Record<string, string>): string {
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>חיבור עוזר חיצוני · חדר הבקרה</title>
<style nonce="${nonce}">
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;background:#02060c;color:#e6f6fb;font:16px/1.6 system-ui,"Segoe UI",Arial,sans-serif}
[hidden]{display:none!important}main{max-width:560px;margin:40px auto;padding:24px;border:1px solid rgba(63,224,255,.4);background:#050d16}
h1{font-size:21px;margin:0 0 8px}.muted{color:#9dbbc7;font-size:14px}
ul{padding-inline-start:20px}li{margin:4px 0}.no li{color:#ffb4b4}
.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}
button{font:inherit;min-height:48px;padding:0 20px;border:1px solid rgba(63,224,255,.5);background:transparent;color:#e6f6fb;cursor:pointer}
button.primary{background:#3fe0ff;color:#02060c;border:0;font-weight:800}
button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#msg{min-height:24px;margin-top:12px}#msg.bad{color:#ff8b8b}
.code{font-size:34px;font-weight:800;letter-spacing:.15em;direction:ltr;text-align:center;color:#3fe0ff;margin:10px 0}
#remote{margin-top:16px;padding:14px;border:1px dashed rgba(63,224,255,.5)}
</style>
</head>
<body>
<main>
<h1>חיבור עוזר חיצוני</h1>
<p><b>${esc(clientName)}</b> מבקש להתחבר לחדר הבקרה של פרוטרק.</p>
<p class="muted">אם לא ביקשת עכשיו לחבר עוזר, לחץ "דחה".</p>
<p>העוזר יוכל:</p>
<ul><li>לקרוא מצב, סוכנים, בקשות ממתינות ויומן פעילות</li><li>לשלוח מטרה למנהל הראשי</li><li>להשהות או לכבות סוכן</li><li>להפעיל עצירת חירום</li></ul>
<p>העוזר לא יוכל:</p>
<ul class="no"><li>לאשר או לדחות בקשות</li><li>לשנות הרשאות, להפעיל סוכן או לחדש אחרי עצירה</li><li>לראות סודות או מידע אישי</li></ul>
<p class="muted">אפשר לנתק אותו בכל רגע מחדר הבקרה. כל מה שהוא עושה נרשם ביומן הביקורת.</p>
<div class="row"><button class="primary" id="ok">אשר עם מפתח גישה</button><button id="remote-btn">אשר מחדר הבקרה</button><button id="no">דחה</button></div>
<p class="muted">אם מפתח הגישה לא עובד כאן (למשל בתוך אפליקציה), לחץ "אשר מחדר הבקרה" ואשר מהדפדפן הרגיל.</p>
<div id="remote" hidden><p>פתח את חדר הבקרה בדפדפן הרגיל ואשר את הבקשה. ודא שהקוד שם זהה לקוד הזה:</p><div class="code" id="code"></div><p class="muted" id="wait">ממתין לאישור שלך…</p></div>
<div id="msg" role="status" aria-live="polite"></div>
</main>
<script nonce="${nonce}">
const P = ${JSON.stringify(params).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")};
const $ = (s) => document.querySelector(s);
const say = (t, bad) => { $("#msg").textContent = t; $("#msg").className = bad ? "bad" : ""; };
const b64u = { enc(buf) { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, ""); },
  dec(str) { const p = str.replace(/-/g, "+").replace(/_/g, "/"); const b = atob(p + "===".slice((p.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)).buffer; } };
async function api(path, data) {
  const r = await fetch(path, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.message || j.error_description || j.error || "HTTP " + r.status); e.code = j.error; throw e; }
  return j;
}
async function assertion(kind) {
  const o = await api("/auth/" + kind + "/options", {});
  const c = await navigator.credentials.get({ publicKey: { ...o, challenge: b64u.dec(o.challenge), allowCredentials: (o.allowCredentials || []).map((x) => ({ ...x, id: b64u.dec(x.id) })) } });
  await api("/auth/" + kind + "/verify", { response: { id: c.id, rawId: b64u.enc(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults(), authenticatorAttachment: c.authenticatorAttachment || undefined,
    response: { clientDataJSON: b64u.enc(c.response.clientDataJSON), authenticatorData: b64u.enc(c.response.authenticatorData), signature: b64u.enc(c.response.signature), userHandle: c.response.userHandle ? b64u.enc(c.response.userHandle) : undefined } } });
}
$("#ok").onclick = async () => {
  try {
    const s = await (await fetch("/api/session", { credentials: "same-origin" })).json();
    if (!s.registered) throw new Error("עדיין לא נרשם בעלים לחדר הבקרה.");
    if (!s.loggedIn) await assertion("login"); else if (!s.stepUpFresh) await assertion("stepup");
    const r = await api("/oauth/approve", P);
    say("החיבור אושר. חוזרים לעוזר…");
    location.href = r.redirect;
  } catch (e) { say(e.message + " · אפשר לאשר מחדר הבקרה במקום.", true); }
};
$("#remote-btn").onclick = async () => {
  try {
    const r = await api("/oauth/pending", P);
    $("#code").textContent = r.code.slice(0, 3) + " " + r.code.slice(3);
    $("#remote").hidden = false;
    $("#remote-btn").disabled = true;
    say("");
    const until = r.expiresAt;
    const tick = async () => {
      if (Date.now() > until) { $("#wait").textContent = "פג תוקף הבקשה. אפשר לנסות שוב."; $("#remote-btn").disabled = false; return; }
      try {
        const st = await api("/oauth/pending/status", { id: r.id, secret: r.secret });
        if (st.redirect) { $("#wait").textContent = st.status === "approved" ? "אושר. חוזרים לעוזר…" : "נדחה."; location.href = st.redirect; return; }
        if (st.status === "expired") { $("#wait").textContent = "פג תוקף הבקשה. אפשר לנסות שוב."; $("#remote-btn").disabled = false; return; }
      } catch (e) { say(e.message, true); }
      setTimeout(tick, 2000);
    };
    setTimeout(tick, 2000);
  } catch (e) { say(e.message, true); }
};
$("#no").onclick = async () => {
  try { const r = await api("/oauth/deny", P); location.href = r.redirect; } catch (e) { say(e.message, true); }
};
</script>
</body>
</html>`;
}
