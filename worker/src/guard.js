// Request guards for the ProTrack worker: Firebase sign-in check, rate limits, push host allowlist.
const PROJECT = "workout-b5dfd";
const JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const b64uToBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const jpart = (s) => JSON.parse(new TextDecoder().decode(b64uToBytes(s)));

let keyCache = { at: 0, tried: 0, keys: new Map() }, loading = null;
async function keyFor(kid) {
  const fresh = Date.now() - keyCache.at < 3600_000;
  if (fresh && keyCache.keys.has(kid)) return keyCache.keys.get(kid);
  // Requests that arrive while the keys are being fetched wait for the same fetch, instead of being refused.
  if (loading) { await loading.catch(() => {}); return keyCache.keys.get(kid) || null; }
  // A token with an unknown key id must not make the worker fetch Google's keys again and again.
  if (Date.now() - keyCache.tried < 60_000) return keyCache.keys.get(kid) || null;
  keyCache.tried = Date.now();
  loading = loadKeys();
  try { await loading; } finally { loading = null; }
  return keyCache.keys.get(kid) || null;
}
async function loadKeys() {
  const r = await fetch(JWKS);
  if (!r.ok) throw new Error("jwks");
  const { keys } = await r.json();
  const m = new Map();
  for (const k of keys) m.set(k.kid, await crypto.subtle.importKey("jwk", k, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
  keyCache = { at: Date.now(), tried: keyCache.tried, keys: m };
}

// Returns the Firebase uid of the signed-in user, or null when the token is missing or not valid.
export async function verifyUser(req) {
  const h = req.headers.get("Authorization") || "";
  const t = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  const parts = t.split(".");
  if (parts.length !== 3) return null;
  try {
    const head = jpart(parts[0]), pay = jpart(parts[1]);
    if (head.alg !== "RS256" || !head.kid) return null;
    const now = Math.floor(Date.now() / 1000);
    if (pay.aud !== PROJECT || pay.iss !== "https://securetoken.google.com/" + PROJECT) return null;
    if (!pay.sub || typeof pay.sub !== "string" || pay.exp < now || pay.iat > now + 60) return null;
    const key = await keyFor(head.kid);
    if (!key) return null;
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64uToBytes(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
    return ok ? pay.sub : null;
  } catch (e) { return null; }
}

// Counts one use of `key` in a fixed window. Returns true when the call is allowed.
export async function allow(env, key, limit, windowSec) {
  const stub = env.LIMITER.get(env.LIMITER.idFromName(key));
  const r = await stub.fetch(`https://do/hit?limit=${limit}&win=${windowSec}`);
  return r.status === 200;
}

export const clientIp = (req) => req.headers.get("CF-Connecting-IP") || "unknown";

// Web Push services that browsers hand out. Anything else is refused, so the worker cannot be used to call other sites.
const PUSH_HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/];
export function pushEndpointOk(endpoint) {
  try { const u = new URL(endpoint); return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((re) => re.test(u.hostname)); } catch (e) { return false; }
}

export class Limiter {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const u = new URL(req.url), limit = Number(u.searchParams.get("limit")) || 1, win = (Number(u.searchParams.get("win")) || 60) * 1000;
    const now = Date.now();
    let s = (await this.ctx.storage.get("w")) || { start: now, n: 0 };
    if (now - s.start >= win) s = { start: now, n: 0 };
    s.n++;
    await this.ctx.storage.put("w", s);
    await this.ctx.storage.setAlarm(s.start + win + 1000);
    return new Response(null, { status: s.n <= limit ? 200 : 429 });
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
