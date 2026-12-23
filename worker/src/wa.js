// WhatsApp Business for coaches. A coach connects their own WhatsApp Business number (Meta Embedded Signup) and talks to
// trainees who agreed, from inside ProTrack.
// Secrets (Cloudflare > protrack-push > Variables and Secrets): META_APP_ID, META_CONFIG_ID, META_APP_SECRET, META_VERIFY_TOKEN.
// Without them every route answers "not ready" and the app hides the feature.
// Storage: one Durable Object per coach ("c:<uid>": the connection, the consents, the messages with trainees who agreed)
// and one directory ("dir": phone number and account ids -> coach, one-time connect tickets).
// Meta's script runs only on /wa/connect, on this worker's own origin, never inside the app.
import { verifyUser, allow } from "./guard.js";

const PROJECT = "workout-b5dfd", V = "v27.0", G = "https://graph.facebook.com/" + V, DAY = 86400_000, KEEP = 400;
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const te = new TextEncoder(), td = new TextDecoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const isId = (s) => /^\d{5,25}$/.test(String(s || ""));
export const waReady = (env) => !!(env.META_APP_ID && env.META_CONFIG_ID && env.META_APP_SECRET && env.META_VERIFY_TOKEN && env.WA);

// 050-1234567 / +972 50... -> 972501234567. Returns "" when it is not a phone number.
export function phoneOf(v) {
  let d = String(v || "").replace(/\D/g, "").replace(/^00/, "");
  if (d.startsWith("0")) d = "972" + d.slice(1);
  if (d.startsWith("9720")) d = "972" + d.slice(4);
  return /^[1-9]\d{8,14}$/.test(d) ? d : "";
}
async function hmac(secret, data) {
  const k = await crypto.subtle.importKey("raw", te.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, data));
}
function same(a, b) { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }
async function boxKey(env) { return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode("protrack-wa:" + env.META_APP_SECRET)), "AES-GCM", false, ["encrypt", "decrypt"]); }
async function seal(env, t) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + "." + b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await boxKey(env), te.encode(t))); }
async function open(env, s) { const [iv, d] = s.split("."); return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(iv) }, await boxKey(env), un64(d))); }

