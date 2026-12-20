// Carousel posts and the automatic private reply (owner-approved sketch, 20.12.2026).
// The post waits for the owner's approval, bound to the exact slides and caption. The reply goes
// out once per person, only for the post's word, within the owner's daily cap, through the gate.

import { describe, expect, it } from "vitest";
import { AdapterError, MockAdapter } from "../../packages/core/src/index";
import { validatePolicy } from "../../packages/core/src/policy";
import type { ActionRequest } from "../../packages/core/src/types";
import { DECISIONS } from "../../worker/src/decisions";
import { InstagramAdapter } from "../../worker/src/instagram";
import { orgUpdateAvailable, PILOT_POLICIES, seedOrganization } from "../../worker/src/seed";
import { commentsOf, matchesKeyword, normalizeWord, Social, verifySignature } from "../../worker/src/social";
import { Work } from "../../worker/src/work";
import { HOUR, setup } from "../helpers";

const jpeg = (n: number, size = 400) => { const b = new Uint8Array(size); b.set([0xff, 0xd8, 0xff, 0xe0]); b[10] = n; return b; };

async function org(opts: { own?: string } = {}) {
  const t = setup("test", { escalateAfterFailures: DECISIONS.escalateAfterFailures, actionApprovalTtlMs: 72 * HOUR, changeApprovalTtlMs: 72 * HOUR });
  t.core.adapters.register(new MockAdapter("task", false));
  t.core.adapters.register(new MockAdapter("analytics", false));
  await seedOrganization(t.core, t.owner());
  for (const ap of t.core.approvals.list(200).filter((a) => a.status === "pending")) {
    t.core.approvals.decide(t.owner(), ap.id, "approve");
    await t.core.agents.applyChange(t.owner(), ap.id, ap.details.data as never);
  }
  for (const id of Object.keys(PILOT_POLICIES)) await t.core.agents.setMode(t.owner(), id, "simulation");
  const work = new Work(t.core, () => t.clock.now());
  const social = new Social(t.core, work, () => t.clock.now(), { ownAccountId: opts.own });
  return { ...t, work, social };
}

async function publishedPost(t: Awaited<ReturnType<typeof org>>, keyword = "תוכנית") {
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push((await t.social.putMedia(jpeg(i))).id);
  const { output, approvalId } = await t.social.createCarousel({ media: ids, caption: "כיתוב", keyword });
  t.core.approvals.decide(t.owner(), approvalId, "approve");
  const r = await t.work.afterDecision(approvalId, "approve", { published: (o, out) => t.social.onPublished(o, out) });
  return { ids, output, approvalId, r, mediaKey: `sim_${output.id}` };
}

const comment = (id: string, text: string, mediaKey: string, fromId = `u_${id}`, ts?: number) => ({ id, text, fromId, username: `user${id}`, mediaKey, ts: ts ?? Date.UTC(2026, 11, 18, 8, 0, 0) });

