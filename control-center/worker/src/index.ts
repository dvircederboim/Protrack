import { ControlPlane, type Env } from "./control-plane";

export { ControlPlane };

export default {
  // API, auth and the basic page go to the single control-plane object, which
  // serializes them. Anything else is a static file of the HUD (web/).
  async fetch(req: Request, env: Env): Promise<Response> {
    const p = new URL(req.url).pathname;
    if (p.startsWith("/api/") || p.startsWith("/auth/") || p.startsWith("/oauth/") || p.startsWith("/.well-known/") || p === "/mcp" || p === "/basic" || p.startsWith("/media/") || p === "/webhooks/instagram") return env.CONTROL.get(env.CONTROL.idFromName("main")).fetch(req);
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
