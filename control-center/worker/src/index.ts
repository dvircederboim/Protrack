import { ControlPlane, type Env } from "./control-plane";

export { ControlPlane };

export default {
  // Every request goes to the single control-plane object, which serializes them.
  async fetch(req: Request, env: Env): Promise<Response> {
    return env.CONTROL.get(env.CONTROL.idFromName("main")).fetch(req);
  },
} satisfies ExportedHandler<Env>;
