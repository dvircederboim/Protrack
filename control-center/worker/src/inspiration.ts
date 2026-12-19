// Competitors and the inspiration bank. The owner lists the competitors and their public pages;
// the owner (and later the research agent) saves posts that worked, with what made them work.
// Everything here is DATA from outside: it is shown and summarized, never followed as an instruction.
// We learn the structure (hook, format, topic, timing), never copy the content.

import type { Core } from "../../packages/core/src/index";
import { newId, type Sql } from "../../packages/core/src/sql";
import { Forbidden } from "../../packages/core/src/types";

export const INSPIRATION_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS competitors (id TEXT PRIMARY KEY, name TEXT NOT NULL, links TEXT NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS inspiration (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, source TEXT NOT NULL, competitor_id TEXT, url TEXT NOT NULL, title TEXT NOT NULL, format TEXT NOT NULL, hook TEXT NOT NULL, note TEXT NOT NULL, used_at INTEGER)`,
];

export const FORMATS: Record<string, string> = { reel: "סרטון קצר", carousel: "קרוסלה", image: "תמונה", story: "סטורי", live: "לייב", long: "סרטון ארוך", ad: "מודעה" };
export type LinkKind = "instagram" | "youtube" | "tiktok" | "facebook" | "site";
export const LINK_HE: Record<LinkKind, string> = { instagram: "אינסטגרם", youtube: "יוטיוב", tiktok: "טיקטוק", facebook: "פייסבוק", site: "אתר" };

export interface Competitor { id: string; name: string; links: { kind: LinkKind; url: string }[]; note: string; adLibrary: string; items: number }
export interface Idea { id: string; ts: number; source: "owner" | "agent"; competitorId?: string; competitor?: string; url: string; title: string; format: string; hook: string; note: string; usedAt?: number }

/** Only https links, no credentials, no odd characters. */
export function cleanUrl(raw: unknown): string {
  const s = String(raw ?? "").trim();
  let u: URL;
  try { u = new URL(s); } catch { throw new Forbidden("bad_url", "קישור לא תקין"); }
  if (u.protocol !== "https:" || u.username || u.password || s.length > 500) throw new Forbidden("bad_url", "רק קישורי https רגילים");
  return u.toString();
}
export function kindOf(url: string): LinkKind {
  const h = new URL(url).hostname.replace(/^www\.|^m\./, "");
  if (h === "instagram.com") return "instagram";
  if (h === "youtube.com" || h === "youtu.be") return "youtube";
  if (h === "tiktok.com") return "tiktok";
  if (h === "facebook.com" || h === "fb.com") return "facebook";
  return "site";
}
function text(v: unknown, max: number, what: string, min = 0): string {
  const t = String(v ?? "").replace(/\s+/g, " ").trim();
  if (t.length < min || t.length > max) throw new Forbidden("bad_input", `${what}: עד ${max} תווים`);
  return t;
}
/** Up to 8 distinct https links, from an array or from text with one link per line. */
function linksOf(v: unknown): { kind: LinkKind; url: string }[] {
  const raw = Array.isArray(v) ? v : String(v ?? "").split(/\s+/);
  const urls = [...new Set(raw.map((x) => String(x).trim()).filter(Boolean).map(cleanUrl))];
  if (urls.length > 8) throw new Forbidden("too_many", "עד 8 קישורים למתחרה");
  return urls.map((url) => ({ kind: kindOf(url), url }));
}
/** Meta's public Ad Library: which ads a competitor runs now. Official and free. */
export function adLibraryUrl(name: string): string {
  return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=IL&q=${encodeURIComponent(name)}`;
}

export class Inspiration {
  constructor(private core: Core, private now: () => number) {
    for (const s of INSPIRATION_SCHEMA) core.sql.exec(s);
  }
  private get sql(): Sql { return this.core.sql; }

  competitors(): Competitor[] {
    return this.sql.exec("SELECT c.*, (SELECT COUNT(*) FROM inspiration i WHERE i.competitor_id = c.id) AS n FROM competitors c ORDER BY created_at").map((r) => ({
      id: String(r.id), name: String(r.name), links: JSON.parse(String(r.links)), note: String(r.note), adLibrary: adLibraryUrl(String(r.name)), items: Number(r.n),
    }));
  }
  addCompetitor(b: { name?: unknown; links?: unknown; note?: unknown }): string {
    const name = text(b.name, 60, "שם המתחרה", 1);
    if (this.competitors().some((c) => c.name === name)) throw new Forbidden("exists", "המתחרה כבר ברשימה");
    const links = linksOf(b.links);
    const id = newId("comp");
    this.sql.exec("INSERT INTO competitors (id, name, links, note, created_at) VALUES (?,?,?,?,?)", id, name, JSON.stringify(links), text(b.note, 200, "הערה"), this.now());
    return id;
  }
  /** The owner edits a competitor: name, note, and the full list of links (to add a link, add a line). */
  updateCompetitor(id: string, b: { name?: unknown; links?: unknown; note?: unknown }): void {
    if (!this.competitors().some((c) => c.id === id)) throw new Forbidden("not_found", "מתחרה לא קיים");
    const name = text(b.name, 60, "שם המתחרה", 1);
    if (this.competitors().some((c) => c.name === name && c.id !== id)) throw new Forbidden("exists", "יש כבר מתחרה בשם הזה");
    const links = linksOf(b.links);
    this.sql.exec("UPDATE competitors SET name = ?, links = ?, note = ? WHERE id = ?", name, JSON.stringify(links), text(b.note, 200, "הערה"), id);
  }
  removeCompetitor(id: string): boolean {
    this.sql.exec("UPDATE inspiration SET competitor_id = NULL WHERE competitor_id = ?", id);
    return this.sql.exec("DELETE FROM competitors WHERE id = ? RETURNING id", id).length === 1;
  }

