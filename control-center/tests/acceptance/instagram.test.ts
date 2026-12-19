// The live Instagram adapter, against a fake Instagram (no network). It can only exist in
// production, publishes in three official steps, and never says "maybe" when it knows.

import { describe, expect, it } from "vitest";
import { AdapterError, AdapterRegistry } from "../../packages/core/src/index";
import type { ActionRequest } from "../../packages/core/src/types";
import { InstagramAdapter } from "../../worker/src/instagram";

const TOKEN = "test-token-not-real";
const req = (params: Record<string, unknown>): ActionRequest => ({
  taskId: "t1", agentId: "marketing_manager", action: "social.publish", target: "instagram", params, space: "business", estimatedCost: 0, idempotencyKey: "k1",
});

/** A fake Instagram: records calls, answers by path. */
function fakeIg(opts: { statuses?: string[]; createStatus?: number; publish?: "ok" | "500" | "network" } = {}) {
  const calls: { method: string; url: string; body: string; auth: string }[] = [];
  const statuses = [...(opts.statuses ?? ["IN_PROGRESS", "FINISHED"])];
  const f = (async (url: string, init: RequestInit) => {
    const u = new URL(url);
    calls.push({ method: String(init.method), url, body: String(init.body ?? ""), auth: String((init.headers as Record<string, string>).authorization) });
    if (u.pathname === "/17841400000000000/media") {
      return opts.createStatus ? Response.json({ error: { message: "Invalid video" } }, { status: opts.createStatus }) : Response.json({ id: "c1" });
    }
    if (u.pathname === "/c1") return Response.json({ status_code: statuses.shift() ?? "FINISHED" });
    if (u.pathname === "/17841400000000000/media_publish") {
      if (opts.publish === "network") throw new TypeError("connection reset");
      if (opts.publish === "500") return Response.json({ error: { message: "server" } }, { status: 500 });
      return Response.json({ id: "m1" });
    }
    return new Response("not found", { status: 404 });
  }) as unknown as typeof fetch;
  const ig = new InstagramAdapter({ accessToken: TOKEN, userId: "17841400000000000", fetch: f, sleep: async () => {}, maxChecks: 5 });
  return { ig, calls };
}
const ok = { video_url: "https://cdn.example.com/v.mp4", caption: "כיתוב לפוסט" };

describe("instagram adapter (live, production only)", () => {
  it("cannot even be registered outside production", () => {
    const { ig } = fakeIg();
    for (const env of ["dev", "test", "staging"] as const) expect(() => new AdapterRegistry(env).register(ig)).toThrow();
    expect(() => new AdapterRegistry("prod").register(ig)).not.toThrow();
  });

  it("publishes a Reel in three official steps; the token stays in the header", async () => {
    const { ig, calls } = fakeIg();
    const r = await ig.execute(req(ok), { simulated: false });
    expect(r.output).toMatchObject({ published: true, mediaId: "m1" });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /17841400000000000/media", "GET /c1", "GET /c1", "POST /17841400000000000/media_publish",
    ]);
    expect(new URLSearchParams(calls[0]!.body).get("media_type")).toBe("REELS");
    expect(calls.every((c) => c.auth === `Bearer ${TOKEN}` && !c.url.includes(TOKEN) && !c.body.includes(TOKEN))).toBe(true);
  });

  it("refuses before calling Instagram: simulation, no video, http link, long caption", async () => {
    const { ig, calls } = fakeIg();
    await expect(ig.execute(req(ok), { simulated: true })).rejects.toThrow();
    await expect(ig.execute(req({ caption: "x" }), { simulated: false })).rejects.toThrow();
    await expect(ig.execute(req({ ...ok, video_url: "http://x.com/v.mp4" }), { simulated: false })).rejects.toThrow();
    await expect(ig.execute(req({ ...ok, caption: "א".repeat(2201) }), { simulated: false })).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  it("a refused or failed video is 'not published', never 'maybe'", async () => {
    const bad = fakeIg({ createStatus: 400 });
    await expect(bad.ig.execute(req(ok), { simulated: false })).rejects.toMatchObject({ kind: "permanent" });
    const err = fakeIg({ statuses: ["ERROR"] });
    await expect(err.ig.execute(req(ok), { simulated: false })).rejects.toMatchObject({ kind: "permanent" });
    const slow = fakeIg({ statuses: Array(10).fill("IN_PROGRESS") });
    await expect(slow.ig.execute(req(ok), { simulated: false })).rejects.toMatchObject({ kind: "transient" });
    expect(slow.calls.some((c) => c.url.includes("media_publish"))).toBe(false);
  });

  it("a failure in the publish step is 'unknown': the owner checks, nothing retries", async () => {
    for (const publish of ["500", "network"] as const) {
      const { ig } = fakeIg({ publish });
      const e = await ig.execute(req(ok), { simulated: false }).catch((x) => x);
      expect(e).toBeInstanceOf(AdapterError);
      expect(e.kind).toBe("unknown");
    }
  });
});
