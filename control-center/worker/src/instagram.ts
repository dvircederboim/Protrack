// The live Instagram adapter: publishes one Reel through the official Instagram API
// (Instagram Login, content publishing). It exists only in production: the registry refuses
// a live adapter anywhere else, and it is registered only when the owner has put the token
// and the account id in the secret store. Nothing here runs in staging or in tests.
//
// Reel (official): 1) create a media container from a public https video URL,
// 2) wait until Instagram finished processing it, 3) publish the container.
// Carousel: one container per slide (is_carousel_item), then a CAROUSEL container with the
// children and the caption, wait, publish. Slides are fetched by Instagram from this server.
// Private reply: one message to the person who commented, by comment id (POST /<id>/messages).
// A failure before step 3 means nothing was published. A failure in step 3 is "unknown":
// the gate never retries it and asks the owner to check the account.

import { AdapterError, type Adapter, type AdapterContext, type AdapterResult } from "../../packages/core/src/adapters";
import type { ActionRequest } from "../../packages/core/src/types";

export interface InstagramConfig {
  accessToken: string;
  userId: string;
  /** Defaults to the official host. Tests pass a fake fetch instead of the network. */
  host?: string;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** How many times to check whether the video finished processing. */
  maxChecks?: number;
  checkEveryMs?: number;
  /** This server's public origin: carousel slides are served from <mediaBase>/media/<id>.jpg. */
  mediaBase?: string;
}

export const CAPTION_MAX = 2200;

export class InstagramAdapter implements Adapter {
  readonly name = "social";
  readonly live = true;
  readonly external = true;
  private host: string;
  private f: typeof fetch;
  private sleep: (ms: number) => Promise<void>;