describe("words and signatures", () => {
  it("the reply word matches with quotes, punctuation and spaces, as a whole word only", () => {
    expect(normalizeWord("״תוכנית!!״")).toBe("תוכנית");
    expect(matchesKeyword("  \"תוכנית\" ", "תוכנית")).toBe(true);
    expect(matchesKeyword("רוצה תוכנית בבקשה", "תוכנית")).toBe(true);
    expect(matchesKeyword("תוכניתי", "תוכנית")).toBe(false);
    expect(matchesKeyword("מחיר?", "תוכנית")).toBe(false);
    expect(matchesKeyword("תוכנית", "")).toBe(false);
  });

  it("a webhook counts only with Meta's signature over the exact body", async () => {
    const body = JSON.stringify({ entry: [] });
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("app-secret"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(await verifySignature(body, `sha256=${mac}`, "app-secret")).toBe(true);
    expect(await verifySignature(body + " ", `sha256=${mac}`, "app-secret")).toBe(false);
    expect(await verifySignature(body, `sha256=${mac}`, "other")).toBe(false);
    expect(await verifySignature(body, null, "app-secret")).toBe(false);
    expect(await verifySignature(body, `sha256=${mac}`, "")).toBe(false);
  });

  it("reads comments from a webhook body and ignores everything else", () => {
    const body = { object: "instagram", entry: [{ time: 1_800_000_000, changes: [
      { field: "comments", value: { id: "c1", text: "תוכנית", from: { id: "u1", username: "coach" }, media: { id: "777" } } },
      { field: "mentions", value: { id: "c2" } },
      { field: "comments", value: { id: "bad id!", text: "x", from: { id: "u2" }, media: { id: "777" } } },
    ] }] };
    const cs = commentsOf(body, 0);
    expect(cs).toEqual([{ id: "c1", text: "תוכנית", fromId: "u1", username: "coach", mediaKey: "777", ts: 1_800_000_000_000 }]);
    expect(commentsOf("nonsense", 0)).toEqual([]);
  });
});

describe("carousel post", () => {
  it("takes 2-10 JPEG slides and opens one approval bound to them; nothing is published before it", async () => {
    const t = await org();
    await expect(t.social.putMedia(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]))).rejects.toMatchObject({ code: "jpeg_only" });
    await expect(t.social.putMedia(jpeg(0, 1_300_000))).rejects.toMatchObject({ code: "bad_media_size" });
    const a = await t.social.putMedia(jpeg(1)), b = await t.social.putMedia(jpeg(2));
    expect(t.social.getMedia(a.id)?.slice(0, 3)).toEqual(new Uint8Array([0xff, 0xd8, 0xff]));
    expect(t.social.getMedia("nope")).toBeUndefined();
    await expect(t.social.createCarousel({ media: [a.id] })).rejects.toMatchObject({ code: "bad_slides" });
    await expect(t.social.createCarousel({ media: [a.id, a.id] })).rejects.toMatchObject({ code: "bad_slides" });
    await expect(t.social.createCarousel({ media: [a.id, "m" + "0".repeat(32)] })).rejects.toMatchObject({ code: "media_not_found" });

    const { output, approvalId } = await t.social.createCarousel({ media: [a.id, b.id], caption: "כיתוב", keyword: "״תוכנית״" });
    expect(output.status).toBe("waiting");
    const ap = t.core.approvals.get(approvalId)!;
    expect(ap.details.action).toBe("social.publish");
    expect(t.social.imagesOf(ap.details.data)).toEqual([a.id, b.id]);
    expect((ap.details.data as { keyword: string }).keyword).toBe("תוכנית");
    expect(t.mocks.social.calls).toHaveLength(0);
    // A slide belongs to one post.
    await expect(t.social.createCarousel({ media: [a.id, b.id], caption: "אחר" })).rejects.toMatchObject({ code: "media_used" });
  });

  it("after approval it is published once (simulation here) and its reply word turns on", async () => {
    const t = await org();
    const { r, output, mediaKey } = await publishedPost(t);
    expect(r).toBe("published");
    expect(t.mocks.social.calls).toHaveLength(1);
    expect(t.mocks.social.calls[0]!.params).toMatchObject({ format: "carousel", caption: "כיתוב", keyword: "תוכנית" });
    expect(t.social.posts()).toEqual([expect.objectContaining({ mediaKey, outputId: output.id, keyword: "תוכנית" })]);
  });

  it("a rejected post publishes nothing, is not reopened as is, and frees its slides for a changed post", async () => {
    const t = await org();
    const ids = [(await t.social.putMedia(jpeg(1))).id, (await t.social.putMedia(jpeg(2))).id];
    const { approvalId } = await t.social.createCarousel({ media: ids });
    t.core.approvals.decide(t.owner(), approvalId, "reject");
    expect(await t.work.afterDecision(approvalId, "reject", { rejected: (o) => t.social.onRejected(o.id) })).toBe("rejected");
    expect(t.mocks.social.calls).toHaveLength(0);
    await expect(t.social.createCarousel({ media: ids })).rejects.toMatchObject({ code: "publish_not_requested" });
    await expect(t.social.createCarousel({ media: ids, caption: "כיתוב חדש" })).resolves.toBeTruthy();
  });

  it("slides are deleted: unused after 2 days, published ones 7 days after publishing", async () => {
    const t = await org();
    const lone = await t.social.putMedia(jpeg(9));
    const { ids } = await publishedPost(t);
    t.clock.advance(3 * 24 * HOUR);
    t.social.purge();
    expect(t.social.getMedia(lone.id)).toBeUndefined();
    expect(t.social.getMedia(ids[0]!)).toBeDefined();
    t.clock.advance(5 * 24 * HOUR);
    t.social.purge();
    expect(t.social.getMedia(ids[0]!)).toBeUndefined();
  });
});

