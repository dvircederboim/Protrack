// The live Instagram adapter: publishes one Reel through the official Instagram API
// (Instagram Login, content publishing). It exists only in production: the registry refuses
// a live adapter anywhere else, and it is registered only when the owner has put the token
// and the account id in the secret store. Nothing here runs in staging or in tests.
//
// Flow (official): 1) create a media container from a public https video URL,
// 2) wait until Instagram finished processing it, 3) publish the container.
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
    if (req.action !== "social.publish" || req.target !== "instagram") throw new AdapterError("permanent", "instagram: only social.publish to instagram");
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

    // 2. processing
    const max = this.cfg.maxChecks ?? 20;
    for (let i = 0; ; i++) {
      const st = await this.call("GET", `/${containerId}`, { fields: "status_code" }, "transient");
      const code = String(st.status_code ?? "");
      if (code === "FINISHED") break;
      if (code === "ERROR" || code === "EXPIRED") throw new AdapterError("permanent", `instagram: video processing ${code.toLowerCase()}`);
      if (i + 1 >= max) throw new AdapterError("transient", "instagram: video still processing, nothing was published");
      await this.sleep(this.cfg.checkEveryMs ?? 3000);
    }

    // 3. publish: from here a failure may or may not have published.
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
