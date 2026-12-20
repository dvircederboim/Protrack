// Owner authentication (D-03): passkeys (WebAuthn) + one-time recovery codes.
// - The first passkey can be registered only with the SETUP_TOKEN secret.
// - Sessions are random tokens in an HttpOnly, SameSite=Strict cookie; only their
//   SHA-256 is stored.
// - Sensitive actions need a fresh "step-up": a new passkey assertion.

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { sha256Hex } from "../../packages/core/src/hash";
import type { Sql } from "../../packages/core/src/sql";
import { DEV } from "./dev-config";

export const AUTH_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS owner_credentials (id TEXT PRIMARY KEY, public_key TEXT NOT NULL, counter INTEGER NOT NULL, transports TEXT, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, step_up_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS challenges (purpose TEXT PRIMARY KEY, challenge TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS recovery_codes (code_hash TEXT PRIMARY KEY, used_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS auth_failures (at INTEGER NOT NULL)`,
];

export interface AuthEnv {
  RP_ID: string;
  ORIGIN: string;
  SETUP_TOKEN?: string;
}

export class AuthError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const OWNER_USER_ID = new TextEncoder().encode("protrack-owner");

function randomToken(bytes = 32): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return isoBase64URL.fromBuffer(b);
}

/** Constant-time string comparison. */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export interface Session {
  tokenHash: string;
  stepUpAt?: number;
}

export class Auth {
  constructor(private sql: Sql, private env: AuthEnv, private now: () => number) {
    for (const s of AUTH_SCHEMA) sql.exec(s);
  }

  hasOwner(): boolean {
    return this.sql.exec("SELECT 1 FROM owner_credentials LIMIT 1").length > 0;
  }

  private tooManyFailures() {
    const since = this.now() - 3_600_000;
    this.sql.exec("DELETE FROM auth_failures WHERE at < ?", since);
    const n = Number(this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM auth_failures")[0]?.n ?? 0);
    if (n >= DEV.maxAuthFailuresPerHour) throw new AuthError(429, "too_many_attempts", "יותר מדי ניסיונות. נסה שוב בעוד שעה.");
  }
  private fail(code: string, msg: string): never {
    this.sql.exec("INSERT INTO auth_failures (at) VALUES (?)", this.now());
    throw new AuthError(401, code, msg);
  }

  private putChallenge(purpose: string, challenge: string) {
    this.sql.exec(
      "INSERT INTO challenges (purpose, challenge, expires_at) VALUES (?,?,?) ON CONFLICT(purpose) DO UPDATE SET challenge = excluded.challenge, expires_at = excluded.expires_at",
      purpose,
      challenge,
      this.now() + DEV.challengeTtlMs,
    );
  }
  private takeChallenge(purpose: string): string {
    const r = this.sql.exec<{ challenge: string; expires_at: number }>("DELETE FROM challenges WHERE purpose = ? RETURNING challenge, expires_at", purpose)[0];
    if (!r || Number(r.expires_at) < this.now()) this.fail("challenge_expired", "פג תוקף הבקשה. נסה שוב.");
    return String(r.challenge);
  }

  // ---------- sessions ----------
  async createSession(stepUp: boolean): Promise<string> {
    const token = randomToken();
    const now = this.now();
    this.sql.exec("INSERT INTO sessions (token_hash, created_at, expires_at, step_up_at) VALUES (?,?,?,?)", await sha256Hex(token), now, now + DEV.sessionTtlMs, stepUp ? now : null);
    return token;
  }

  async session(token: string | undefined): Promise<Session | undefined> {
    if (!token) return undefined;
    const h = await sha256Hex(token);
    const r = this.sql.exec<{ expires_at: number; step_up_at: number | null }>("SELECT expires_at, step_up_at FROM sessions WHERE token_hash = ?", h)[0];
    if (!r || Number(r.expires_at) < this.now()) return undefined;
    return { tokenHash: h, stepUpAt: r.step_up_at === null ? undefined : Number(r.step_up_at) };
  }

  logout(s: Session) {
    this.sql.exec("DELETE FROM sessions WHERE token_hash = ?", s.tokenHash);
  }

  // ---------- registration ----------
  async registrationOptions(input: { setupToken?: string; session?: Session }) {
    this.authorizeRegistration(input);
    const creds = this.sql.exec<{ id: string; transports: string | null }>("SELECT id, transports FROM owner_credentials");
    const options = await generateRegistrationOptions({
      rpName: "Protrack · חדר הבקרה",
      rpID: this.env.RP_ID,
      userName: "owner",
      userDisplayName: "הבעלים",
      userID: OWNER_USER_ID,
      attestationType: "none",
      excludeCredentials: creds.map((c) => ({ id: String(c.id), transports: c.transports ? (JSON.parse(String(c.transports)) as AuthenticatorTransport[]) : undefined })),
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    this.putChallenge("register", options.challenge);
    return options;
  }

  private authorizeRegistration(input: { setupToken?: string; session?: Session }) {
    this.tooManyFailures();
    if (!this.hasOwner()) {
      if (!this.env.SETUP_TOKEN) throw new AuthError(500, "setup_token_missing", "לא הוגדר קוד הקמה בשרת.");
      if (!input.setupToken || !safeEqual(input.setupToken, this.env.SETUP_TOKEN)) this.fail("bad_setup_token", "קוד ההקמה שגוי.");
      return;
    }
    // Adding another passkey later needs a fresh step-up.
    const s = input.session;
    if (!s?.stepUpAt || this.now() - s.stepUpAt > DEV.stepUpWindowMs) throw new AuthError(401, "step_up_required", "נדרש אימות מפתח גישה מחדש.");
  }

  async registrationVerify(input: { setupToken?: string; session?: Session; response: RegistrationResponseJSON }) {
    this.authorizeRegistration(input);
    const first = !this.hasOwner();
    const expectedChallenge = this.takeChallenge("register");
    let v;
    try {
      v = await verifyRegistrationResponse({ response: input.response, expectedChallenge, expectedOrigin: this.env.ORIGIN, expectedRPID: this.env.RP_ID, requireUserVerification: true });
    } catch (e) {
      this.fail("registration_failed", "הרישום נכשל: " + (e as Error).message);
    }
    if (!v.verified || !v.registrationInfo) this.fail("registration_failed", "הרישום לא אומת.");
    const c = v.registrationInfo.credential;
    this.sql.exec("INSERT INTO owner_credentials (id, public_key, counter, transports, created_at) VALUES (?,?,?,?,?)", c.id, isoBase64URL.fromBuffer(c.publicKey), c.counter, c.transports ? JSON.stringify(c.transports) : null, this.now());
    let recoveryCodes: string[] | undefined;
    if (first) {
      recoveryCodes = [];
      for (let i = 0; i < 10; i++) {
        const raw = randomToken(9).replace(/[-_]/g, "x").toUpperCase().slice(0, 12);
        const code = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
        recoveryCodes.push(code);
        this.sql.exec("INSERT INTO recovery_codes (code_hash) VALUES (?)", await sha256Hex(code));
      }
    }
    return { recoveryCodes };
  }

  // ---------- login and step-up ----------
  async assertionOptions(purpose: "login" | "stepup") {
    this.tooManyFailures();
    if (!this.hasOwner()) throw new AuthError(400, "no_owner", "עדיין לא נרשם מפתח גישה.");
    const options = await generateAuthenticationOptions({ rpID: this.env.RP_ID, userVerification: "required" });
    this.putChallenge(purpose, options.challenge);
    return options;
  }

  async assertionVerify(purpose: "login" | "stepup", response: AuthenticationResponseJSON) {
    this.tooManyFailures();
    const expectedChallenge = this.takeChallenge(purpose);
    const row = this.sql.exec<{ id: string; public_key: string; counter: number; transports: string | null }>("SELECT * FROM owner_credentials WHERE id = ?", response.id)[0];
    if (!row) this.fail("unknown_credential", "מפתח הגישה לא מוכר.");
    let v;
    try {
      v = await verifyAuthenticationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.env.ORIGIN,
        expectedRPID: this.env.RP_ID,
        requireUserVerification: true,
        credential: {
          id: String(row.id),
          publicKey: isoBase64URL.toBuffer(String(row.public_key)),
          counter: Number(row.counter),
          transports: row.transports ? JSON.parse(String(row.transports)) : undefined,
        },
      });
    } catch (e) {
      this.fail("assertion_failed", "האימות נכשל: " + (e as Error).message);
    }
    if (!v.verified) this.fail("assertion_failed", "האימות נכשל.");
    this.sql.exec("UPDATE owner_credentials SET counter = ? WHERE id = ?", v.authenticationInfo.newCounter, String(row.id));
  }

  markStepUp(s: Session) {
    this.sql.exec("UPDATE sessions SET step_up_at = ? WHERE token_hash = ?", this.now(), s.tokenHash);
  }

  // ---------- recovery ----------
  /** A recovery code opens a session with a fresh step-up, so the owner can add a new passkey. */
  async recover(code: string): Promise<void> {
    this.tooManyFailures();
    const h = await sha256Hex(code.trim().toUpperCase());
    const used = this.sql.exec("UPDATE recovery_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL RETURNING code_hash", this.now(), h);
    if (used.length !== 1) this.fail("bad_recovery_code", "קוד השחזור שגוי או שכבר נוצל.");
  }

  recoveryCodesLeft(): number {
    return Number(this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM recovery_codes WHERE used_at IS NULL")[0]?.n ?? 0);
  }
}
