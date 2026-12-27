// Owner numbers: how many people signed up, how many are coaches and linked trainees, how many were active lately.
// Only the owner's own account gets an answer. For everybody else (and while it is not set up) the route does not exist: 404.
// Setup (docs/owner-stats-setup.md): one command in Google Cloud Shell sends the owner's uid and the key of a read-only service
// account, kept in this worker's private storage. The secrets STATS_OWNER_UID and STATS_SERVICE_ACCOUNT work too, and optionally STATS_TEST_UIDS (accounts to leave out, separated by commas or spaces).
// Totals: it asks Google only for account ids and dates and for the ids of coaches and links; only totals are kept.
// Names (/stats/names): when the owner opens the lists it also asks for display names. They are sent to the owner's app without
// ids or emails and are never stored, only held in memory for a few minutes. Emails, weights, workouts and photos are never requested.
import { verifyUser, allow, clientIp } from "./guard.js";

const PROJECT = "workout-b5dfd", TZ = "Asia/Jerusalem", DAY = 86400_000;
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const notFound = () => json({ error: "not found" }, 404);

// Values pasted from a phone can carry invisible direction marks, quotes or line breaks. A Firebase uid is 28 letters and digits.
export const uidsIn = (v) => String(v || "").match(/(?<![A-Za-z0-9])[A-Za-z0-9]{28}(?![A-Za-z0-9])/g) || [];
export function accountIn(v) {
  const s = String(v || "").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\r\n]/g, "");
  return JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
}