async function graph(path, token, init = {}) {
  const r = await fetch(path.startsWith("http") ? path : G + path, { method: init.method || "GET", signal: AbortSignal.timeout(20000), headers: { ...(token ? { Authorization: "Bearer " + token } : {}), ...(init.body ? { "Content-Type": "application/json" } : {}) }, body: init.body ? JSON.stringify(init.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const e = new Error("graph"); e.code = j.error?.code || r.status; e.sub = j.error?.error_subcode || 0; throw e; }
  return j;
}
// Error codes that mean "the permission is gone, the coach has to connect again". Everything else is temporary.
const isGone = (e) => e?.code === 190 || e?.code === 10 || e?.code === 200;

// The trainee's own sign-in token reads links/{trainee}, so Firestore's rules decide who their coach is.
async function linkOf(trainee, auth) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/links/${encodeURIComponent(trainee)}`, { headers: { Authorization: auth } });
  if (!r.ok) return null;
  const d = await r.json();
  return { coach: d.fields?.coachUid?.stringValue || "", trainee: d.fields?.traineeUid?.stringValue || "" };
}
const stub = (env, name) => env.WA.get(env.WA.idFromName(name));
const call = async (env, name, path, body = {}) => (await stub(env, name).fetch("https://do" + path, { method: "POST", body: JSON.stringify(body) })).json();

export async function waRoute(req, env, ctx, url) {
  const p = url.pathname;
  if (!waReady(env)) return json({ ready: false, error: "not ready" }, p === "/wa/status" || p === "/wa/mine" ? 200 : 503);
  if (p === "/wa/hook") return hook(req, env, ctx, url);
  if (p === "/wa/connect" && req.method === "GET") return connectPage(env, url);
  if (p === "/wa/finish" && req.method === "POST") return finish(req, env, url);
  if (req.method !== "POST") return json({ error: "not found" }, 404);
  const uid = await verifyUser(req);
  if (!uid) return json({ error: "sign in required" }, 401);
  if (!(await allow(env, "wa:" + uid, 6000, 86400))) return json({ error: "too many requests" }, 429);
  const b = await req.json().catch(() => ({})), me = "c:" + uid;
  // ---- trainee: agree or stop ----
  if (p === "/wa/mine" || p === "/wa/consent") {
    const l = await linkOf(uid, req.headers.get("Authorization"));
    if (!l || l.trainee !== uid || !l.coach) return json({ ready: true, connected: false });
    if (p === "/wa/mine") return json({ ready: true, ...(await call(env, "c:" + l.coach, "/mine", { trainee: uid })) });
    const phone = b.on ? phoneOf(b.phone) : "";
    if (b.on && !phone) return json({ error: "bad phone" }, 400);
    return json(await call(env, "c:" + l.coach, "/consent", { trainee: uid, phone, on: !!b.on }));
  }
  // ---- coach ----
  if (p === "/wa/status") return json({ ready: true, ...(await call(env, me, "/status")) });
  if (p === "/wa/start") {
    const t = hex(crypto.getRandomValues(new Uint8Array(24)));
    await call(env, "dir", "/ticket", { t, uid });
    return json({ url: url.origin + "/wa/connect#" + t });
  }
  if (p === "/wa/off") return json(await call(env, me, "/off", { uid }));
  if (p === "/wa/thread") return json(await call(env, me, "/thread", { trainee: String(b.trainee || ""), after: +b.after || 0 }));
  if (p === "/wa/send") {
    if (!(await allow(env, "was:" + uid, 1000, 86400))) return json({ error: "too many requests" }, 429);
    const r = await call(env, me, "/send", { trainee: String(b.trainee || ""), text: String(b.text || "").trim().slice(0, 4000), tpl: String(b.tpl || ""), name: String(b.name || "").trim().slice(0, 40), id: String(b.id || "").slice(0, 40) });
    return json(r, r.error ? 409 : 200);
  }
  return json({ error: "not found" }, 404);
}

// Meta calls this for every message and account change. The signature proves it is Meta.
async function hook(req, env, ctx, url) {
  if (req.method === "GET") {
    const q = url.searchParams;
    if (q.get("hub.mode") === "subscribe" && same(q.get("hub.verify_token") || "", env.META_VERIFY_TOKEN)) return new Response((q.get("hub.challenge") || "").replace(/[^\w-]/g, ""), { headers: { "Content-Type": "text/plain" } });
    return new Response("no", { status: 403 });
  }
  if (req.method !== "POST") return new Response("no", { status: 405 });
  const raw = await req.arrayBuffer(), sig = (req.headers.get("X-Hub-Signature-256") || "").replace(/^sha256=/, "");
  if (raw.byteLength > 4_000_000 || !same(sig, await hmac(env.META_APP_SECRET, raw))) return new Response("no", { status: 401 });
  let d; try { d = JSON.parse(td.decode(raw)); } catch (e) { return new Response("no", { status: 400 }); }
  for (const en of d.entry || []) for (const c of en.changes || []) {
    const v = c.value || {}, pid = v.metadata?.phone_number_id || "", waba = v.waba_info?.waba_id || en.id || "";
    const { uid } = await call(env, "dir", "/find", { pid: String(pid), waba: String(waba) });
    if (!uid) continue;
    const r = await call(env, "c:" + uid, "/event", { field: c.field, value: v });
    if (r.push && env.NOTIF) ctx.waitUntil(env.NOTIF.get(env.NOTIF.idFromName("all")).fetch("https://do/event", { method: "POST", body: JSON.stringify({ to: uid, text: r.push, tag: r.push }) }).catch(() => {}));
  }
  return new Response("ok"); // Meta retries anything that is not 200
}

async function finish(req, env, url) {
  if (req.headers.get("Origin") !== url.origin) return json({ error: "bad origin" }, 403);
  const b = await req.json().catch(() => ({}));
  if (!/^[0-9a-f]{48}$/.test(b.t || "")) return json({ error: "bad ticket" }, 400);
  const { uid } = await call(env, "dir", "/use", { t: b.t });
  if (!uid) return json({ error: "expired" }, 410);
  if (!b.code || !isId(b.waba)) return json({ error: "incomplete" }, 400);
  try {
    const q = new URLSearchParams({ client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET, code: String(b.code) });
    const token = (await graph(G + "/oauth/access_token?" + q)).access_token;
    // The ids come from the browser, so they are checked against what this token can really see.
    const nums = (await graph(`/${b.waba}/phone_numbers?fields=id,display_phone_number,verified_name,is_on_biz_app,platform_type`, token)).data || [];
    const num = nums.find((n) => n.id === String(b.pid || "")) || (nums.length === 1 ? nums[0] : nums.find((n) => n.is_on_biz_app));
    if (!num || !isId(num.id)) return json({ error: "no number" }, 409);
    // When the permission ends (0 = never). The Meta configuration must be set to "never".
    const info = await graph("/debug_token?" + new URLSearchParams({ input_token: token, access_token: env.META_APP_ID + "|" + env.META_APP_SECRET })).catch(() => null);
    const exp = Number(info?.data?.expires_at || 0) * 1000;
    const taken = await call(env, "dir", "/find", { pid: num.id, waba: "" });
    if (taken.uid && taken.uid !== uid) await call(env, "c:" + taken.uid, "/drop");
    await graph(`/${b.waba}/subscribed_apps`, token, { method: "POST" });
    let pin = "";
    if (!num.is_on_biz_app) { pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0"); await graph(`/${num.id}/register`, token, { method: "POST", body: { messaging_product: "whatsapp", pin } }); }
    await call(env, "c:" + uid, "/connect", { uid, waba: String(b.waba), pid: num.id, phone: num.display_phone_number || "", name: num.verified_name || "", biz: !!num.is_on_biz_app, token: await seal(env, token), pin: pin ? await seal(env, pin) : "", exp });
    await call(env, "dir", "/map", { uid, pid: num.id, waba: String(b.waba) });
    // Meta requires starting this sync within 24 hours for numbers that also use the WhatsApp Business app.
    if (num.is_on_biz_app) for (const t of ["smb_app_state_sync", "history"]) await graph(`/${num.id}/smb_app_data`, token, { method: "POST", body: { messaging_product: "whatsapp", sync_type: t } }).catch((e) => console.log("wa sync", t, e.code));
    for (const t of Object.values(TPL)) await graph(`/${b.waba}/message_templates`, token, { method: "POST", body: { name: t.name, language: "he", category: "UTILITY", components: [{ type: "BODY", text: t.text, example: { body_text: [["דנה"]] } }] } }).catch((e) => console.log("wa template", t.name, e.code));
    return json({ ok: true });
  } catch (e) { console.log("wa finish", e.code || e.name); return json({ error: "meta" }, 502); }
}

export const TPL = {
  week: { name: "protrack_week", text: "היי {{1}}, איך עבר השבוע? אשמח לעדכון קצר." },
  plan: { name: "protrack_plan", text: "היי {{1}}, התוכנית שלך ב-ProTrack עודכנה." },
  weigh: { name: "protrack_weigh", text: "היי {{1}}, תזכורת לשקילה השבועית שלך." },
};

function connectPage(env, url) {
  const n = b64(crypto.getRandomValues(new Uint8Array(16)));
  const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>חיבור וואטסאפ עסקי</title><style nonce="${n}">body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0304;color:#f7f2f3;font:17px/1.6 system-ui,Arial,sans-serif;padding:20px;box-sizing:border-box}main{width:min(100%,380px);text-align:center}h1{font-size:24px;font-weight:500;margin:0 0 20px}button{width:100%;height:54px;border:0;border-radius:99px;background:#25d366;color:#04230f;font:700 17px inherit;font-family:inherit;cursor:pointer}button[disabled]{opacity:.5}p{color:#cbbbbe;min-height:27px}</style></head><body><main><h1>חיבור וואטסאפ עסקי</h1><button id="go" disabled>התחברות עם Meta</button><p id="s" role="status">טוען…</p></main>
<script nonce="${n}">(()=>{const T=location.hash.slice(1),go=document.getElementById("go"),s=document.getElementById("s");history.replaceState(null,"",location.pathname);let code="",ids=null,sent=false;
if(!/^[0-9a-f]{48}$/.test(T)){s.textContent="הקישור לא תקין. חזרו לאפליקציה והתחילו שוב.";return}
const done=async()=>{if(sent||!code||!ids)return;sent=true;s.textContent="מחבר…";try{const r=await fetch("/wa/finish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({t:T,code,waba:ids.waba_id,pid:ids.phone_number_id||""})});if(r.ok){go.hidden=true;s.textContent="מחובר. אפשר לסגור את החלון ולחזור לאפליקציה."}else s.textContent="החיבור לא הושלם. חזרו לאפליקציה והתחילו שוב."}catch(e){s.textContent="אין חיבור לאינטרנט. חזרו לאפליקציה והתחילו שוב."}};
addEventListener("message",e=>{let h="";try{h=new URL(e.origin).hostname}catch(x){return}if(h!=="facebook.com"&&!h.endsWith(".facebook.com"))return;let d;try{d=JSON.parse(e.data)}catch(x){return}if(d.type!=="WA_EMBEDDED_SIGNUP")return;if(String(d.event).startsWith("FINISH")){ids=d.data||{};done()}else if(d.event==="CANCEL")s.textContent="החיבור בוטל."});
window.fbAsyncInit=()=>{FB.init({appId:"${String(env.META_APP_ID).replace(/\D/g, "")}",autoLogAppEvents:false,xfbml:false,version:"${V}"});go.disabled=false;s.textContent=""};
go.onclick=()=>FB.login(r=>{if(r.authResponse&&r.authResponse.code){code=r.authResponse.code;done()}else if(!sent)s.textContent="החיבור בוטל."},{config_id:"${String(env.META_CONFIG_ID).replace(/\D/g, "")}",response_type:"code",override_default_response_type:true,extras:{setup:{},featureType:"whatsapp_business_app_onboarding",sessionInfoVersion:"3"}});
})()</script><script nonce="${n}" async defer crossorigin="anonymous" src="https://connect.facebook.net/he_IL/sdk.js"></script></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "strict-origin", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${n}' https://connect.facebook.net; style-src 'nonce-${n}'; connect-src 'self' https://*.facebook.com https://connect.facebook.net; frame-src https://*.facebook.com; img-src https://*.facebook.com data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` } });
}

