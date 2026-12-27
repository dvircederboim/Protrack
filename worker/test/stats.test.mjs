import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import { statsRoute, statsSetup, summarize, period, dayOf, Stats, uidsIn, accountIn, people } from "../src/stats.js";

const NOW = Date.parse("2026-12-27T10:00:00Z"), D = 86400_000; // a Sunday
const OWN = "OwnerOwnerOwnerOwnerOwner123";
const u = (id, agoCreated, agoSeen) => ({ id, created: NOW - agoCreated * D, seen: NOW - agoSeen * D });

test("periods: week starts on Sunday, months and years roll over", () => {
  assert.deepEqual(period("w", "2026-12-27", 0), ["2026-12-27", "2027-01-03"]);
  assert.deepEqual(period("w", "2026-12-26", 0), ["2026-12-20", "2026-12-27"]);
  assert.deepEqual(period("m", "2026-12-27", 0), ["2026-12-01", "2027-01-01"]);
  assert.deepEqual(period("m", "2026-02-10", -3), ["2025-11-01", "2025-12-01"]);
  assert.deepEqual(period("y", "2026-12-27", -2), ["2024-01-01", "2025-01-01"]);
  assert.equal(dayOf(Date.parse("2026-12-26T22:30:00Z")), "2026-12-27"); // already Sunday in Israel
});

test("totals: every account is in exactly one group, test accounts are out", () => {
  const users = [u("c1", 400, 1), u("c2", 40, 20), u("t1", 10, 6.9), u("t2", 0, 0), u("both", 5, 40), u("x", 3, 31), u("qa", 1, 0)];
  const s = summarize({ users, now: NOW, coaches: new Set(["c1", "c2", "both", "qa", "deleted"]), linked: new Set(["t1", "t2", "both", "gone"]), test: new Set(["qa"]) });
  assert.equal(s.total, 6); assert.equal(s.excluded, 1);
  assert.deepEqual([s.coaches, s.trainees, s.other], [3, 2, 1]);
  assert.equal(s.coaches + s.trainees + s.other, s.total);
  assert.deepEqual([s.active7, s.active30], [3, 4]);
  assert.deepEqual(s.joined, { w: 1, m: 4, y: 5 });
  for (const k of ["w", "m", "y"]) assert.equal(s.series[k].at(-1).v, 6);
  assert.deepEqual(s.series.m.map((x) => x.v), [1, 1, 1, 1, 2, 6]);
  assert.ok(!JSON.stringify(s).includes("c1"), "no ids in the answer");
});

test("no accounts yet", () => { const s = summarize({ users: [], coaches: new Set(), linked: new Set(), now: NOW }); assert.equal(s.total, 0); assert.equal(s.series.w.length, 8); });

/* the whole route, with a real signature check and Google's answers faked */
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (sub, { key = privateKey, exp = 3600 } = {}) => {
  const n = Math.floor(Date.now() / 1000), h = enc({ alg: "RS256", kid: "k1" }) + "." + enc({ sub, aud: "workout-b5dfd", iss: "https://securetoken.google.com/workout-b5dfd", iat: n - 5, exp: n + exp });
  return h + "." + createSign("RSA-SHA256").update(h).sign(key).toString("base64url");
};
const calls = []; let broken = false;
globalThis.fetch = async (url, init = {}) => {
  url = String(url); calls.push({ url, body: String(init.body || "") });
  const ok = (d) => new Response(JSON.stringify(d));
  if (url.includes("/jwk/")) return ok({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }] });
  if (broken) return new Response("{}", { status: 403 });
  if (url.includes("oauth2")) return ok({ access_token: "tok" });
  if (url.includes("accounts:batchGet")) return url.includes("nextPageToken=p2") ? ok({ users: [{ localId: "t1", displayName: "Tal", email: "secret@x.y", createdAt: String(Date.now()), lastRefreshAt: new Date().toISOString() }] }) : ok({ nextPageToken: "p2", users: [{ localId: OWN, displayName: "Oren", email: "secret@x.y", createdAt: "1700000000000", lastLoginAt: "1700000000000" }] });
  if (url.includes("runQuery")) return ok(String(init.body).includes("links") ? [{ document: { name: "a/links/t1", fields: { coachUid: { stringValue: OWN } } } }] : [{ document: { name: "a/users/" + OWN } }]);
  throw new Error("unexpected " + url);
};
const makeEnv = (extra = {}) => {
  const m = new Map(), env = { STATS_OWNER_UID: OWN, STATS_SERVICE_ACCOUNT: JSON.stringify({ client_email: "x@y", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) }), ...extra };
  const o = new Stats({ storage: { get: async (k) => m.get(k), put: async (k, v) => m.set(k, v) } }, env);
  env.STATS = { idFromName: () => 1, get: () => ({ fetch: (u, i) => o.fetch(new Request(u, i)) }) }; env.mem = m;
  env.LIMITER = { idFromName: () => 1, get: () => ({ fetch: async () => new Response("", { status: 200 }) }) };
  return env;
};
const ask = (env, t, method = "POST", path = "/stats") => statsRoute(new Request("https://w" + path, { method, headers: t ? { Authorization: "Bearer " + t } : {} }), env);

