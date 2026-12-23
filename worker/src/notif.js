// ProTrack notifications: remembers each signed-in user's phone (Web Push subscription) and what they chose to receive,
// sends the "something happened" notifications (new plan, menu or chat message), and every 15 minutes the reminders
// (log a meal, weigh in, the weekly one). The app tells this service only "logged a meal today" / "weighed today",
// never what was logged, so no health data is stored here.
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { verifyUser, allow, pushEndpointOk } from "./guard.js";

const PROJECT = "workout-b5dfd";
const TZ = "Asia/Jerusalem";
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });

const TXT = {
  plan: { he: ["התוכנית שלך עודכנה", "המאמן שלח תוכנית חדשה. כדאי להציץ לפני האימון הבא."], en: ["Your plan was updated", "Your coach sent a new plan. Take a look before your next workout."] },
  menu: { he: ["התפריט שלך עודכן", "יש תפריט חדש מהמאמן."], en: ["Your menu was updated", "There is a new menu from your coach."] },
  chat: { he: ["הודעה חדשה מהמאמן", "פתח את הצ׳אט כדי לקרוא."], en: ["New message from your coach", "Open the chat to read it."] },
  chatCoach: { he: ["הודעה חדשה ממתאמן", "פתח את הצ׳אט כדי לקרוא."], en: ["New message from a trainee", "Open the chat to read it."] },
  waLost: { he: ["החיבור לוואטסאפ נותק", "נכנסים ל״אני״ ומתחברים שוב. הצ׳אט באפליקציה ממשיך לעבוד."], en: ["WhatsApp was disconnected", "Open Me and connect again. The in-app chat still works."] },
  breakfast: { he: ["עוד לא תועדה ארוחת בוקר", "מספיק לרשום קלוריות וחלבון. זה לוקח חצי דקה."], en: ["No breakfast logged yet", "Calories and protein are enough. It takes half a minute."] },
  dinner: { he: ["עוד לא תועדה ארוחת ערב", "מספיק לרשום קלוריות וחלבון. זה לוקח חצי דקה."], en: ["No dinner logged yet", "Calories and protein are enough. It takes half a minute."] },
  weigh: { he: ["זמן לשקילה", "שקילה בבוקר, לפני אוכל, נותנת את המספר הכי אמין."], en: ["Time to weigh in", "A morning weigh-in before eating gives the most reliable number."] },
  test: { he: ["התראת ניסיון", "ההתראות עובדות במכשיר הזה."], en: ["Test notification", "Notifications work on this device."] },
  weekly: { he: ["השבוע מתחיל", "הסיכום השבועי שלך מוכן, ואפשר לראות מה מחכה השבוע."], en: ["The week begins", "Your weekly summary is ready, and you can see what is waiting this week."] },
};
const REMINDERS = new Set(["breakfast", "dinner", "weigh", "weekly"]);
const W = 5; // minutes: how often the reminder check runs

// Local time in Israel: { day: "2026-12-20", dow: 0..6 (0 = Sunday), min: minutes since midnight }
function local(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(now).map((x) => [x.type, x.value]));
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { day: `${p.year}-${p.month}-${p.day}`, dow, min: +p.hour * 60 + +p.minute };
}
const toMin = (hhmm, d) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || ""); return m ? +m[1] * 60 + +m[2] : d; };
// "Do not disturb on Shabbat": from Friday 16:00 to Saturday 21:00, an approximation (it does not follow candle-lighting times)
const shabbat = (l) => (l.dow === 5 && l.min >= 16 * 60) || (l.dow === 6 && l.min < 21 * 60);