// Runs with the 5 minute timer; each coach is checked about once a day.
export const waTick = (env) => (waReady(env) ? call(env, "dir", "/tick") : null);

const bodyOf = (m) => m.text?.body || m.button?.text || m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || m[m.type]?.caption || ({ image: "[תמונה]", video: "[סרטון]", audio: "[הודעה קולית]", document: "[קובץ]", sticker: "[מדבקה]", location: "[מיקום]", contacts: "[איש קשר]" })[m.type] || "";
const RANK = { sent: 1, delivered: 2, read: 3, failed: 4 };

export class Wa {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, at INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS ok (trainee TEXT PRIMARY KEY, phone TEXT, at INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS msg (id TEXT PRIMARY KEY, phone TEXT, me INTEGER, body TEXT, at INTEGER, st TEXT, seq INTEGER)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS msg_p ON msg(phone, seq)");
  }
  get(k) { const r = this.sql.exec("SELECT v FROM kv WHERE k = ?", k).toArray()[0]; return r ? JSON.parse(r.v) : null; }
  set(k, v) { this.sql.exec("INSERT OR REPLACE INTO kv VALUES (?,?,?)", k, JSON.stringify(v), Date.now()); }
  del(k) { this.sql.exec("DELETE FROM kv WHERE k = ?", k); }
  phone(t) { return this.sql.exec("SELECT phone FROM ok WHERE trainee = ?", t).toArray()[0]?.phone || ""; }
  known(ph) { return !!ph && this.sql.exec("SELECT 1 FROM ok WHERE phone = ?", ph).toArray().length > 0; }
  seq() { const n = (this.get("seq") || 0) + 1; this.set("seq", n); return n; }
  add(id, phone, me, body, at, st) {
    if (this.sql.exec("SELECT 1 FROM msg WHERE id = ?", id).toArray().length) return false;
    this.sql.exec("INSERT INTO msg VALUES (?,?,?,?,?,?,?)", id, phone, me ? 1 : 0, body.slice(0, 4000), at, st, this.seq());
    this.sql.exec("DELETE FROM msg WHERE phone = ? AND id NOT IN (SELECT id FROM msg WHERE phone = ? ORDER BY at DESC LIMIT ?)", phone, phone, KEEP);
    return true;
  }
  lastIn(ph) { return this.get("in:" + ph) || 0; }