test("only the owner gets an answer; everybody else gets the same 404", async () => {
  const env = makeEnv();
  for (const r of [await ask(env), await ask(env, token("someone")), await ask(env, token(OWN, { key: other.privateKey })), await ask(env, token(OWN, { exp: -10 })), await ask(env, token(OWN), "GET"), await ask(makeEnv({ STATS_OWNER_UID: "" }), token(OWN)), await ask(makeEnv({ STATS_OWNER_UID: "" }), token(""))]) {
    assert.equal(r.status, 404); assert.deepEqual(await r.json(), { error: "not found" });
  }
  assert.ok(!calls.some((c) => !c.url.includes("/jwk/")), "nothing was read for the others");
});

test("owner: pages are followed, counted once a day, no personal fields requested", async () => {
  const env = makeEnv(); calls.length = 0;
  const [a, b] = await Promise.all([ask(env, token(OWN)), ask(env, token(OWN))]), j = await a.json(); await b.json();
  assert.deepEqual([j.total, j.coaches, j.trainees, j.other, j.active7], [2, 1, 1, 0, 1]);
  await ask(env, token(OWN));
  assert.equal(calls.filter((c) => c.url.includes("oauth2")).length, 1);
  assert.ok(!calls.some((c) => /email|displayName|weight|photo/i.test(decodeURIComponent(c.url) + (c.url.includes("oauth2") ? "" : c.body))));
});

test("not set up, and Google refusing", async () => {
  assert.deepEqual(await (await ask(makeEnv({ STATS_SERVICE_ACCOUNT: "" }), token(OWN))).json(), { owner: true, error: "setup" });
  broken = true;
  const env = makeEnv(); assert.equal((await (await ask(env, token(OWN))).json()).error, "failed");
  const e2 = makeEnv(); e2.mem.set("last", { total: 7, at: Date.now() - 2 * D });
  const j = await (await ask(e2, token(OWN))).json(); assert.equal(j.stale, true); assert.equal(j.total, 7);
  broken = false;
});

test("secrets pasted from a phone still work: direction marks, quotes, label, line breaks", async () => {
  for (const v of ["\u200f" + OWN + "\u200f", "\u2068" + OWN + "\u2069\n", '"' + OWN + '"', "STATS_OWNER_UID: " + OWN]) {
    assert.deepEqual(uidsIn(v), [OWN]);
    assert.equal((await ask(makeEnv({ STATS_OWNER_UID: v }), token(OWN))).status, 200);
    assert.equal((await ask(makeEnv({ STATS_OWNER_UID: v }), token("x"))).status, 404);
  }
  for (const v of ["", "hello", OWN + "4", OWN.slice(1), OWN + "," + OWN.replace("O", "P")]) assert.equal((await ask(makeEnv({ STATS_OWNER_UID: v }), token(OWN))).status, 404);
  assert.deepEqual(accountIn('\u200f{"a":"x\\ny",\n"b":"lo\nng"}\u200f\n'), { a: "x\ny", b: "long" });
});

