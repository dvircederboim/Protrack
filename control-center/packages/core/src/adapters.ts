// Adapters perform actions. Each action prefix ("social", "model", ...) has a mock and,
// only in production, a live adapter. Outside "prod" a live adapter cannot even be
// registered, so a test or staging environment is structurally unable to publish,
// pay, message or change production (§15.6, AT-26).

import { prefixOf } from "./policy";
import { Forbidden, type ActionRequest, type Env } from "./types";

export interface AdapterContext {
  simulated: boolean;
}

export interface AdapterResult {
  output: unknown;
  /** Actual cost. Mocks report 0. */
  actualCost?: number;
}

export interface Adapter {
  name: string;
  live: boolean;
  /** Leaves the system (publish, message, pay, call a provider). Unclear failures become "unknown". */
  external: boolean;
  execute(req: ActionRequest, ctx: AdapterContext): Promise<AdapterResult>;
}

/**
 * transient: definitely not performed (e.g. refused before acceptance), safe to retry.
 * permanent: definitely not performed, do not retry.
 * unknown: may or may not have happened. Never retried automatically.
 */
export class AdapterError extends Error {
  constructor(public kind: "transient" | "permanent" | "unknown", message: string) {
    super(message);
    this.name = "AdapterError";
  }
}

export class AdapterRegistry {
  private mocks = new Map<string, Adapter>();
  private lives = new Map<string, Adapter>();

  constructor(public readonly env: Env) {}

  register(a: Adapter) {
    if (a.live) {
      if (this.env !== "prod") throw new Forbidden("live_adapter_outside_prod", `לא ניתן לרשום מתאם חי בסביבת ${this.env}`);
      this.lives.set(a.name, a);
    } else {
      this.mocks.set(a.name, a);
    }
  }

  resolve(action: string, simulated: boolean): Adapter | undefined {
    const name = prefixOf(action);
    if (simulated || this.env !== "prod") return this.mocks.get(name);
    return this.lives.get(name);
  }

  liveCount(): number {
    return this.lives.size;
  }
}

/** A recording mock: returns a canned output and remembers every call. */
export class MockAdapter implements Adapter {
  readonly live = false;
  readonly calls: ActionRequest[] = [];
  constructor(
    public name: string,
    public external: boolean,
    private impl: (req: ActionRequest) => Promise<AdapterResult> | AdapterResult = (req) => ({
      output: { mock: true, action: req.action, target: req.target },
      actualCost: 0,
    }),
  ) {}
  async execute(req: ActionRequest): Promise<AdapterResult> {
    this.calls.push(req);
    return this.impl(req);
  }
}