  async fetch(req) {
    const p = new URL(req.url).pathname, b = await req.json(), c = this.get("conn");
    // ---- directory ----
    if (p === "/ticket") { this.sql.exec("DELETE FROM kv WHERE k LIKE 't:%' AND at < ?", Date.now() - 900_000); this.set("t:" + b.t, b.uid); return json({ ok: true }); }
    if (p === "/use") { const r = this.sql.exec("SELECT v, at FROM kv WHERE k = ?", "t:" + b.t).toArray()[0]; this.del("t:" + b.t); return json({ uid: r && r.at > Date.now() - 900_000 ? JSON.parse(r.v) : "" }); }
    if (p === "/find") return json({ uid: (b.pid && this.get("p:" + b.pid)) || (b.waba && this.get("w:" + b.waba)) || "" });
    if (p === "/map") { this.set("p:" + b.pid, b.uid); this.set("w:" + b.waba, b.uid); this.set("u:" + b.uid, 0); return json({ ok: true }); }
    if (p === "/unmap") { if (this.get("p:" + b.pid) === b.uid) this.del("p:" + b.pid); if (this.get("w:" + b.waba) === b.uid) this.del("w:" + b.waba); this.del("u:" + b.uid); return json({ ok: true }); }
    if (p === "/tick") {
      const L = this.sql.exec("SELECT k FROM kv WHERE k LIKE 'u:%' AND CAST(v AS INTEGER) < ? LIMIT 10", Date.now() - DAY).toArray();
      for (const r of L) { this.set(r.k, Date.now()); await call(this.env, "c:" + r.k.slice(2), "/check").catch(() => {}); }
      return json({ n: L.length });
    }
    // ---- one coach ----
    if (p === "/connect") { this.set("conn", { ...b, state: "ok", since: Date.now() }); return json({ ok: true }); }
    if (p === "/status") return json(c ? { connected: true, state: c.state, name: c.name, phone: c.phone, since: c.since, exp: c.exp || 0, agreed: this.sql.exec("SELECT trainee FROM ok").toArray().map((r) => r.trainee) } : { connected: false });
    if (p === "/mine") return json({ connected: !!c && c.state === "ok", name: c?.name || "", phone: this.phone(b.trainee), on: !!this.phone(b.trainee) });
    if (p === "/consent") {
      const old = this.phone(b.trainee);
      this.sql.exec("DELETE FROM ok WHERE trainee = ?", b.trainee);
      if (b.on) { this.sql.exec("DELETE FROM ok WHERE phone = ?", b.phone); this.sql.exec("INSERT INTO ok VALUES (?,?,?)", b.trainee, b.phone, Date.now()); }
      if (old && old !== b.phone) { this.sql.exec("DELETE FROM msg WHERE phone = ?", old); this.del("in:" + old); }
      return json({ ok: true, on: !!b.on, phone: b.phone || "" });
    }
    if (p === "/thread") {
      const ph = this.phone(b.trainee);
      if (!ph) return json({ agreed: false, msgs: [], seq: 0 });
      const L = this.sql.exec("SELECT id, me, body, at, st, seq FROM msg WHERE phone = ? AND seq > ? ORDER BY at", ph, b.after).toArray(), top = this.get("seq") || 0;
      return json({ agreed: true, state: c?.state || "off", openUntil: this.lastIn(ph) ? this.lastIn(ph) + DAY : 0, msgs: L.map((m) => ({ ...m, me: !!m.me })), seq: top });
    }
    if (p === "/send") return json(await this.send(c, b));
    if (p === "/event") return json(this.event(c, b.field, b.value));
    if (p === "/check") return json(await this.check(c));
    if (p === "/drop") { this.del("conn"); return json({ ok: true }); }
    if (p === "/off") {
      if (c) { try { await graph(`/${c.waba}/subscribed_apps`, await open(this.env, c.token), { method: "DELETE" }); } catch (e) {} await call(this.env, "dir", "/unmap", { uid: b.uid, pid: c.pid, waba: c.waba }); }
      this.del("conn"); return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }

  async send(c, b) {
    const ph = this.phone(b.trainee);
    if (!c || c.state !== "ok") return { error: "not connected" };
    if (!ph) return { error: "no consent" };
    const tpl = b.tpl ? TPL[b.tpl] : null;
    if (b.tpl && !tpl) return { error: "bad template" };
    if (!tpl && !b.text) return { error: "empty" };
    if (!tpl && Date.now() > this.lastIn(ph) + DAY) return { error: "window closed" };
    if (b.id) { const d = this.get("cid:" + b.id); if (d) return { ok: true, id: d }; }
    const name = b.name || "היי", body = { messaging_product: "whatsapp", recipient_type: "individual", to: ph, ...(tpl ? { type: "template", template: { name: tpl.name, language: { code: "he" }, components: [{ type: "body", parameters: [{ type: "text", text: name }] }] } } : { type: "text", text: { body: b.text } }) };
    try {
      const r = await graph(`/${c.pid}/messages`, await open(this.env, c.token), { method: "POST", body }), id = r.messages?.[0]?.id;
      if (!id) return { error: "meta" };
      this.add(id, ph, true, tpl ? tpl.text.replace("{{1}}", name) : b.text, Date.now(), "sent");
      if (b.id) { this.sql.exec("DELETE FROM kv WHERE k LIKE 'cid:%' AND at < ?", Date.now() - DAY); this.set("cid:" + b.id, id); }
      return { ok: true, id };
    } catch (e) {
      if (isGone(e)) { this.set("conn", { ...c, state: "lost" }); return { error: "not connected" }; }
      return { error: e.code === 131047 ? "window closed" : e.code === 132001 || e.code === 132015 ? "template waiting" : "meta" };
    }
  }

  // Only messages with trainees who agreed are kept. Everything else in the coach's WhatsApp is ignored.
  event(c, field, v) {
    if (!c) return {};
    const own = String(c.phone).replace(/\D/g, "");
    let push = "";
    const take = (m, me, ph, at, st) => { const t = bodyOf(m); if (!m.id || !t || !this.known(ph)) return false; const n = this.add(m.id, ph, me, t, at || Date.now(), st); if (!me && at > this.lastIn(ph)) this.set("in:" + ph, at); return n; };
    if (field === "messages") {
      for (const m of v.messages || []) if (take(m, false, String(m.from || ""), Number(m.timestamp) * 1000, "")) push = "chatCoach";
      for (const s of v.statuses || []) { const r = this.sql.exec("SELECT st FROM msg WHERE id = ?", s.id).toArray()[0]; if (r && RANK[s.status] > (RANK[r.st] || 0)) this.sql.exec("UPDATE msg SET st = ?, seq = ? WHERE id = ?", s.status, this.seq(), s.id); }
    } else if (field === "smb_message_echoes") {
      for (const m of v.message_echoes || []) take(m, true, String(m.to || ""), Number(m.timestamp) * 1000, "sent");
    } else if (field === "history") {
      const inAt = {};
      for (const h of v.history || []) for (const t of h.threads || []) for (const m of t.messages || []) {
        const me = String(m.from || "") === own, ph = String(t.id || (me ? m.to : m.from) || "").replace(/\D/g, "");
        if (!(ph in inAt)) inAt[ph] = this.lastIn(ph);
        take(m, me, ph, Number(m.timestamp) * 1000, me ? "read" : "");
      }
      for (const [ph, at] of Object.entries(inAt)) if (this.known(ph)) at ? this.set("in:" + ph, at) : this.del("in:" + ph); // old messages do not open the 24 hour window
    } else if (field === "account_update" && (v.event === "PARTNER_REMOVED" || v.event === "ACCOUNT_OFFBOARDED" || v.event === "ACCOUNT_DELETED")) {
      this.set("conn", { ...c, state: "lost" }); push = "waLost";
    }
    return { push };
  }

  // Keeps the connection alive: makes sure Meta still sends us messages, and warns the coach only when it is really gone.
  async check(c) {
    if (!c || c.state !== "ok") return { ok: false };
    try { await graph(`/${c.waba}/subscribed_apps`, await open(this.env, c.token), { method: "POST" }); this.set("bad", 0); return { ok: true }; }
    catch (e) {
      if (!isGone(e)) return { ok: true, later: true };
      const n = (this.get("bad") || 0) + 1; this.set("bad", n);
      if (n < 2) return { ok: true, later: true };
      this.set("conn", { ...c, state: "lost" });
      if (this.env.NOTIF) await this.env.NOTIF.get(this.env.NOTIF.idFromName("all")).fetch("https://do/event", { method: "POST", body: JSON.stringify({ to: c.uid, text: "waLost", tag: "waLost" }) }).catch(() => {});
      return { ok: false };
    }
  }
}