test("one-step setup: works only with a real key of the right account, answers one word", async () => {
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }), good = { type: "service_account", client_email: "protrack-stats@workout-b5dfd.iam.gserviceaccount.com", private_key: pem };
  const send = (env, body, owner = OWN) => statsSetup(new Request("https://w/stats/setup", { method: "POST", headers: { "X-Owner": owner }, body: typeof body === "string" ? body : JSON.stringify(body) }), env);
  const bare = () => makeEnv({ STATS_OWNER_UID: "z".repeat(28), STATS_SERVICE_ACCOUNT: "{broken" });
  const env = bare();
  assert.equal((await ask(env, token(OWN))).status, 404);
  for (const [b, o] of [["", OWN], ["{}", OWN], [{ ...good, client_email: "firebase-adminsdk@workout-b5dfd.iam.gserviceaccount.com" }, OWN], [good, "short"], ["x".repeat(9000), OWN]]) assert.equal((await send(env, b, o)).status, 400);
  broken = true;
  const no = await send(env, good); assert.equal(no.status, 422); assert.equal(await no.text(), "not ready: token 403\n"); assert.equal(env.mem.size, 0);
  assert.equal(await (await send(env, { ...good, private_key: "zz" })).text(), "not ready: bad key\n");
  broken = false;
  const down = bare(); down.STATS.get = () => ({ fetch: async () => { throw new Error("limit reached"); } });
  const st = await send(down, good); assert.equal(st.status, 500); assert.equal(await st.text(), "storage error: limit reached\n");
  const yes = await send(env, good); assert.equal(await yes.text(), "CONNECTED\n");
  const j = await (await ask(env, token(OWN))).json(); assert.equal(j.total, 2);
  assert.equal((await ask(env, token("someone"))).status, 404);
  assert.equal((await ask(env, token("z".repeat(28)))).status, 404);
  assert.ok(!JSON.stringify(j).includes("PRIVATE"));
});

test("names: grouped by coach, counted like the totals, nothing but names", () => {
  const users = [["c1", "Dana"], ["c2", ""], ["old", "Avi"], ["t1", "Noa"], ["t2", "Gil"], ["t3", ""], ["t4", "Lior"], ["qa", "QA"]].map(([id, name]) => ({ id, name, created: 0, seen: 0 }));
  const coaches = new Set(["c1", "c2", "qa"]), links = new Map([["t1", "c1"], ["t2", "c1"], ["t3", "c1"], ["t4", "old"], ["c2", "c1"], ["gone", "c1"], ["qa", "c1"]]), test = new Set(["qa"]);
  const g = people({ users, coaches, links, test });
  assert.deepEqual(g, [{ n: "Dana", c: true, t: ["Gil", "Noa", ""] }, { n: "", c: true, t: [] }, { n: "Avi", c: false, t: ["Lior"] }]);
  const s = summarize({ users, coaches, linked: new Set(links.keys()), test, now: NOW });
  assert.equal(g.filter((x) => x.c).length, s.coaches); assert.equal(g.reduce((a, x) => a + x.t.length, 0), s.trainees);
});
test("names route: owner only, no ids or emails, not stored, one download", async () => {
  const env = makeEnv(); calls.length = 0;
  for (const t of [undefined, token("someone")]) assert.equal((await ask(env, t, "POST", "/stats/names")).status, 404);
  assert.ok(!calls.some((c) => c.url.includes("accounts")));
  const [a] = await Promise.all([ask(env, token(OWN), "POST", "/stats/names"), ask(env, token(OWN), "POST", "/stats/names")]), text = await a.text();
  assert.deepEqual(JSON.parse(text), { owner: true, groups: [{ n: "Oren", c: true, t: ["Tal"] }] });
  assert.equal(calls.filter((c) => c.url.includes("oauth2")).length, 1); assert.equal(env.mem.size, 0);
  assert.ok(!calls.some((c) => /email|photo|weight/i.test(decodeURIComponent(c.url) + (c.url.includes("oauth2") ? "" : c.body))));
  broken = true; assert.equal((await (await ask(makeEnv(), token(OWN), "POST", "/stats/names")).json()).error, "failed"); broken = false;
});