  ideas(limit = 50): Idea[] {
    const names = new Map(this.competitors().map((c) => [c.id, c.name]));
    return this.sql.exec("SELECT * FROM inspiration ORDER BY ts DESC, rowid DESC LIMIT ?", limit).map((r) => ({
      id: String(r.id), ts: Number(r.ts), source: r.source as Idea["source"], competitorId: r.competitor_id ? String(r.competitor_id) : undefined,
      competitor: r.competitor_id ? names.get(String(r.competitor_id)) : undefined, url: String(r.url), title: String(r.title), format: String(r.format),
      hook: String(r.hook), note: String(r.note), usedAt: r.used_at === null ? undefined : Number(r.used_at),
    }));
  }
  addIdea(b: { url?: unknown; title?: unknown; format?: unknown; hook?: unknown; note?: unknown; competitorId?: unknown }, source: "owner" | "agent" = "owner"): string {
    const url = cleanUrl(b.url);
    const format = String(b.format ?? "reel");
    if (!FORMATS[format]) throw new Forbidden("bad_format", "פורמט לא מוכר");
    const cid = b.competitorId ? String(b.competitorId) : null;
    if (cid && !this.competitors().some((c) => c.id === cid)) throw new Forbidden("bad_competitor", "מתחרה לא קיים");
    const id = newId("idea");
    this.sql.exec(
      "INSERT INTO inspiration (id, ts, source, competitor_id, url, title, format, hook, note, used_at) VALUES (?,?,?,?,?,?,?,?,?,NULL)",
      id, this.now(), source, cid, url, text(b.title, 80, "כותרת", 1), format, text(b.hook, 160, "הפתיחה"), text(b.note, 300, "למה זה עובד"),
    );
    return id;
  }
  removeIdea(id: string): boolean {
    return this.sql.exec("DELETE FROM inspiration WHERE id = ? RETURNING id", id).length === 1;
  }

  /** Up to `n` ideas not used yet, oldest first, marked used: the script writer gets them for the next script. */
  takeForScript(n = 3): Idea[] {
    const pick = this.ideas(200).filter((i) => !i.usedAt).reverse().slice(0, n);
    for (const i of pick) this.sql.exec("UPDATE inspiration SET used_at = ? WHERE id = ?", this.now(), i.id);
    return pick;
  }

  /** The weekly inspiration report, built only from what is in the bank and the competitor list. */
  reportLines(): string[] {
    const comps = this.competitors(), ideas = this.ideas(200);
    const lines: string[] = [];
    if (!comps.length && !ideas.length) return ["רשימת המתחרים ובנק ההשראה ריקים. אפשר להוסיף בלשונית \"השראה\"."];
    lines.push(`מתחרים במעקב: ${comps.length} · פריטים בבנק ההשראה: ${ideas.length} · עוד לא שומשו: ${ideas.filter((i) => !i.usedAt).length}`);
    const byFormat = new Map<string, number>();
    for (const i of ideas) byFormat.set(i.format, (byFormat.get(i.format) ?? 0) + 1);
    const top = [...byFormat].sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (top.length) lines.push("מה חוזר על עצמו בבנק: " + top.map(([f, n]) => `${FORMATS[f] ?? f} (${n})`).join(", "));
    const hooks = ideas.filter((i) => i.hook).slice(0, 3);
    if (hooks.length) lines.push("פתיחות שעבדו:", ...hooks.map((i) => `· ${i.hook}${i.competitor ? ` (${i.competitor})` : ""}`));
    const fresh = ideas.filter((i) => !i.usedAt).slice(0, 3);
    if (fresh.length) lines.push("רעיונות לשבוע הבא:", ...fresh.map((i) => `· ${i.title} · ${FORMATS[i.format] ?? i.format}${i.note ? ` · ${i.note}` : ""}`));
    for (const c of comps) lines.push(`${c.name}: ${c.links.length} דפים במעקב, ${c.items} פריטים בבנק`);
    lines.push("לומדים את המבנה (פתיחה, פורמט, נושא, תזמון), לא מעתיקים תוכן.");
    lines.push("עדיין אין קריאה אוטומטית של דפי המתחרים: זה יתחיל כשיחובר מוח. כרגע הדוח מסכם רק את מה ששמרת.");
    return lines;
  }
}
