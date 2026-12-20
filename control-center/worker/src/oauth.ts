// OAuth 2.1 for external assistants (MCP clients such as Meta Muse, Claude, ChatGPT).
// - Dynamic client registration is open, but registering grants nothing.
// - Authorization needs the OWNER: signed in, with a fresh passkey step-up.
// - Public clients only, PKCE S256 required. Only hashes of codes and tokens are stored.
// - Tokens are revocable from the HUD; revocation takes effect on the next request.

import { sha256Hex } from "../../packages/core/src/hash";
import type { Sql } from "../../packages/core/src/sql";

export const OAUTH_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS oauth_clients (client_id TEXT PRIMARY KEY, name TEXT NOT NULL, redirect_uris TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS oauth_codes (code_hash TEXT PRIMARY KEY, client_id TEXT NOT NULL, redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS oauth_pending (id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, code TEXT NOT NULL, client_id TEXT NOT NULL, params TEXT NOT NULL, status TEXT NOT NULL, redirect TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS oauth_events (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, kind TEXT NOT NULL, detail TEXT)`,
  `CREATE TABLE IF NOT EXISTS oauth_tokens (token_hash TEXT PRIMARY KEY, kind TEXT NOT NULL, client_id TEXT NOT NULL, expires_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, last_used INTEGER)`,
];

/** Development values (operational decision D-12). */
export const OAUTH_TTL = { codeMs: 5 * 60_000, accessMs: 60 * 60_000, refreshMs: 30 * 24 * 3_600_000, personalKeyMs: 90 * 24 * 3_600_000, pendingMs: 10 * 60_000, maxPending: 5, maxClients: 50 };

export class OAuthError extends Error {
  constructor(public status: number, public error: string, public description: string) {
    super(description);
  }
}

function rand(bytes = 32): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function s256(verifier: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  return btoa(String.fromCharCode(...d)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function validRedirect(u: string): boolean {
  try {
    const x = new URL(u);
    if (x.hash) return false;
    return x.protocol === "https:" || (x.protocol === "http:" && (x.hostname === "localhost" || x.hostname === "127.0.0.1"));
  } catch {
    return false;
  }
}

export interface AuthorizeRequest {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state?: string;
}

export interface AssistantInfo {
  clientId: string;
  name: string;
  createdAt: number;
  lastUsed: number | null;
  activeTokens: number;
}

export class OAuth {
  constructor(private sql: Sql, private now: () => number) {
    for (const s of OAUTH_SCHEMA) sql.exec(s);
  }

  metadata(origin: string) {
    return {
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/oauth/token`,
      registration_endpoint: `${origin}/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: ["control"],
    };
  }

  register(body: { client_name?: unknown; redirect_uris?: unknown }) {
    const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map(String) : [];
    if (!uris.length || uris.length > 10 || !uris.every(validRedirect)) throw new OAuthError(400, "invalid_redirect_uri", "redirect_uris must be https (or localhost) URLs");
    const name = String(body.client_name ?? "עוזר חיצוני").slice(0, 80);
    const count = Number(this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM oauth_clients")[0]?.n ?? 0);
    if (count >= OAUTH_TTL.maxClients) throw new OAuthError(400, "invalid_client_metadata", "too many registered clients");
    const clientId = "cl_" + rand(12);
    this.sql.exec("INSERT INTO oauth_clients (client_id, name, redirect_uris, created_at) VALUES (?,?,?,?)", clientId, name, JSON.stringify(uris), this.now());
    return {
      client_id: clientId,
      client_name: name,
      redirect_uris: uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      client_id_issued_at: Math.floor(this.now() / 1000),
    };
  }

  client(clientId: string): { name: string; redirectUris: string[] } | undefined {
    const r = this.sql.exec<{ name: string; redirect_uris: string }>("SELECT name, redirect_uris FROM oauth_clients WHERE client_id = ?", clientId)[0];
    return r ? { name: String(r.name), redirectUris: JSON.parse(String(r.redirect_uris)) } : undefined;
  }

  /** Validates an /authorize request. Throws before anything is shown for a bad client or redirect. */
  parseAuthorize(p: URLSearchParams | Record<string, string | undefined>): AuthorizeRequest & { clientName: string } {
    const g = (k: string) => (p instanceof URLSearchParams ? p.get(k) ?? undefined : p[k]);
    const clientId = g("client_id") ?? "";
    const redirectUri = g("redirect_uri") ?? "";
    const c = this.client(clientId);
    if (!c) throw new OAuthError(400, "invalid_client", "unknown client");
    if (!c.redirectUris.includes(redirectUri)) throw new OAuthError(400, "invalid_request", "redirect_uri not registered");
    if (g("response_type") !== "code") throw new OAuthError(400, "unsupported_response_type", "response_type must be code");
    const codeChallenge = g("code_challenge") ?? "";
    if (g("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) throw new OAuthError(400, "invalid_request", "PKCE S256 required");
    return { clientId, redirectUri, codeChallenge, state: g("state"), clientName: c.name };
  }

  /** Called only after the owner approved with a fresh passkey. Returns the redirect URL. */
  async approve(req: AuthorizeRequest): Promise<string> {
    const code = rand(32);
    this.sql.exec("INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, challenge, expires_at) VALUES (?,?,?,?,?)", await sha256Hex(code), req.clientId, req.redirectUri, req.codeChallenge, this.now() + OAUTH_TTL.codeMs);
    const u = new URL(req.redirectUri);
    u.searchParams.set("code", code);
    if (req.state) u.searchParams.set("state", req.state);
    return u.toString();
  }

  deny(req: AuthorizeRequest): string {
    const u = new URL(req.redirectUri);
    u.searchParams.set("error", "access_denied");
    if (req.state) u.searchParams.set("state", req.state);
    return u.toString();
  }

  private async issue(clientId: string) {
    const access = rand(32);
    const refresh = rand(32);
    const now = this.now();
    this.sql.exec("INSERT INTO oauth_tokens (token_hash, kind, client_id, expires_at, created_at) VALUES (?, 'access', ?, ?, ?)", await sha256Hex(access), clientId, now + OAUTH_TTL.accessMs, now);
    this.sql.exec("INSERT INTO oauth_tokens (token_hash, kind, client_id, expires_at, created_at) VALUES (?, 'refresh', ?, ?, ?)", await sha256Hex(refresh), clientId, now + OAUTH_TTL.refreshMs, now);
    return { access_token: access, token_type: "Bearer", expires_in: Math.floor(OAUTH_TTL.accessMs / 1000), refresh_token: refresh, scope: "control" };
  }

  async token(form: URLSearchParams) {
    const grant = form.get("grant_type");
    if (grant === "authorization_code") {
      const code = form.get("code") ?? "";
      const row = this.sql.exec<{ client_id: string; redirect_uri: string; challenge: string; expires_at: number }>(
        "DELETE FROM oauth_codes WHERE code_hash = ? RETURNING client_id, redirect_uri, challenge, expires_at",
        await sha256Hex(code),
      )[0];
      if (!row || Number(row.expires_at) < this.now()) throw new OAuthError(400, "invalid_grant", "code invalid or expired");
      if (form.get("client_id") !== row.client_id) throw new OAuthError(400, "invalid_grant", "client mismatch");
      if (form.get("redirect_uri") !== row.redirect_uri) throw new OAuthError(400, "invalid_grant", "redirect_uri mismatch");
      if ((await s256(form.get("code_verifier") ?? "")) !== row.challenge) throw new OAuthError(400, "invalid_grant", "PKCE verification failed");
      return this.issue(String(row.client_id));
    }
    if (grant === "refresh_token") {
      const h = await sha256Hex(form.get("refresh_token") ?? "");
      const row = this.sql.exec<{ client_id: string; expires_at: number }>(
        "UPDATE oauth_tokens SET revoked = 1 WHERE token_hash = ? AND kind = 'refresh' AND revoked = 0 RETURNING client_id, expires_at",
        h,
      )[0];
      if (!row || Number(row.expires_at) < this.now()) throw new OAuthError(400, "invalid_grant", "refresh token invalid or expired");
      if (form.get("client_id") && form.get("client_id") !== row.client_id) throw new OAuthError(400, "invalid_grant", "client mismatch");
      return this.issue(String(row.client_id));
    }
    throw new OAuthError(400, "unsupported_grant_type", "unsupported grant_type");
  }

  /** Returns the client of a valid access token, or undefined. */
  async verify(bearer: string | null): Promise<{ clientId: string; name: string } | undefined> {
    const m = bearer?.match(/^Bearer\s+(.+)$/i);
    if (!m) return undefined;
    const h = await sha256Hex(m[1]!.trim());
    const r = this.sql.exec<{ client_id: string; expires_at: number }>("SELECT client_id, expires_at FROM oauth_tokens WHERE token_hash = ? AND kind = 'access' AND revoked = 0", h)[0];
    if (!r || Number(r.expires_at) < this.now()) return undefined;
    this.sql.exec("UPDATE oauth_tokens SET last_used = ? WHERE token_hash = ?", this.now(), h);
    const c = this.client(String(r.client_id));
    return { clientId: String(r.client_id), name: c?.name ?? "עוזר חיצוני" };
  }

  /** Assistants that hold at least one unrevoked, unexpired token. */
  connected(): AssistantInfo[] {
    return this.sql
      .exec<{ client_id: string; name: string; created_at: number; last_used: number | null; n: number }>(
        "SELECT c.client_id, c.name, c.created_at, MAX(t.last_used) AS last_used, COUNT(t.token_hash) AS n FROM oauth_clients c JOIN oauth_tokens t ON t.client_id = c.client_id AND t.revoked = 0 AND t.expires_at > ? GROUP BY c.client_id ORDER BY c.created_at",
        this.now(),
      )
      .map((r) => ({ clientId: String(r.client_id), name: String(r.name), createdAt: Number(r.created_at), lastUsed: r.last_used === null ? null : Number(r.last_used), activeTokens: Number(r.n) }));
  }

  /** Connection attempts, for diagnosing a client that fails to connect. Keeps the last 100. */
  log(kind: string, detail?: string) {
    this.sql.exec("INSERT INTO oauth_events (at, kind, detail) VALUES (?,?,?)", this.now(), kind, detail ? detail.slice(0, 300) : null);
    this.sql.exec("DELETE FROM oauth_events WHERE id <= (SELECT MAX(id) - 100 FROM oauth_events)");
  }

  events(limit = 10): { at: number; kind: string; detail: string | null }[] {
    return this.sql.exec<{ at: number; kind: string; detail: string | null }>("SELECT at, kind, detail FROM oauth_events ORDER BY id DESC LIMIT ?", limit).map((r) => ({ at: Number(r.at), kind: String(r.kind), detail: r.detail === null ? null : String(r.detail) }));
  }

  /** A personal key for an assistant that cannot do the OAuth login. Shown once; revocable like any token. */
  async personalKey(name: string): Promise<{ key: string; clientId: string; expiresAt: number }> {
    const clientId = "pk_" + rand(12);
    const now = this.now();
    this.sql.exec("INSERT INTO oauth_clients (client_id, name, redirect_uris, created_at) VALUES (?,?, '[]', ?)", clientId, name.slice(0, 80) || "מפתח אישי", now);
    const key = "pcc_" + rand(32);
    const expiresAt = now + OAUTH_TTL.personalKeyMs;
    this.sql.exec("INSERT INTO oauth_tokens (token_hash, kind, client_id, expires_at, created_at) VALUES (?, 'access', ?, ?, ?)", await sha256Hex(key), clientId, expiresAt, now);
    return { key, clientId, expiresAt };
  }

  // ---------- approve from the control center (for in-app browsers without passkeys) ----------

  /** The consent page asks the owner to approve from the HUD. Returns a code to show and a secret to poll with. */
  async createPending(params: Record<string, string>): Promise<{ id: string; secret: string; code: string; expiresAt: number }> {
    const ar = this.parseAuthorize(params);
    const now = this.now();
    this.sql.exec("UPDATE oauth_pending SET status = 'expired' WHERE status = 'pending' AND expires_at <= ?", now);
    const open = Number(this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM oauth_pending WHERE status = 'pending'")[0]?.n ?? 0);
    if (open >= OAUTH_TTL.maxPending) throw new OAuthError(429, "slow_down", "too many pending requests");
    const id = "pr_" + rand(9);
    const secret = rand(24);
    const n = new Uint32Array(1);
    crypto.getRandomValues(n);
    const code = String(n[0]! % 1_000_000).padStart(6, "0");
    const expiresAt = now + OAUTH_TTL.pendingMs;
    const keep = { client_id: ar.clientId, redirect_uri: ar.redirectUri, code_challenge: ar.codeChallenge, code_challenge_method: "S256", response_type: "code", state: ar.state ?? "" };
    this.sql.exec("INSERT INTO oauth_pending (id, secret_hash, code, client_id, params, status, created_at, expires_at) VALUES (?,?,?,?,?, 'pending', ?, ?)", id, await sha256Hex(secret), code, ar.clientId, JSON.stringify(keep), now, expiresAt);
    return { id, secret, code, expiresAt };
  }

  /** Polled by the consent page. Only the holder of the secret learns the redirect (which carries the code). */
  async pendingStatus(id: string, secret: string): Promise<{ status: string; redirect?: string }> {
    const r = this.sql.exec<{ secret_hash: string; status: string; redirect: string | null; expires_at: number }>("SELECT secret_hash, status, redirect, expires_at FROM oauth_pending WHERE id = ?", id)[0];
    if (!r || r.secret_hash !== (await sha256Hex(secret))) throw new OAuthError(404, "not_found", "unknown request");
    if (r.status === "pending" && Number(r.expires_at) <= this.now()) return { status: "expired" };
    if (r.status === "approved" || r.status === "denied") {
      this.sql.exec("UPDATE oauth_pending SET status = 'done', redirect = NULL WHERE id = ?", id);
      return { status: r.status, redirect: r.redirect ?? undefined };
    }
    return { status: r.status };
  }

  listPending(): { id: string; code: string; clientName: string; createdAt: number; expiresAt: number }[] {
    return this.sql
      .exec<{ id: string; code: string; client_id: string; created_at: number; expires_at: number }>("SELECT id, code, client_id, created_at, expires_at FROM oauth_pending WHERE status = 'pending' AND expires_at > ? ORDER BY created_at", this.now())
      .map((r) => ({ id: String(r.id), code: String(r.code), clientName: this.client(String(r.client_id))?.name ?? "עוזר חיצוני", createdAt: Number(r.created_at), expiresAt: Number(r.expires_at) }));
  }

  /** Owner decision from the HUD (the caller checks the passkey step-up for approval). */
  async decidePending(id: string, approve: boolean): Promise<{ clientId: string; clientName: string }> {
    const r = this.sql.exec<{ params: string; expires_at: number }>("SELECT params, expires_at FROM oauth_pending WHERE id = ? AND status = 'pending'", id)[0];
    if (!r || Number(r.expires_at) <= this.now()) throw new OAuthError(404, "not_found", "הבקשה לא קיימת או שפג תוקפה");
    const ar = this.parseAuthorize(JSON.parse(String(r.params)));
    const redirect = approve ? await this.approve(ar) : this.deny(ar);
    const done = this.sql.exec("UPDATE oauth_pending SET status = ?, redirect = ? WHERE id = ? AND status = 'pending' RETURNING id", approve ? "approved" : "denied", redirect, id);
    if (!done.length) throw new OAuthError(409, "conflict", "הבקשה כבר טופלה");
    return { clientId: ar.clientId, clientName: ar.clientName };
  }

  revoke(clientId: string): number {
    return this.sql.exec("UPDATE oauth_tokens SET revoked = 1 WHERE client_id = ? AND revoked = 0 RETURNING token_hash", clientId).length;
  }

  revokeAll(): number {
    return this.sql.exec("UPDATE oauth_tokens SET revoked = 1 WHERE revoked = 0 RETURNING token_hash").length;
  }
}
