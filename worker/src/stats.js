// Owner numbers: how many people signed up, how many are coaches and linked trainees, how many were active lately.
// Only the owner's own account gets an answer. For everybody else (and while it is not set up) the route does not exist: 404.
// Secrets (docs/owner-stats-setup.md): STATS_OWNER_UID, STATS_SERVICE_ACCOUNT (JSON of a read-only service account),
// and optionally STATS_TEST_UIDS (accounts to leave out, separated by commas or spaces).
// It asks Google only for account ids and dates and for the ids of coaches and links. No names, emails, weights or photos are
// requested, and only totals are kept (one Durable Object) or sent to the app.
import { verifyUser } from "./guard.js";

const PROJECT = "workout-b5dfd", TZ = "Asia/Jerusalem", DAY = 86400_000;
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const notFound = () => json({ error: "not found" }, 404);

// Values pasted from a phone can carry invisible direction marks, quotes or line breaks. A Firebase uid is 28 letters and digits.
export const uidsIn = (v) => String(v || "").match(/(?<![A-Za-z0-9])[A-Za-z0-9]{28}(?![A-Za-z0-9])/g) || [];
export function accountIn(v) {
  const s = String(v || "").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\r\n]/g, "");
  return JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
}

export async function statsRoute(req, env) {
  const owners = uidsIn(env.STATS_OWNER_UID);
  if (req.method !== "POST" || owners.length !== 1) return notFound();
  const uid = await verifyUser(req);
  if (!uid || uid !== owners[0]) return notFound();
  if (!env.STATS_SERVICE_ACCOUNT) return json({ owner: true, error: "setup" });
  return env.STATS.get(env.STATS.idFromName("all")).fetch("https://do/get", { method: "POST" });
}

/* ---------- numbers (pure, tested in worker/test) ---------- */
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export const dayOf = (ms) => dayFmt.format(new Date(ms)); // "2026-12-27" in Israel
const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const PERIODS = { w: 8, m: 6, y: 3 };
// [first day, first day of the next period) of the current period moved by `off`. The week starts on Sunday.
export function period(k, today, off) {
  const [Y, M, D] = today.split("-").map(Number);
  if (k === "w") { const s = D - new Date(Date.UTC(Y, M - 1, D)).getUTCDay() + 7 * off; return [iso(Y, M - 1, s), iso(Y, M - 1, s + 7)]; }
  if (k === "m") return [iso(Y, M - 1 + off, 1), iso(Y, M + off, 1)];
  return [iso(Y + off, 0, 1), iso(Y + off + 1, 0, 1)];
}
// users: [{ id, created, seen }] in ms. coaches and linked: Sets of ids. test: Set of ids to leave out.
export function summarize({ users, coaches, linked, test = new Set(), now = Date.now() }) {
  const today = dayOf(now), all = users.filter((u) => !test.has(u.id));
  const days = all.map((u) => dayOf(u.created));
  const out = { total: all.length, coaches: 0, trainees: 0, other: 0, active7: 0, active30: 0, excluded: users.length - all.length, series: {}, joined: {} };
  for (const u of all) {
    if (coaches.has(u.id)) out.coaches++; else if (linked.has(u.id)) out.trainees++; else out.other++;
    if (now - u.seen < 7 * DAY) out.active7++;
    if (now - u.seen < 30 * DAY) out.active30++;
  }
  for (const [k, n] of Object.entries(PERIODS)) {
    out.series[k] = Array.from({ length: n }, (_, i) => { const [a, b] = period(k, today, i - n + 1); return { from: a, v: days.filter((d) => d < b).length }; });
    const [a, b] = period(k, today, 0);
    out.joined[k] = days.filter((d) => d >= a && d < b).length;
  }
  return out;
}

/* ---------- Google ---------- */
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const te = new TextEncoder();
async function accessToken(raw) {
  const sa = accountIn(raw), now = Math.floor(Date.now() / 1000);
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const part = (o) => b64u(te.encode(JSON.stringify(o)));
  const head = part({ alg: "RS256", typ: "JWT" }) + "." + part({
    iss: sa.client_email, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600,
    scope: "https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/datastore",
  });
  const jwt = head + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, te.encode(head)));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("token " + r.status);
  return j.access_token;
}
async function accounts(token) {
  const out = [];
  for (let page = "", i = 0; i < 100; i++) {
    const q = new URLSearchParams({ maxResults: "1000", fields: "nextPageToken,users(localId,createdAt,lastLoginAt,lastRefreshAt)" });
    if (page) q.set("nextPageToken", page);
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:batchGet?${q}`, { headers: { Authorization: "Bearer " + token } });
    if (!r.ok) throw new Error("accounts " + r.status);
    const j = await r.json();
    for (const u of j.users || []) out.push({ id: u.localId, created: Number(u.createdAt) || 0, seen: Math.max(Number(u.lastLoginAt) || 0, Date.parse(u.lastRefreshAt || "") || 0) });
    if (!j.nextPageToken || !j.users?.length) return out;
    page = j.nextPageToken;
  }
  throw new Error("accounts: too many pages");
}
// Ids only ("select __name__"), so no document content leaves Firestore.
async function ids(token, collection, where) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { select: { fields: [{ fieldPath: "__name__" }] }, from: [{ collectionId: collection }], ...(where ? { where } : {}) } }),
  });
  if (!r.ok) throw new Error(collection + " " + r.status);
  return new Set((await r.json()).filter((x) => x.document).map((x) => x.document.name.split("/").pop()));
}
export async function collect(env) {
  const token = await accessToken(env.STATS_SERVICE_ACCOUNT);
  const [users, coaches, linked] = await Promise.all([
    accounts(token),
    ids(token, "users", { fieldFilter: { field: { fieldPath: "role" }, op: "EQUAL", value: { stringValue: "coach" } } }),
    ids(token, "links"),
  ]);
  return summarize({ users, coaches, linked, test: new Set(uidsIn(env.STATS_TEST_UIDS)) });
}

// Keeps the last totals. Counted once a day (Israel time), on the owner's first visit; after a failure, at most once a minute.
export class Stats {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.run = null; this.failed = 0; }
  async fetch() {
    const last = await this.ctx.storage.get("last");
    if (last && dayOf(last.at) === dayOf(Date.now())) return json({ owner: true, ...last });
    if (!this.run && Date.now() - this.failed > 60_000) {
      this.run = collect(this.env)
        .then(async (d) => { const v = { ...d, at: Date.now() }; await this.ctx.storage.put("last", v); return v; })
        .catch((e) => { this.failed = Date.now(); console.error("stats:", e.message); return null; })
        .finally(() => { this.run = null; });
    }
    const v = this.run ? await this.run : null;
    if (v) return json({ owner: true, ...v });
    return json(last ? { owner: true, ...last, stale: true } : { owner: true, error: "failed" });
  }
}