// Reads links/{trainee} with the sender's own sign-in token, so Firestore's rules decide whether the sender may.
async function readLink(trainee, authHeader) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/links/${encodeURIComponent(trainee)}`, { headers: { Authorization: authHeader } });
  if (!r.ok) return null;
  const d = await r.json();
  return { coachUid: d.fields?.coachUid?.stringValue || "", traineeUid: d.fields?.traineeUid?.stringValue || "" };
}

export async function notifRoute(req, env, url) {
  const p = url.pathname;
  const uid = await verifyUser(req);
  if (!uid) return json({ error: "sign in required" }, 401);
  const stub = env.NOTIF.get(env.NOTIF.idFromName("all"));
  const call = (path, body) => stub.fetch("https://do" + path, { method: "POST", body: JSON.stringify(body) });
  if (!(await allow(env, "n:" + uid, 600, 86400))) return json({ error: "too many requests" }, 429);
  const b = await req.json().catch(() => ({}));
  if (p === "/n/sub") {
    if (!pushEndpointOk(b?.sub?.endpoint) || !b?.sub?.keys?.p256dh || !b?.sub?.keys?.auth) return json({ error: "bad subscription" }, 400);
    return call("/sub", { uid, sub: b.sub, prefs: clean(b.prefs), role: b.role === "coach" ? "coach" : "trainee" });
  }
  if (p === "/n/prefs") return call("/prefs", { uid, prefs: clean(b.prefs) });
  if (p === "/n/off") return call("/off", { uid });
  if (p === "/n/test") return call("/event", { to: uid, text: "test", tag: "test" });
  if (p === "/n/seen") {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(b.day || "") ? b.day : null;
    const types = Array.isArray(b.types) ? b.types.filter((t) => "bmlds".includes(t) && t.length === 1).slice(0, 5) : [];
    return call("/seen", { uid, day, meal: b.meal && day ? day : null, weigh: b.weigh && day ? day : null, types });
  }
  if (p === "/n/notify") {
    const kind = b.kind === "plan" || b.kind === "menu" || b.kind === "chat" ? b.kind : null;
    const trainee = String(b.trainee || "");
    if (!kind || !/^[A-Za-z0-9]{10,40}$/.test(trainee)) return json({ error: "bad request" }, 400);
    if (!(await allow(env, "nn:" + uid, 400, 86400))) return json({ error: "too many requests" }, 429);
    const link = await readLink(trainee, req.headers.get("Authorization"));
    if (!link || link.traineeUid !== trainee) return json({ error: "not linked" }, 403);
    let to, text;
    if (uid === link.coachUid) { to = trainee; text = kind; }
    else if (uid === trainee && kind === "chat") { to = link.coachUid; text = "chatCoach"; }
    else return json({ error: "not allowed" }, 403);
    return call("/event", { to, text, tag: kind === "chat" ? "chat" : kind });
  }
  return json({ error: "not found" }, 404);
}

const time = (v, d) => (/^\d{1,2}:\d{2}$/.test(v || "") && +v.split(":")[0] < 24 && +v.split(":")[1] < 60 ? v : d);
function clean(p) {
  p = p && typeof p === "object" ? p : {};
  const bool = (v) => v !== false;
  const days = Array.isArray(p.weighDays) ? p.weighDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).slice(0, 7) : [0, 3];
  return {
    plan: bool(p.plan), chat: bool(p.chat), breakfast: bool(p.breakfast), dinner: bool(p.dinner), weigh: bool(p.weigh), weekly: bool(p.weekly),
    breakfastAt: time(p.breakfastAt, "12:00"), dinnerAt: time(p.dinnerAt, "22:00"), weighAt: time(p.weighAt, "08:00"), weeklyAt: time(p.weeklyAt, "08:00"),
    weeklyDay: Number.isInteger(p.weeklyDay) && p.weeklyDay >= 0 && p.weeklyDay <= 6 ? p.weeklyDay : 0,
    weighDays: days, shabbat: bool(p.shabbat), cap: bool(p.cap), lang: p.lang === "en" ? "en" : "he",
  };
}

export class Notif {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS users (uid TEXT PRIMARY KEY, sub TEXT, prefs TEXT, role TEXT, meal TEXT, weigh TEXT, sentDay TEXT, sentN INTEGER DEFAULT 0, sentKinds TEXT DEFAULT '', upd INTEGER)");
    try { this.sql.exec("ALTER TABLE users ADD COLUMN mealTypes TEXT DEFAULT ''"); } catch { /* already there */ }
    this.sql.exec("CREATE TABLE IF NOT EXISTS queue (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, text TEXT, tag TEXT)");
  }
  user(uid) { return this.sql.exec("SELECT * FROM users WHERE uid = ?", uid).toArray()[0]; }

  async fetch(req) {
    const p = new URL(req.url).pathname;
    const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    if (p === "/sub") {
      const u = this.user(b.uid);
      this.sql.exec("INSERT INTO users (uid, sub, prefs, role, meal, weigh, upd) VALUES (?, ?, ?, ?, '', '', ?) ON CONFLICT(uid) DO UPDATE SET sub = excluded.sub, prefs = excluded.prefs, role = excluded.role, upd = excluded.upd", b.uid, JSON.stringify(b.sub), JSON.stringify(b.prefs), b.role, Date.now());
      return json({ ok: true, replaced: !!u });
    }
    if (p === "/prefs") { this.sql.exec("UPDATE users SET prefs = ?, upd = ? WHERE uid = ?", JSON.stringify(b.prefs), Date.now(), b.uid); return json({ ok: true }); }
    if (p === "/off") { this.sql.exec("DELETE FROM users WHERE uid = ?", b.uid); return json({ ok: true }); }
    if (p === "/seen") {
      if (b.meal) this.sql.exec("UPDATE users SET meal = ? WHERE uid = ?", b.meal, b.uid);
      if (b.day && b.types?.length) {
        const u = this.user(b.uid), cur = (u?.mealTypes || "").startsWith(b.day + ":") ? u.mealTypes.slice(11) : "";
        this.sql.exec("UPDATE users SET mealTypes = ? WHERE uid = ?", b.day + ":" + [...new Set([...cur, ...b.types])].join(""), b.uid);
      }
      if (b.weigh) this.sql.exec("UPDATE users SET weigh = ? WHERE uid = ?", b.weigh, b.uid);
      return json({ ok: true });
    }
    if (p === "/event") {
      const u = this.user(b.to);
      if (!u) return json({ ok: true, sent: false });
      const pr = JSON.parse(u.prefs || "{}");
      const key = b.text === "plan" || b.text === "menu" ? "plan" : "chat";
      if (b.text !== "test") {
        if (pr[key] === false) return json({ ok: true, sent: false });
        if (pr.shabbat !== false && shabbat(local())) return json({ ok: true, sent: false, quiet: true });
      }
      this.sql.exec("INSERT INTO queue (uid, text, tag) VALUES (?, ?, ?)", b.to, b.text, b.tag);
      await this.arm();
      return json({ ok: true, sent: true });
    }
    if (p === "/tick") return this.tick();
    return json({ error: "not found" }, 404);
  }

  async arm() { if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 500); }

  // Every 5 minutes: who is due a reminder right now?
  async tick() {
    const l = local();
    let queued = 0;
    for (const u of this.sql.exec("SELECT * FROM users WHERE role = 'trainee'").toArray()) {
      const pr = JSON.parse(u.prefs || "{}");
      if (pr.shabbat !== false && shabbat(l)) continue;
      const sentToday = u.sentDay === l.day ? u.sentN : 0, kinds = u.sentDay === l.day ? (u.sentKinds || "").split(",") : [];
      const types = (u.mealTypes || "").startsWith(l.day + ":") ? u.mealTypes.slice(11) : "";
      const due = (k, at, ok) => pr[k] !== false && ok && !kinds.includes(k) && l.min >= at && l.min < at + W;
      const list = [];
      if (due("breakfast", toMin(pr.breakfastAt, 720), !types.includes("b"))) list.push("breakfast");
      if (due("dinner", toMin(pr.dinnerAt, 1320), !types.includes("d"))) list.push("dinner");
      if (due("weigh", toMin(pr.weighAt, 480), (pr.weighDays || [0, 3]).includes(l.dow) && u.weigh !== l.day)) list.push("weigh");
      if (due("weekly", toMin(pr.weeklyAt, 480), l.dow === (Number.isInteger(pr.weeklyDay) ? pr.weeklyDay : 0))) list.push("weekly");
      for (const k of list) {
        if (pr.cap !== false && sentToday + (list.indexOf(k) + 1) > 2) break;
        this.sql.exec("INSERT INTO queue (uid, text, tag) VALUES (?, ?, ?)", u.uid, k, k);
        queued++;
      }
      if (list.length) this.sql.exec("UPDATE users SET sentDay = ?, sentN = ?, sentKinds = ? WHERE uid = ?", l.day, sentToday + list.length, [...kinds.filter(Boolean), ...list].join(","), u.uid);
    }
    if (queued) await this.arm();
    return json({ ok: true, queued });
  }

  // Sends a batch (a Worker may make only a limited number of outgoing calls at a time), then asks to run again.
  async alarm() {
    const rows = this.sql.exec("SELECT * FROM queue ORDER BY id LIMIT 40").toArray();
    if (!rows.length) return;
    const v = await (await this.env.TIMER.get(this.env.TIMER.idFromName("vapid")).fetch("https://do/vapid")).json();
    await Promise.all(rows.map(async (r) => {
      this.sql.exec("DELETE FROM queue WHERE id = ?", r.id);
      const u = this.user(r.uid);
      if (!u) return;
      const lang = JSON.parse(u.prefs || "{}").lang === "en" ? "en" : "he";
      const [title, body] = TXT[r.text][lang];
      try {
        const payload = await buildPushPayload({ data: JSON.stringify({ title, body, tag: r.tag, lang }), options: { ttl: REMINDERS.has(r.text) ? 3600 : 86400, urgency: "normal" } },
          { endpoint: JSON.parse(u.sub).endpoint, expirationTime: null, keys: JSON.parse(u.sub).keys },
          { subject: "https://dvircederboim.github.io/Protrack/", publicKey: v.publicKey, privateKey: v.privateKey });
        const res = await fetch(JSON.parse(u.sub).endpoint, payload);
        if (res.status === 404 || res.status === 410) this.sql.exec("DELETE FROM users WHERE uid = ?", r.uid);
      } catch (e) { console.error("push failed", e?.message); }
    }));
    if (this.sql.exec("SELECT COUNT(*) AS c FROM queue").toArray()[0].c > 0) await this.ctx.storage.setAlarm(Date.now() + 1000);
  }
}