const SA_EMAIL = `protrack-stats@${PROJECT}.iam.gserviceaccount.com`;
const box = (env) => env.STATS.get(env.STATS.idFromName("all"));
const say = (t, s = 200) => new Response(t + "\n", { status: s, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function statsRoute(req, env) {
  if (req.method !== "POST") return notFound();
  const uid = await verifyUser(req);
  if (!uid) return notFound();
  return box(env).fetch(new URL(req.url).pathname === "/stats/names" ? "https://do/names" : "https://do/get", { method: "POST", body: uid });
}
// One-step setup from Google Cloud Shell: receives the key and the owner's uid. The key is its own proof: only somebody who
// manages the Firebase project can make a key for this service account, and it is stored only after Google accepted it and
// a full count worked. The answer is one word, never a number or a value.
export async function statsSetup(req, env) {
  if (req.method !== "POST") return notFound();
  if (!(await allow(env, "stats-setup:" + clientIp(req), 20, 3600))) return say("too many tries, wait an hour", 429);
  const owner = uidsIn(req.headers.get("X-Owner")), raw = await req.text();
  let sa = null;
  try { sa = raw.length < 8000 ? accountIn(raw) : null; } catch { /* not JSON */ }
  if (owner.length !== 1 || sa?.type !== "service_account" || sa.client_email !== SA_EMAIL || !sa.private_key) return say("bad request", 400);
  // The platform's own error text (never the request) is returned, so a failed setup can be understood without the server's logs.
  try { return await box(env).fetch("https://do/setup", { method: "POST", body: JSON.stringify({ owner: owner[0], sa: { client_email: SA_EMAIL, private_key: sa.private_key } }) }); }
  catch (e) { console.error("stats storage:", e.message); return say("storage error: " + String(e.message).slice(0, 200), 500); }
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

// Who coaches whom, by name only. Trainees are counted exactly as in summarize(): linked accounts that are not coaches.
export function people({ users, coaches, links, test = new Set() }) {
  const ok = new Map(users.filter((u) => !test.has(u.id)).map((u) => [u.id, String(u.name || "").trim().slice(0, 80)])), groups = new Map();
  const group = (id) => groups.get(id) || groups.set(id, { n: ok.get(id) || "", c: ok.has(id) && coaches.has(id), t: [] }).get(id);
  for (const id of ok.keys()) if (coaches.has(id)) group(id);
  for (const [t, c] of links) if (ok.has(t) && !coaches.has(t)) group(c).t.push(ok.get(t));
  const by = (a, b) => (!a - !b) || a.localeCompare(b, "he"), out = [...groups.values()];
  for (const g of out) g.t.sort(by);
  return out.sort((a, b) => b.c - a.c || b.t.length - a.t.length || by(a.n, b.n));
}

/* ---------- Google ---------- */
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const te = new TextEncoder();
async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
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
async function accounts(token, names) {
  const out = [];
  for (let page = "", i = 0; i < 100; i++) {
    const q = new URLSearchParams({ maxResults: "1000", fields: names ? "nextPageToken,users(localId,displayName)" : "nextPageToken,users(localId,createdAt,lastLoginAt,lastRefreshAt)" });
    if (page) q.set("nextPageToken", page);
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:batchGet?${q}`, { headers: { Authorization: "Bearer " + token } });
    if (!r.ok) throw new Error("accounts " + r.status);
    const j = await r.json();
    for (const u of j.users || []) out.push(names ? { id: u.localId, name: u.displayName } : { id: u.localId, created: Number(u.createdAt) || 0, seen: Math.max(Number(u.lastLoginAt) || 0, Date.parse(u.lastRefreshAt || "") || 0) });
    if (!j.nextPageToken || !j.users?.length) return out;
    page = j.nextPageToken;
  }
  throw new Error("accounts: too many pages");
}
// Ids only ("select __name__"), so no document content leaves Firestore.
async function ids(token, collection, where) { return new Set((await query(token, collection, where)).keys()); }
// id -> value of one text field (or "" when no field is asked for)
async function query(token, collection, where, field) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { select: { fields: [{ fieldPath: field || "__name__" }] }, from: [{ collectionId: collection }], ...(where ? { where } : {}) } }),
  });
  if (!r.ok) throw new Error(collection + " " + r.status);
  return new Map((await r.json()).filter((x) => x.document).map((x) => [x.document.name.split("/").pop(), x.document.fields?.[field]?.stringValue || ""]));
}
const COACH = { fieldFilter: { field: { fieldPath: "role" }, op: "EQUAL", value: { stringValue: "coach" } } };
const testIds = (env) => new Set(uidsIn(env.STATS_TEST_UIDS));
export async function collect(env, sa) {
  const token = await accessToken(sa);
  const [users, coaches, linked] = await Promise.all([accounts(token), ids(token, "users", COACH), ids(token, "links")]);
  return summarize({ users, coaches, linked, test: testIds(env) });
}
async function collectNames(env, sa) {
  const token = await accessToken(sa);
  const [users, coaches, links] = await Promise.all([accounts(token, true), ids(token, "users", COACH), query(token, "links", null, "coachUid")]);
  return people({ users, coaches, links, test: testIds(env) });
}

// Keeps the setup and the last totals. Counted once a day (Israel time), on the owner's first visit; after a failure, at most once a minute.
export class Stats {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.run = null; this.failed = 0; this.names = null; }
  async fetch(req) {
    if (new URL(req.url).pathname === "/setup") return this.setup(await req.json());
    const cfg = await this.ctx.storage.get("cfg"), env = uidsIn(this.env.STATS_OWNER_UID);
    const owner = cfg?.owner || (env.length === 1 ? env[0] : "");
    if (!owner || (await req.text()) !== owner) return notFound();
    if (!cfg?.sa && !this.env.STATS_SERVICE_ACCOUNT) return json({ owner: true, error: "setup" });
    if (new URL(req.url).pathname === "/names") return this.people(cfg?.sa);
    const last = await this.ctx.storage.get("last");
    if (last && dayOf(last.at) === dayOf(Date.now())) return json({ owner: true, ...last });
    if (!this.run && Date.now() - this.failed > 60_000) {
      this.run = (async () => this.count(cfg?.sa || accountIn(this.env.STATS_SERVICE_ACCOUNT)))()
        .catch((e) => { this.failed = Date.now(); console.error("stats:", e.message); return null; })
        .finally(() => { this.run = null; });
    }
    const v = this.run ? await this.run : null;
    if (v) return json({ owner: true, ...v });
    return json(last ? { owner: true, ...last, stale: true } : { owner: true, error: "failed" });
  }
  // In memory only; one download at a time, reused for five minutes.
  async people(sa) {
    if (!this.names || Date.now() - this.names.at > 300_000) {
      const p = (async () => collectNames(this.env, sa || accountIn(this.env.STATS_SERVICE_ACCOUNT)))();
      const mine = this.names = { at: Date.now(), p };
      p.catch((e) => { console.error("stats names:", e.message); if (this.names === mine) this.names = null; });
    }
    try { return json({ owner: true, groups: await this.names.p }); } catch { return json({ owner: true, error: "failed" }); }
  }
  async count(sa) {
    const v = { ...(await collect(this.env, sa)), at: Date.now() };
    await this.ctx.storage.put("last", v);
    return v;
  }
  async setup({ owner, sa }) {
    try { await this.count(sa); }
    catch (e) { console.error("stats setup:", e.message); return say("not ready: " + (/^(token|accounts|users|links) \d{3}$/.test(e.message) ? e.message : "bad key"), 422); }
    await this.ctx.storage.put("cfg", { owner, sa });
    this.failed = 0; this.names = null;
    return say("CONNECTED");
  }
}
