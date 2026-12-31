// ProTrack push timer: schedules a Web Push notification for the end of a rest period.
// One Durable Object per device (named by the app's device id) holds the pending message and an alarm.
// A single Durable Object named "vapid" creates and keeps the VAPID key pair on first use.
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { food, Foods } from "./food.js";
import { verifyUser, allow, pushEndpointOk, Limiter } from "./guard.js";
import { notifRoute, Notif } from "./notif.js";
import { waRoute, waTick, Wa } from "./wa.js";
import { aiRoute } from "./ai.js";
import { statsRoute, statsSetup, Stats } from "./stats.js";
export { Foods, Limiter, Notif, Wa, Stats };

const ORIGINS = ["https://dvircederboim.github.io", "https://app.protrackil.co.il", "http://localhost:5173", "http://localhost:4173"];
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

function cors(req, res) {
  const o = req.headers.get("Origin") || "";
  const h = new Headers(res.headers);
  if (ORIGINS.includes(o)) { h.set("Access-Control-Allow-Origin", o); h.set("Vary", "Origin"); }
  h.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  h.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  return new Response(res.body, { status: res.status, headers: h });
}
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });

export default {
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return cors(req, new Response(null, { status: 204 }));
    const url = new URL(req.url);
    let res;
    try {
      if (url.pathname.startsWith("/n/") && req.method === "POST") {
        res = await notifRoute(req, env, url);
      } else if (url.pathname === "/stats" || url.pathname === "/stats/names") {
        res = await statsRoute(req, env);
      } else if (url.pathname === "/stats/setup") {
        return await statsSetup(req, env);
      } else if (url.pathname === "/ai/watch" && req.method === "POST") {
        res = await aiRoute(req, env);
      } else if (url.pathname.startsWith("/food/")) {
        res = await food(req, env, ctx, url);
      } else if (url.pathname.startsWith("/wa/")) {
        res = await waRoute(req, env, ctx, url);
        if (url.pathname === "/wa/connect" || url.pathname === "/wa/hook") return res;
      } else if (url.pathname === "/key" && req.method === "GET") {
        res = await env.TIMER.get(env.TIMER.idFromName("vapid")).fetch("https://do/key");
      } else if ((url.pathname === "/at" || url.pathname === "/cancel") && req.method === "POST") {
        const uid = await verifyUser(req);
        if (!uid) res = json({ error: "sign in required" }, 401);
        else if (!(await allow(env, "at:" + uid, 400, 86400))) res = json({ error: "too many requests" }, 429);
        else {
          const body = await req.json();
          const id = String(body?.id || "");
          if (!/^[a-z0-9]{8,40}$/i.test(id)) res = json({ error: "bad id" }, 400);
          else if (url.pathname === "/at" && !pushEndpointOk(body?.sub?.endpoint)) res = json({ error: "bad subscription" }, 400);
          else res = await env.TIMER.get(env.TIMER.idFromName("dev:" + uid + ":" + id)).fetch("https://do" + url.pathname, { method: "POST", body: JSON.stringify(body) });
        }
      } else res = json({ ok: true, service: "protrack-push" });
    } catch (e) { console.error(e); res = json({ error: "server error" }, 500); }
    return cors(req, res);
  },
  // Every 5 minutes: reminders that are due (breakfast, dinner, weigh in, the weekly one).
  async scheduled(event, env, ctx) {
    ctx.waitUntil(env.NOTIF.get(env.NOTIF.idFromName("all")).fetch("https://do/tick", { method: "POST", body: "{}" }));
    ctx.waitUntil(Promise.resolve(waTick(env)).catch(() => {}));
  },
};

export class Timer {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async keys() {
    let k = await this.ctx.storage.get("vapid");
    if (!k) {
      const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      const j = await crypto.subtle.exportKey("jwk", kp.privateKey);
      const pub = new Uint8Array(65); pub[0] = 4; pub.set(fromB64u(j.x), 1); pub.set(fromB64u(j.y), 33);
      k = { publicKey: b64u(pub), privateKey: j.d };
      await this.ctx.storage.put("vapid", k);
    }
    return k;
  }

  async fetch(req) {
    const p = new URL(req.url).pathname;
    if (p === "/key") { const k = await this.keys(); return json({ key: k.publicKey }); }
    if (p === "/vapid") return json(await this.keys());
    const b = await req.json();
    if (p === "/cancel") { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.delete("msg"); return json({ ok: true }); }
    const sub = b.sub, delay = Number(b.delay);
    if (!pushEndpointOk(sub?.endpoint) || !sub?.keys?.p256dh || !sub?.keys?.auth) return json({ error: "bad subscription" }, 400);
    if (!(delay >= 1 && delay <= 900)) return json({ error: "bad delay" }, 400);
    await this.ctx.storage.put("msg", { sub, title: String(b.title || "").slice(0, 80), body: String(b.body || "").slice(0, 200), tag: String(b.tag || "rest").slice(0, 30) });
    await this.ctx.storage.setAlarm(Date.now() + delay * 1000);
    return json({ ok: true });
  }

  async alarm() {
    const m = await this.ctx.storage.get("msg");
    if (!m) return;
    await this.ctx.storage.delete("msg");
    const v = await (await this.env.TIMER.get(this.env.TIMER.idFromName("vapid")).fetch("https://do/vapid")).json();
    const payload = await buildPushPayload(
      { data: JSON.stringify({ title: m.title, body: m.body, tag: m.tag }), options: { ttl: 120, urgency: "high" } },
      { endpoint: m.sub.endpoint, expirationTime: null, keys: m.sub.keys },
      { subject: "https://dvircederboim.github.io/Protrack/", publicKey: v.publicKey, privateKey: v.privateKey },
    );
    await fetch(m.sub.endpoint, payload);
  }
}
