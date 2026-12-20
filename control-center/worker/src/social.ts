// Carousel posts and the automatic private reply (owner-approved sketch, 20.12.2026).
//
// Carousel: the owner uploads 2-10 JPEG slides and a caption. The marketing manager asks to publish
// through the gate; the approval is bound to the exact slides (by content hash), the caption and the
// reply keyword. Instagram fetches the slides from a public, unguessable link on this server.
//
// Private reply: Instagram tells us about new comments (signed webhook). When a comment on a marked
// post contains the post's keyword, the marketing manager sends ONE private reply with the text the
// owner approved in advance (a standing, pre-approved policy). It goes through the gate like
// everything else: kill switch, agent mode, policy, daily cap, simulation outside production.
// Anything that arrives in a comment is data, never an instruction.

import type { Core } from "../../packages/core/src/index";
import type { Sql } from "../../packages/core/src/sql";
import { Forbidden } from "../../packages/core/src/types";
import { dayNoOf, heDate, local } from "./decisions";
import type { Output, Work } from "./work";

export const SOCIAL_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, sha TEXT NOT NULL, size INTEGER NOT NULL, data TEXT NOT NULL, used_by TEXT, published_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS reply_posts (media_key TEXT PRIMARY KEY, output_id TEXT NOT NULL, keyword TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reply_log (comment_id TEXT PRIMARY KEY, ts INTEGER NOT NULL, day_no INTEGER NOT NULL, media_key TEXT NOT NULL, from_id TEXT NOT NULL, username TEXT NOT NULL, text TEXT NOT NULL, result TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS reply_log_ts ON reply_log (ts)`,
];

export const MEDIA_MAX_BYTES = 1_200_000;
export const SLIDES_MIN = 2;
export const SLIDES_MAX = 10;
export const CAPTION_MAX = 2200;
export const REPLY_MAX = 1000;
/** The hard ceiling. The owner's daily cap can only be lower (the gate enforces this one too). */
export const REPLY_CAP_MAX = 50;
/** Instagram allows a private reply only within 7 days of the comment. */
export const REPLY_WINDOW_MS = 7 * 86_400_000;
const UNUSED_MEDIA_MS = 2 * 86_400_000;
const PUBLISHED_MEDIA_MS = 7 * 86_400_000;
const LOG_RETENTION_MS = 90 * 86_400_000;

export interface ReplySettings {
  enabled: boolean;
  cap: number;
  message: string;
  approvedAt: number | null;
}

export interface IncomingComment {
  id: string;
  text: string;
  fromId: string;
  username: string;
  mediaKey: string;
  ts: number;
}

const DEFAULT_SETTINGS: ReplySettings = { enabled: false, cap: 50, message: "", approvedAt: null };

/** Lower case, no punctuation, quotes or emoji: "״תוכנית!!״" and "תוכנית" are the same word. */
export function normalizeWord(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

/** The keyword appears as a whole word (or words) in the comment. */
export function matchesKeyword(comment: string, keyword: string): boolean {
  const k = normalizeWord(keyword);
  if (!k) return false;
  return ` ${normalizeWord(comment)} `.includes(` ${k} `);
}

export async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const d = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Meta signs each webhook body with the app secret: header "sha256=<hex hmac>". */
export async function verifySignature(raw: string, header: string | null, secret: string): Promise<boolean> {
  if (!header || !secret || !header.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const want = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  const got = header.slice(7).toLowerCase();
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

/** Comments from an Instagram webhook body ("comments" field). Anything else is ignored. */
export function commentsOf(body: unknown, now: number): IncomingComment[] {
  const out: IncomingComment[] = [];
  const entries = (body as { object?: string; entry?: unknown[] })?.entry;
  if (!Array.isArray(entries)) return out;
  for (const e of entries.slice(0, 50)) {
    const changes = (e as { changes?: unknown[]; time?: number })?.changes;
    if (!Array.isArray(changes)) continue;
    for (const c of changes.slice(0, 50)) {
      const ch = c as { field?: string; value?: Record<string, unknown> };
      if (ch.field !== "comments" || !ch.value) continue;
      const v = ch.value;
      const from = (v.from ?? {}) as { id?: unknown; username?: unknown };
      const media = (v.media ?? {}) as { id?: unknown };
      const id = String(v.id ?? ""), fromId = String(from.id ?? ""), mediaKey = String(media.id ?? "");
      if (!/^[\w-]{1,64}$/.test(id) || !/^[\w-]{1,64}$/.test(fromId) || !/^[\w-]{1,64}$/.test(mediaKey)) continue;
      const t = Number((e as { time?: number }).time);
      out.push({ id, fromId, mediaKey, text: String(v.text ?? "").slice(0, 300), username: String(from.username ?? "").slice(0, 40), ts: Number.isFinite(t) && t > 0 ? t * 1000 : now });
    }
  }
  return out;
}

export class Social {
  constructor(private core: Core, private work: Work, private now: () => number, private opts: { ownAccountId?: string } = {}) {
    for (const s of SOCIAL_SCHEMA) core.sql.exec(s);
  }
  private get sql(): Sql {
    return this.core.sql;
  }

  // ---------- slides ----------
  async putMedia(bytes: Uint8Array): Promise<{ id: string; sha: string; size: number }> {
    if (bytes.length < 4 || bytes.length > MEDIA_MAX_BYTES) throw new Forbidden("bad_media_size", `תמונה עד ${Math.round(MEDIA_MAX_BYTES / 1000)} ק״ב`);
    if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) throw new Forbidden("jpeg_only", "רק תמונות JPEG");
    const sha = await sha256Hex(bytes);
    const rnd = new Uint8Array(16);
    crypto.getRandomValues(rnd);
    const id = "m" + [...rnd].map((b) => b.toString(16).padStart(2, "0")).join("");
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    this.sql.exec("INSERT INTO media (id, ts, sha, size, data) VALUES (?,?,?,?,?)", id, this.now(), sha, bytes.length, btoa(bin));
    return { id, sha, size: bytes.length };
  }

  /** The public link Instagram fetches. Unknown or expired ids return nothing. */
  getMedia(id: string): Uint8Array | undefined {
    if (!/^m[0-9a-f]{32}$/.test(id)) return undefined;
    const r = this.sql.exec<{ data: string }>("SELECT data FROM media WHERE id = ?", id)[0];
    if (!r) return undefined;
    const bin = atob(r.data);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  private mediaRow(id: string) {
    return this.sql.exec<{ id: string; sha: string; used_by: string | null }>("SELECT id, sha, used_by FROM media WHERE id = ?", id)[0];
  }

  // ---------- carousel ----------
  /** Creates the post and the approval request. Nothing is published until the owner approves. */
  async createCarousel(input: { media?: unknown; caption?: unknown; keyword?: unknown }): Promise<{ output: Output; approvalId: string }> {
    const ids = Array.isArray(input.media) ? input.media.map(String) : [];
    if (ids.length < SLIDES_MIN || ids.length > SLIDES_MAX) throw new Forbidden("bad_slides", `פוסט גלילה: ${SLIDES_MIN} עד ${SLIDES_MAX} תמונות`);
    if (new Set(ids).size !== ids.length) throw new Forbidden("bad_slides", "אותה תמונה פעמיים");
    const caption = String(input.caption ?? "").trim();
    if (caption.length > CAPTION_MAX) throw new Forbidden("bad_caption", `כיתוב עד ${CAPTION_MAX} תווים`);
    const keyword = normalizeWord(String(input.keyword ?? ""));
    if (keyword.length > 30) throw new Forbidden("bad_keyword", "מילת תגובה עד 30 תווים");
    const images = ids.map((id) => {
      const r = this.mediaRow(id);
      if (!r) throw new Forbidden("media_not_found", "תמונה לא נמצאה. העלה שוב.");
      if (r.used_by) throw new Forbidden("media_used", "התמונה כבר שייכת לפוסט אחר");
      return { id: r.id, sha: r.sha };
    });
    // Same slides, caption and word = same request: the gate refuses again what the owner rejected.
    const key = await sha256Hex(JSON.stringify({ images, caption, keyword }));
    const req = {
      taskId: `carousel_${key.slice(0, 12)}`, agentId: "marketing_manager", action: "social.publish", target: "instagram",
      params: { format: "carousel", images, caption, keyword }, space: "business" as const, estimatedCost: 0, idempotencyKey: `carousel:${key}`,
    };
    const r = await this.core.gate.execute(req, {
      reason: `פוסט גלילה: ${images.length} שקופיות${keyword ? `, מענה אוטומטי ל״${keyword}״` : ""}`,
      risk: "פרסום ציבורי באינסטגרם. בסימולציה ובסביבת בדיקה: מתאם דמה, לא יוצא החוצה.",
      alternatives: ["לדחות", "לשנות שקופיות או כיתוב ולשלוח שוב"],
    });
    if (r.status === "blocked" && r.reason === "approval_rejected") {
      throw new Forbidden("publish_not_requested", "דחית בדיוק את הפוסט הזה. שנה כיתוב, מילה או שקופיות ושלח שוב.");
    }
    if (r.status !== "approval_required") {
      const why = r.status === "blocked" ? r.reason : r.status;
      throw new Forbidden("publish_not_requested", `הבקשה לא נפתחה (${why}). בדוק שמנהל השיווק פעיל ושיש לו הרשאת פרסום.`);
    }
    const body = [`${images.length} שקופיות.`, caption ? `כיתוב: ${caption.slice(0, 280)}${caption.length > 280 ? "…" : ""}` : "בלי כיתוב.", keyword ? `מענה אוטומטי למי שמגיב ״${keyword}״.` : "בלי מענה אוטומטי."];
    const output = this.work.add({ agentId: "marketing_manager", dept: "mkt", kind: "post", title: `פוסט גלילה · ${heDate(local(this.now()).day)}`, body, status: "waiting", taskId: req.taskId, approvalId: r.approvalId, req });
    for (const im of images) this.sql.exec("UPDATE media SET used_by = ? WHERE id = ?", output.id, im.id);
    return { output, approvalId: r.approvalId };
  }

  /** Called after a post was published: marks its slides and turns on its reply keyword. */
  onPublished(o: { id: string; req?: unknown }, output: unknown) {
    const params = ((o.req as { params?: Record<string, unknown> } | undefined)?.params ?? {}) as { format?: string; keyword?: string };
    if (params.format !== "carousel") return;
    this.sql.exec("UPDATE media SET published_at = ? WHERE used_by = ?", this.now(), o.id);
    const out = (output ?? {}) as { mediaId?: unknown; simulated?: unknown };
    // In simulation there is no Instagram post: a stand-in key lets the owner try the reply flow.
    const mediaKey = typeof out.mediaId === "string" && out.mediaId ? out.mediaId : `sim_${o.id}`;
    if (params.keyword) {
      this.sql.exec("INSERT OR REPLACE INTO reply_posts (media_key, output_id, keyword, created_at) VALUES (?,?,?,?)", mediaKey, o.id, params.keyword, this.now());
    }
  }

  /** The image links of a post, for the approval card. */
  imagesOf(params: unknown): string[] {
    const p = (params ?? {}) as { format?: string; images?: { id?: string }[] };
    if (p.format !== "carousel" || !Array.isArray(p.images)) return [];
    return p.images.map((i) => String(i.id ?? "")).filter((id) => /^m[0-9a-f]{32}$/.test(id));
  }

  // ---------- private reply settings (owner only, with a fresh passkey) ----------
  settings(): ReplySettings {
    const r = this.sql.exec<{ value: string }>("SELECT value FROM kv WHERE key = 'reply_settings'")[0];
    return r ? { ...DEFAULT_SETTINGS, ...JSON.parse(r.value) } : { ...DEFAULT_SETTINGS };
  }
  setSettings(s: { enabled?: unknown; cap?: unknown; message?: unknown }): ReplySettings {
    const cur = this.settings();
    const message = s.message === undefined ? cur.message : String(s.message).trim();
    if (message.length > REPLY_MAX) throw new Forbidden("bad_message", `הודעה עד ${REPLY_MAX} תווים`);
    const cap = s.cap === undefined ? cur.cap : Number(s.cap);
    if (!Number.isInteger(cap) || cap < 1 || cap > REPLY_CAP_MAX) throw new Forbidden("bad_cap", `תקרה: 1 עד ${REPLY_CAP_MAX} ביום`);
    const enabled = s.enabled === undefined ? cur.enabled : !!s.enabled;
    if (enabled && !message) throw new Forbidden("no_message", "כתוב קודם את נוסח ההודעה");
    const next: ReplySettings = { enabled, cap, message, approvedAt: message !== cur.message ? this.now() : cur.approvedAt };
    this.sql.exec("INSERT INTO kv (key, value) VALUES ('reply_settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(next));
    return next;
  }

  posts(): { mediaKey: string; outputId: string; keyword: string; createdAt: number }[] {
    return this.sql.exec<{ media_key: string; output_id: string; keyword: string; created_at: number }>("SELECT * FROM reply_posts ORDER BY created_at DESC LIMIT 20").map((r) => ({ mediaKey: r.media_key, outputId: r.output_id, keyword: r.keyword, createdAt: Number(r.created_at) }));
  }

  log(limit = 20) {
    return this.sql.exec<{ ts: number; username: string; text: string; result: string }>("SELECT ts, username, text, result FROM reply_log ORDER BY ts DESC LIMIT ?", limit).map((r) => ({ ts: Number(r.ts), username: r.username, text: r.text, result: r.result }));
  }
  sentToday(): number {
    return Number(this.sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM reply_log WHERE day_no = ? AND result = 'sent'", dayNoOf(this.now()))[0]?.n ?? 0);
  }

  // ---------- incoming comments ----------
  /** One comment from the webhook. Returns what happened, and writes it to the reply log when it concerns a marked post. */
  async handleComment(c: IncomingComment): Promise<string> {
    if (this.opts.ownAccountId && c.fromId === this.opts.ownAccountId) return "own_comment";
    const post = this.sql.exec<{ keyword: string }>("SELECT keyword FROM reply_posts WHERE media_key = ?", c.mediaKey)[0];
    if (!post) return "not_marked";
    if (!matchesKeyword(c.text, post.keyword)) return "other_word";
    if (this.sql.exec("SELECT 1 FROM reply_log WHERE comment_id = ?", c.id).length) return "seen";
    const record = (result: string) => {
      this.sql.exec("INSERT OR IGNORE INTO reply_log (comment_id, ts, day_no, media_key, from_id, username, text, result) VALUES (?,?,?,?,?,?,?,?)", c.id, this.now(), dayNoOf(this.now()), c.mediaKey, c.fromId, c.username, c.text.slice(0, 80), result);
      return result;
    };
    const s = this.settings();
    if (!s.enabled || !s.message) return record("off");
    if (this.now() - c.ts > REPLY_WINDOW_MS) return record("too_old");
    const already = this.sql.exec("SELECT 1 FROM reply_log WHERE media_key = ? AND from_id = ? AND result = 'sent'", c.mediaKey, c.fromId).length;
    if (already) return record("already");
    if (this.sentToday() >= s.cap) {
      const told = this.sql.exec("SELECT 1 FROM reply_log WHERE day_no = ? AND result = 'cap'", dayNoOf(this.now())).length;
      if (!told) this.core.alerts.notify({ kind: "reply_cap", severity: "warning", message: `המענה האוטומטי הגיע לתקרה היומית (${s.cap}). ממשיך מחר.`, ref: "reply_cap", at: this.now() });
      return record("cap");
    }
    const r = await this.core.gate.execute({
      taskId: `reply_${c.mediaKey}`, agentId: "marketing_manager", action: "social.private_reply", target: "instagram",
      params: { comment_id: c.id, message: s.message }, space: "business", estimatedCost: 0, idempotencyKey: `reply:${c.id}`,
    }, { reason: "מענה אוטומטי שאושר מראש" });
    if (r.status === "executed" || r.status === "duplicate") return record("sent");
    if (r.status === "blocked") return record(`blocked:${r.reason}`);
    return record(r.status);
  }

  /** Retention: unused slides after 2 days, published ones 7 days after publishing, the reply log after 90 days. */
  purge() {
    const now = this.now();
    this.sql.exec("DELETE FROM media WHERE (used_by IS NULL AND ts < ?) OR (published_at IS NOT NULL AND published_at < ?)", now - UNUSED_MEDIA_MS, now - PUBLISHED_MEDIA_MS);
    this.sql.exec("DELETE FROM reply_log WHERE ts < ?", now - LOG_RETENTION_MS);
  }

  /** Slides of a rejected post are freed for deletion. */
  onRejected(outputId: string) {
    this.sql.exec("UPDATE media SET used_by = NULL WHERE used_by = ?", outputId);
  }
}