describe("automatic private reply", () => {
  it("is off until the owner writes the text and turns it on", async () => {
    const t = await org();
    const { mediaKey } = await publishedPost(t);
    expect(await t.social.handleComment(comment("1", "תוכנית", mediaKey))).toBe("off");
    expect(() => t.social.setSettings({ enabled: true })).toThrow();
    expect(() => t.social.setSettings({ cap: 51 })).toThrow();
    const s = t.social.setSettings({ enabled: true, message: "היי, תודה שהגבת!" });
    expect(s.approvedAt).toBe(t.clock.now());
  });

  it("one reply per person per post, only for the word, only on marked posts, within 7 days", async () => {
    const t = await org({ own: "me" });
    const { mediaKey } = await publishedPost(t);
    t.social.setSettings({ enabled: true, message: "היי, תודה שהגבת!" });
    const now = t.clock.now();
    expect(await t.social.handleComment(comment("1", "תוכנית!", mediaKey, "dana", now))).toBe("sent");
    expect(await t.social.handleComment(comment("1", "תוכנית!", mediaKey, "dana", now))).toBe("seen");
    expect(await t.social.handleComment(comment("2", "תוכנית שוב", mediaKey, "dana", now))).toBe("already");
    expect(await t.social.handleComment(comment("3", "מחיר?", mediaKey, "or", now))).toBe("other_word");
    expect(await t.social.handleComment(comment("4", "תוכנית", "other_post", "or", now))).toBe("not_marked");
    expect(await t.social.handleComment(comment("5", "תוכנית", mediaKey, "me", now))).toBe("own_comment");
    expect(await t.social.handleComment(comment("6", "תוכנית", mediaKey, "yoni", now - 8 * 24 * HOUR))).toBe("too_old");
    const replies = t.mocks.social.calls.filter((c: ActionRequest) => c.action === "social.private_reply");
    expect(replies).toHaveLength(1);
    expect(replies[0]!.params).toEqual({ comment_id: "1", message: "היי, תודה שהגבת!" });
    expect(t.social.log().map((l) => l.result).sort()).toEqual(["already", "sent", "too_old"]);
    expect(t.social.sentToday()).toBe(1);
  });

  it("stops at the owner's daily cap and says so once", async () => {
    const t = await org();
    const { mediaKey } = await publishedPost(t);
    t.social.setSettings({ enabled: true, message: "היי", cap: 2 });
    const now = t.clock.now();
    const results = [];
    for (let i = 1; i <= 4; i++) results.push(await t.social.handleComment(comment(String(i), "תוכנית", mediaKey, `p${i}`, now)));
    expect(results).toEqual(["sent", "sent", "cap", "cap"]);
    expect(t.core.alerts.list(20).filter((a) => a.kind === "reply_cap")).toHaveLength(1);
  });

  it("goes through the gate: the kill switch and a paused agent stop it", async () => {
    const t = await org();
    const { mediaKey } = await publishedPost(t);
    t.social.setSettings({ enabled: true, message: "היי" });
    await t.core.control.engage(t.owner(), "בדיקה");
    expect(await t.social.handleComment(comment("1", "תוכנית", mediaKey, "a", t.clock.now()))).toBe("blocked:kill_switch");
    await t.core.control.release(t.owner());
    await t.core.agents.setMode(t.owner(), "marketing_manager", "paused");
    expect(await t.social.handleComment(comment("2", "תוכנית", mediaKey, "b", t.clock.now()))).toBe("blocked:agent_paused");
    expect(t.mocks.social.calls.filter((c: ActionRequest) => c.action === "social.private_reply")).toHaveLength(0);
  });

  it("is a standing, bounded permission of the marketing manager, offered to existing organizations as an update", async () => {
    const rule = PILOT_POLICIES.marketing_manager!.rules.find((r) => r.action === "social.private_reply");
    expect(rule).toEqual({ action: "social.private_reply", decision: "preapproved", constraints: { targets: ["instagram"], maxPerDay: 50 } });
    expect(validatePolicy(PILOT_POLICIES.marketing_manager!)).toEqual([]);
    const t = await org();
    expect(orgUpdateAvailable(t.core)).toBe(false);
    // An organization from before this version: same structure, older policy.
    const old = { ...PILOT_POLICIES.marketing_manager!, rules: PILOT_POLICIES.marketing_manager!.rules.filter((r) => r.action !== "social.private_reply") };
    const a = t.core.agents.get("marketing_manager")!;
    const ap = await t.core.agents.requestChange(t.owner(), { type: "policy", agentId: a.id, baseVersion: t.core.agents.current(a).version, policy: old, reason: "גרסה קודמת" });
    t.core.approvals.decide(t.owner(), ap.id, "approve");
    await t.core.agents.applyChange(t.owner(), ap.id, ap.details.data as never);
    expect(orgUpdateAvailable(t.core)).toBe(true);
  });
});

