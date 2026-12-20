// The chat with the main manager: the owner writes (or speaks), the manager answers and sends what
// was asked for. What it sends is the real output from the system, never text the model rewrote.
// The brain is used only to understand a free-form request and to write drafts the owner asked for.
// It never publishes and never approves: approvals stay in the approvals tab, with a passkey.

import type { Core } from "../../packages/core/src/index";
import { newId, type Sql } from "../../packages/core/src/sql";
import { Forbidden } from "../../packages/core/src/types";
import { DECISIONS, heDate, local } from "./decisions";
import { FORMATS } from "./inspiration";
import { type Brain, BrainError } from "./llm";
import type { Output, OutputKind, Work } from "./work";

export const CHAT_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS chat (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, cards TEXT, options TEXT)`,
  `CREATE INDEX IF NOT EXISTS chat_ts ON chat (ts)`,
];

export interface ChatCard {
  id: string;
  kind: OutputKind;
  kindHe: string;
  title: string;
  body: string[];
  status: string;
  ts: number;
}
export interface ChatMsg {
  id: string;
  ts: number;
  role: "owner" | "manager";
  text: string;
  cards?: ChatCard[];
  options?: string[];
}

type Intent =
  | { kind: "show"; what: OutputKind }
  | { kind: "approvals" }
  | { kind: "inspiration" }
  | { kind: "example" }
  | { kind: "write"; what: OutputKind; topic: string }
  | { kind: "revise"; instruction: string }
  | { kind: "status" }
  | { kind: "unknown"; reply?: string };

const KINDS: [RegExp, OutputKind][] = [
  [/תסריט/, "script"],
  [/סרטון|וידאו|סצנ/, "video"],
  [/דוח|דו"ח|דו״ח/, "report"],
  [/תוכני(ת|ות)/, "plan"],
  [/ניתוח|נתונים/, "analysis"],
  [/סיכום/, "summary"],
  [/פוסט/, "post"],
];
const kindIn = (t: string): OutputKind | null => KINDS.find(([r]) => r.test(t))?.[1] ?? null;

/** The quick requests, understood without the model (and without its cost). */
export function ruleIntent(t: string): Intent | null {
  const k = kindIn(t);
  if (/(^|\s)(תכתוב|כתוב|תכין|הכן|צור|תיצור|תנסח)(\s|$)/.test(t) || /(^|\s)חדש(ה)?(\s|$)/.test(t) || /(תסריט|סרטון|פוסט|תוכנית) חדש/.test(t)) {
    const topic = t.replace(/^(תכתוב|כתוב|תכין|הכן|צור|תיצור|תנסח)( לי)?\s*/, "").replace(/^(תסריט|סרטון|תוכנית|פוסט|ניתוח|סיכום)( חדש(ה)?)?\s*(על|בנושא|ש)?\s*/, "").trim();
    return { kind: "write", what: k && k !== "report" && k !== "post" ? k : "script", topic: topic || t };
  }
  if (/(^|\s)(תשנה|שנה|תקצר|קצר|תאריך|תוסיף|תחליף|תתקן|תשפר|תערוך)(\s|$)/.test(t)) return { kind: "revise", instruction: t };
  if (/אישור|ממתין|מחכה ל/.test(t)) return { kind: "approvals" };
  if (/השראה|מתחר/.test(t)) return { kind: "inspiration" };
  if (/דוגמ(ה|א)/.test(t) && !k) return { kind: "example" };
  if (k && /(תשלח|שלח|תראה|הראה|מה|איפה|יש|של היום|האחרון|אחרון|היום|תביא)/.test(t)) return { kind: "show", what: k };
  if (k && t.split(" ").length <= 4) return { kind: "show", what: k };
  if (/^(מה המצב|מצב|מה קורה|סטטוס)/.test(t)) return { kind: "status" };
  return null;
}

const CLASSIFY = [
  "אתה המנהל הראשי בחדר הבקרה של ProTrack. הבעלים כתב לך הודעה. החלט מה הוא רוצה, והחזר JSON בלבד, בלי טקסט נוסף.",
  'הצורה: {"intent": "show"|"write"|"revise"|"approvals"|"inspiration"|"status"|"other", "what": "script"|"video"|"report"|"plan"|"analysis"|"summary"|"post", "topic": "...", "instruction": "...", "reply": "..."}',
  "show = לשלוח תוצר קיים. write = לכתוב טיוטה חדשה (topic = הנושא). revise = לשנות את הטיוטה האחרונה שנשלחה (instruction = מה לשנות).",
  "other = כל דבר אחר: כתוב ב-reply תשובה קצרה בעברית, רק לפי המידע שקיבלת. אל תמציא נתונים, ואם אין לך מידע, אמור זאת.",
  "אתה לא יכול לפרסם או לאשר. אם ביקשו, ענה שאישורים נעשים בלשונית אישורים.",
].join("\n");

export class Chat {
  constructor(private core: Core, private work: Work, private now: () => number) {
    for (const s of CHAT_SCHEMA) core.sql.exec(s);
  }
  private get sql(): Sql {
    return this.core.sql;
  }

  history(limit = 80): ChatMsg[] {
    return this.sql
      .exec("SELECT * FROM (SELECT *, rowid AS rid FROM chat ORDER BY ts DESC, rowid DESC LIMIT ?) ORDER BY ts, rid", limit)
      .map((r) => ({ id: String(r.id), ts: Number(r.ts), role: r.role as ChatMsg["role"], text: String(r.text), cards: r.cards ? JSON.parse(String(r.cards)) : undefined, options: r.options ? JSON.parse(String(r.options)) : undefined }));
  }
  usage() {
    const r = this.sql.exec("SELECT value FROM kv WHERE key = ?", `chat:${local(this.now()).day}`)[0];
    return { used: r ? Number(r.value) : 0, limit: DECISIONS.chatMessagesPerDay };
  }
  /** Drops old messages with the outputs' retention. */
  purge(): number {
    const cut = this.now() - DECISIONS.outputRetentionDays * 86_400_000;
    const n = this.sql.exec("SELECT COUNT(*) AS n FROM chat WHERE ts < ?", cut)[0]?.n ?? 0;
    this.sql.exec("DELETE FROM chat WHERE ts < ?", cut);
    return Number(n);
  }

  private save(m: Omit<ChatMsg, "id" | "ts">): ChatMsg {
    const msg: ChatMsg = { ...m, id: newId("msg"), ts: this.now() };
    this.sql.exec("INSERT INTO chat (id, ts, role, text, cards, options) VALUES (?,?,?,?,?,?)", msg.id, msg.ts, msg.role, msg.text, m.cards?.length ? JSON.stringify(m.cards) : null, m.options?.length ? JSON.stringify(m.options) : null);
    return msg;
  }
  private card(o: Output): ChatCard {
    return { id: o.id, kind: o.kind, kindHe: this.work.kindHe(o.kind), title: o.title, body: o.body, status: o.status, ts: o.ts };
  }
  /** The last output the manager sent, for "change it". */
  private lastCardId(): string | null {
    for (const m of this.history(30).reverse()) if (m.role === "manager" && m.cards?.length) return m.cards[0]!.id;
    return null;
  }

  async send(raw: unknown, brain: Brain | null, ref?: unknown): Promise<ChatMsg[]> {
    const text = String(raw ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
    if (!text || text.length > 1000) throw new Forbidden("bad_input", "הודעה: 1 עד 1000 תווים");
    if (this.core.control.killSwitch) throw new Forbidden("kill_switch", "עצירת חירום פעילה. הצ'אט חוזר אחרי חידוש פעילות.");
    const u = this.usage();
    if (u.used >= u.limit) throw new Forbidden("chat_daily_cap", `הגעת לתקרה היומית של הצ'אט: ${u.limit} הודעות. ממשיכים מחר.`);
    this.sql.exec("INSERT INTO kv (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1", `chat:${local(this.now()).day}`);
    const mine = this.save({ role: "owner", text });
    let reply: Omit<ChatMsg, "id" | "ts">;
    try {
      reply = await this.answer(text, brain, typeof ref === "string" && /^out_[0-9a-f]+$/.test(ref) ? ref : undefined);
    } catch (e) {
      const msg = e instanceof BrainError || e instanceof Forbidden ? e.message : "משהו השתבש. נסה שוב.";
      reply = { role: "manager", text: msg };
    }
    const his = this.save(reply);
    await this.core.audit.append({ actor: "owner", action: "chat.message", target: his.id, result: "ok", detail: { cards: reply.cards?.length ?? 0 } });
    return [mine, his];
  }

  private async understand(text: string, brain: Brain | null): Promise<Intent> {
    const r = ruleIntent(text);
    if (r) return r;
    if (!brain) return { kind: "unknown" };
    const st = this.status();
    let out = await brain.write(CLASSIFY, `מה קיים עכשיו במערכת:\n${st}\n\nההודעה של הבעלים:\n${text}`);
    out = out.replace(/^```(json)?/i, "").replace(/```$/, "").trim();
    let j: Record<string, string> = {};
    try {
      j = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
    } catch {
      return { kind: "unknown" };
    }
    const what = (["script", "video", "report", "plan", "analysis", "summary", "post"].includes(j.what ?? "") ? j.what : "script") as OutputKind;
    switch (j.intent) {
      case "show": return { kind: "show", what };
      case "write": return { kind: "write", what: what === "report" || what === "post" ? "script" : what, topic: String(j.topic || text).slice(0, 300) };
      case "revise": return { kind: "revise", instruction: String(j.instruction || text).slice(0, 500) };
      case "approvals": return { kind: "approvals" };
      case "inspiration": return { kind: "inspiration" };
      case "status": return { kind: "status" };
      default: return { kind: "unknown", reply: j.reply ? String(j.reply).slice(0, 800) : undefined };
    }
  }

  private status(): string {
    const today = local(this.now()).day;
    const outs = this.work.list(40);
    const todays = outs.filter((o) => local(o.ts).day === today);
    const b = this.work.brainUsage();
    return [
      `תוצרים מהיום: ${todays.length ? todays.map((o) => `${this.work.kindHe(o.kind)} "${o.title}" (${o.status === "draft" ? "טיוטה" : o.status === "waiting" ? "מחכה לאישור" : o.status === "published" ? "פורסם" : "נדחה"})`).join(", ") : "אין"}.`,
      `מחכים לאישורך: ${this.work.waiting().length}.`,
      `המוח היום: ${b.used} מתוך ${b.limit} טיוטות.`,
      this.core.control.killSwitch ? "עצירת חירום פעילה." : "המערכת פועלת בסימולציה.",
    ].join("\n");
  }

  private async answer(text: string, brain: Brain | null, ref?: string): Promise<Omit<ChatMsg, "id" | "ts">> {
    const it: Intent = ref ? { kind: "revise", instruction: text } : await this.understand(text, brain);
    const today = local(this.now()).day;
    const he = (k: OutputKind) => this.work.kindHe(k);
    switch (it.kind) {
      case "show": {
        const list = this.work.list(30, it.what);
        if (!list.length) return { role: "manager", text: `עדיין אין ${he(it.what)} במערכת.`, options: it.what === "report" ? [] : [`תכתוב ${he(it.what)} חדש`] };
        const yday = local(this.now() - 86_400_000).day;
        const want = /אתמול/.test(text) ? yday : today;
        const o = list.find((x) => local(x.ts).day === want) ?? list[0]!;
        const note = it.what === "video" ? " עדיין אין קובץ וידאו: אלה תיאורי הסצנות להדבקה בכלי הווידאו של גוגל (Flow)." : "";
        const hit = local(o.ts).day === want;
        const when = want === today ? "של היום" : "של אתמול";
        return { role: "manager", text: (hit ? `הנה ה${he(it.what)} ${when}.` : `אין ${he(it.what)} ${want === today ? "מהיום" : "מאתמול"}. הנה האחרון, מ-${heDate(local(o.ts).day)}.`) + note, cards: [this.card(o)] };
      }
      case "approvals": {
        const w = this.work.waiting();
        if (!w.length) return { role: "manager", text: "אין כרגע שום דבר שמחכה לאישורך." };
        return { role: "manager", text: `${w.length === 1 ? "דבר אחד מחכה" : `${w.length} דברים מחכים`} לאישורך. מאשרים בלשונית "אישורים", עם טביעת אצבע.`, cards: w.slice(0, 3).map((o) => this.card(o)) };
      }
      case "inspiration": {
        const ideas = this.work.insp.ideas(200).filter((i) => !i.usedAt).slice(0, 5);
        const comps = this.work.insp.competitors();
        const lines = [
          ...(ideas.length ? ["רעיונות שעוד לא שומשו (מבנה בלבד, לא העתקה):", ...ideas.map((i) => `· ${i.title} · ${FORMATS[i.format] ?? i.format}${i.hook ? ` · פתיחה: ${i.hook}` : ""}`)] : ["אין רעיונות חדשים בבנק ההשראה."]),
          comps.length ? `מתחרים במעקב: ${comps.map((c) => c.name).join(", ")}.` : "אין מתחרים במעקב.",
        ];
        return { role: "manager", text: lines.join("\n") };
      }
      case "example":
        return { role: "manager", text: "לאיזו דוגמה התכוונת?", options: ["התסריט של היום", "הסרטון של היום", "השראה מהמתחרים", "התסריט של אתמול"] };
      case "status":
        return { role: "manager", text: this.status() };
      case "write": {
        if (!brain) return { role: "manager", text: "כדי לכתוב טיוטה חדשה צריך מוח מחובר (מפתח בכספת)." };
        const o = await this.work.writeNew(brain, it.what, it.topic, "owner");
        return { role: "manager", text: `כתבתי ${he(it.what)} חדש. הוא שמור כטיוטה, ושום דבר לא מתפרסם בלי אישורך.`, cards: [this.card(o)] };
      }
      case "revise": {
        if (!brain) return { role: "manager", text: "כדי לשנות טיוטה צריך מוח מחובר (מפתח בכספת)." };
        const id = ref ?? this.lastCardId();
        if (!id) return { role: "manager", text: "איזו טיוטה לשנות? בקש קודם שאשלח אותה, ואז כתוב מה לשנות.", options: ["התסריט של היום", "הסרטון של היום"] };
        const o = await this.work.revise(brain, id, it.instruction, "owner");
        return { role: "manager", text: "עדכנתי את הטיוטה.", cards: [this.card(o)] };
      }
      default:
        return { role: "manager", text: it.reply || (brain ? "לא הבנתי בדיוק. אפשר לבקש, למשל:" : "בלי מוח מחובר אני מבין רק בקשות קצרות. למשל:"), options: it.reply ? [] : ["התסריט של היום", "הסרטון של היום", "מה מחכה לאישור", "הדוח היומי"] };
    }
  }
}