  constructor(private cfg: InstagramConfig) {
    if (!cfg.accessToken || !/^\d+$/.test(cfg.userId)) throw new Error("instagram: missing token or account id");
    this.host = cfg.host ?? "https://graph.instagram.com";
    this.f = cfg.fetch ?? fetch.bind(globalThis);
    this.sleep = cfg.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  async execute(req: ActionRequest, ctx: AdapterContext): Promise<AdapterResult> {
    if (ctx.simulated) throw new AdapterError("permanent", "instagram: called in simulation");
    if (req.target !== "instagram") throw new AdapterError("permanent", "instagram: only the instagram target");
    if (req.action === "social.private_reply") return this.privateReply(req);
    if (req.action !== "social.publish") throw new AdapterError("permanent", "instagram: unsupported action");
    if (req.params.format === "carousel") return this.carousel(req);
    const videoUrl = String(req.params.video_url ?? "");
    const caption = String(req.params.caption ?? req.params.text ?? "");
    let u: URL;
    try { u = new URL(videoUrl); } catch { throw new AdapterError("permanent", "instagram: no video file link"); }
    if (u.protocol !== "https:" || u.username || u.password) throw new AdapterError("permanent", "instagram: the video link must be a plain https link");
    if (caption.length > CAPTION_MAX) throw new AdapterError("permanent", "instagram: caption too long");

    // 1. container
    const created = await this.call("POST", `/${this.cfg.userId}/media`, { media_type: "REELS", video_url: u.toString(), caption }, "transient");
    const containerId = String(created.id ?? "");
    if (!containerId) throw new AdapterError("permanent", "instagram: no container id");

    // 2. processing, 3. publish
    await this.waitReady(containerId, "video");
    return this.publish(containerId);
  }

  private async carousel(req: ActionRequest): Promise<AdapterResult> {
    const images = Array.isArray(req.params.images) ? (req.params.images as { id?: unknown }[]) : [];
    const caption = String(req.params.caption ?? "");
    if (images.length < 2 || images.length > 10) throw new AdapterError("permanent", "instagram: a carousel needs 2 to 10 slides");
    if (caption.length > CAPTION_MAX) throw new AdapterError("permanent", "instagram: caption too long");
    let base: URL;
    try { base = new URL(this.cfg.mediaBase ?? ""); } catch { throw new AdapterError("permanent", "instagram: no public address for the slides"); }
    if (base.protocol !== "https:") throw new AdapterError("permanent", "instagram: slides must be served over https");
    const children: string[] = [];
    for (const im of images) {
      const id = String(im.id ?? "");
      if (!/^m[0-9a-f]{32}$/.test(id)) throw new AdapterError("permanent", "instagram: bad slide id");
      const c = await this.call("POST", `/${this.cfg.userId}/media`, { image_url: `${base.origin}/media/${id}.jpg`, is_carousel_item: "true" }, "transient");
      const cid = String(c.id ?? "");
      if (!cid) throw new AdapterError("permanent", "instagram: no slide container id");
      children.push(cid);
    }
    for (const cid of children) await this.waitReady(cid, "slide");
    const created = await this.call("POST", `/${this.cfg.userId}/media`, { media_type: "CAROUSEL", children: children.join(","), caption }, "transient");
    const containerId = String(created.id ?? "");
    if (!containerId) throw new AdapterError("permanent", "instagram: no carousel container id");
    await this.waitReady(containerId, "carousel");
    return this.publish(containerId);
  }

  /** One private reply to a commenter. Instagram allows one per comment, within 7 days. */
  private async privateReply(req: ActionRequest): Promise<AdapterResult> {
    const commentId = String(req.params.comment_id ?? "");
    const text = String(req.params.message ?? "");
    if (!/^[\w-]{1,64}$/.test(commentId)) throw new AdapterError("permanent", "instagram: bad comment id");
    if (!text || text.length > 1000) throw new AdapterError("permanent", "instagram: bad message");
    // Once the request is out, a failure may or may not have delivered it: never resend blindly.
    const r = await this.call("POST", `/${this.cfg.userId}/messages`, { recipient: JSON.stringify({ comment_id: commentId }), message: JSON.stringify({ text }) }, "unknown");
    return { output: { sent: true, messageId: String(r.message_id ?? "") }, actualCost: 0 };
  }

  private async waitReady(containerId: string, what: string) {
    const max = this.cfg.maxChecks ?? 20;
    for (let i = 0; ; i++) {
      const st = await this.call("GET", `/${containerId}`, { fields: "status_code" }, "transient");
      const code = String(st.status_code ?? "");
      if (code === "FINISHED") return;
      if (code === "ERROR" || code === "EXPIRED") throw new AdapterError("permanent", `instagram: ${what} processing ${code.toLowerCase()}`);
      if (i + 1 >= max) throw new AdapterError("transient", `instagram: ${what} still processing, nothing was published`);
      await this.sleep(this.cfg.checkEveryMs ?? 3000);
    }
  }

  /** From here a failure may or may not have published. */
  private async publish(containerId: string): Promise<AdapterResult> {
    const pub = await this.call("POST", `/${this.cfg.userId}/media_publish`, { creation_id: containerId }, "unknown");
    const mediaId = String(pub.id ?? "");
    if (!mediaId) throw new AdapterError("unknown", "instagram: publish returned no media id");
    return { output: { published: true, mediaId, containerId }, actualCost: 0 };
  }

  /** One API call. The token goes in the Authorization header, never in a URL or a log. */
  private async call(method: "GET" | "POST", path: string, params: Record<string, string>, onNetwork: "transient" | "unknown"): Promise<Record<string, unknown>> {
    const url = new URL(this.host + path);
    const init: RequestInit = { method, headers: { authorization: `Bearer ${this.cfg.accessToken}` } };
    if (method === "GET") for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    else init.body = new URLSearchParams(params);
    let res: Response;
    try {
      res = await this.f(url.toString(), init);
    } catch {
      throw new AdapterError(onNetwork, "instagram: network error");
    }
    let body: Record<string, unknown> = {};
    try { body = (await res.json()) as Record<string, unknown>; } catch { /* empty body */ }
    if (res.ok) return body;
    const msg = String((body.error as { message?: string } | undefined)?.message ?? `http ${res.status}`).slice(0, 200);
    // A refusal (4xx) means Instagram did not do it. A server error in the publish step might have.
    if (res.status >= 500 || res.status === 429) throw new AdapterError(onNetwork, `instagram: ${msg}`);
    throw new AdapterError("permanent", `instagram: ${msg}`);
  }
}