describe("instagram adapter: carousel and private reply", () => {
  const TOKEN = "test-token-not-real";
  const UID = "17841400000000000";
  function fake() {
    const calls: { method: string; path: string; body: URLSearchParams }[] = [];
    let n = 0;
    const f = (async (url: string, init: RequestInit) => {
      const u = new URL(url);
      calls.push({ method: String(init.method), path: u.pathname, body: new URLSearchParams(String(init.body ?? "")) });
      if (u.pathname === `/${UID}/media`) return Response.json({ id: `c${++n}` });
      if (/^\/c\d+$/.test(u.pathname)) return Response.json({ status_code: "FINISHED" });
      if (u.pathname === `/${UID}/media_publish`) return Response.json({ id: "post1" });
      if (u.pathname === `/${UID}/messages`) return Response.json({ recipient_id: "x", message_id: "mid1" });
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;
    return { calls, ig: (mediaBase?: string) => new InstagramAdapter({ accessToken: TOKEN, userId: UID, fetch: f, sleep: async () => {}, maxChecks: 3, mediaBase }) };
  }
  const id = (n: number) => "m" + String(n).repeat(32);
  const r = (action: string, params: Record<string, unknown>): ActionRequest => ({ taskId: "t", agentId: "marketing_manager", action, target: "instagram", params, space: "business", estimatedCost: 0, idempotencyKey: "k" });

  it("publishes a carousel: one container per slide from this server, then the carousel, then publish", async () => {
    const { calls, ig } = fake();
    const out = await ig("https://control.example.com").execute(r("social.publish", { format: "carousel", images: [{ id: id(1) }, { id: id(2) }], caption: "כיתוב" }), { simulated: false });
    expect(out.output).toMatchObject({ published: true, mediaId: "post1" });
    const posts = calls.filter((c) => c.method === "POST");
    expect(posts[0]!.body.get("image_url")).toBe(`https://control.example.com/media/${id(1)}.jpg`);
    expect(posts[0]!.body.get("is_carousel_item")).toBe("true");
    expect(posts[2]!.body.get("media_type")).toBe("CAROUSEL");
    expect(posts[2]!.body.get("children")).toBe("c1,c2");
    expect(posts[2]!.body.get("caption")).toBe("כיתוב");
    expect(posts[3]!.path).toBe(`/${UID}/media_publish`);
  });

  it("refuses a carousel without a public https address or with the wrong number of slides, before calling Instagram", async () => {
    const { calls, ig } = fake();
    const two = { format: "carousel", images: [{ id: id(1) }, { id: id(2) }] };
    await expect(ig().execute(r("social.publish", two), { simulated: false })).rejects.toMatchObject({ kind: "permanent" });
    await expect(ig("http://x.com").execute(r("social.publish", two), { simulated: false })).rejects.toMatchObject({ kind: "permanent" });
    await expect(ig("https://x.com").execute(r("social.publish", { format: "carousel", images: [{ id: id(1) }] }), { simulated: false })).rejects.toMatchObject({ kind: "permanent" });
    expect(calls).toHaveLength(0);
  });

  it("sends one private reply by comment id; a network failure is 'unknown', never resent", async () => {
    const { calls, ig } = fake();
    const out = await ig().execute(r("social.private_reply", { comment_id: "17900000", message: "היי" }), { simulated: false });
    expect(out.output).toMatchObject({ sent: true, messageId: "mid1" });
    expect(calls[0]!.path).toBe(`/${UID}/messages`);
    expect(JSON.parse(calls[0]!.body.get("recipient")!)).toEqual({ comment_id: "17900000" });
    expect(JSON.parse(calls[0]!.body.get("message")!)).toEqual({ text: "היי" });
    const broken = new InstagramAdapter({ accessToken: TOKEN, userId: UID, fetch: (async () => { throw new TypeError("reset"); }) as unknown as typeof fetch });
    const e = await broken.execute(r("social.private_reply", { comment_id: "1", message: "היי" }), { simulated: false }).catch((x) => x);
    expect(e).toBeInstanceOf(AdapterError);
    expect(e.kind).toBe("unknown");
  });
});
