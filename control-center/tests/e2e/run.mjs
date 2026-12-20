// End-to-end test: real Worker (wrangler dev, fresh storage) + real Chromium with a
// virtual passkey. Run: npm run e2e   (screenshots go to $E2E_SHOTS if set)
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = 8788;
const ORIGIN = `http://localhost:${PORT}`;
const TOKEN = "e2e-" + Math.random().toString(36).slice(2);
const persist = mkdtempSync(join(tmpdir(), "cc-e2e-"));
const shots = process.env.E2E_SHOTS;
let server;
let failures = 0;

function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
  if (!ok) failures++;
}

async function startServer() {
  server = spawn("npx", ["wrangler", "dev", "--port", String(PORT), "--ip", "127.0.0.1", "--persist-to", persist, "--var", `ORIGIN:${ORIGIN}`, "--var", `SETUP_TOKEN:${TOKEN}`], {
    cwd: new URL("../..", import.meta.url).pathname,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("server did not start")), 60_000);
    const on = (d) => { if (String(d).includes("Ready on")) { clearTimeout(t); resolve(); } };
    server.stdout.on("data", on);
    server.stderr.on("data", on);
  });
}
async function stopServer() {
  if (!server) return;
  const exited = new Promise((r) => server.once("exit", r));
  try { process.kill(-server.pid, "SIGTERM"); } catch {}
  await exited;
  await new Promise((r) => setTimeout(r, 500));
  server = undefined;
}

const raw = (path, init = {}) => fetch(`http://127.0.0.1:${PORT}${path}`, init);

async function main() {
  await startServer();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ deviceScaleFactor: shots ? 2 : 1, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const msg = () => page.locator("#msg").innerText();
  const step = async (loc) => {
    const n = await page.evaluate(() => window.__renders || 0);
    await loc.click();
    await page.waitForFunction((n) => (window.__renders || 0) > n, n, { timeout: 15000 });
  };
  const shot = async (n) => shots && page.screenshot({ path: join(shots, n + ".png"), fullPage: true });
  const sim = async (id) => {
    await page.locator(`[data-sim="${id}"]`).click();
    await page.waitForFunction(() => window.__lastSim !== undefined);
    const r = await page.evaluate(() => { const x = window.__lastSim; window.__lastSim = undefined; return x; });
    await page.waitForSelector("[data-sim]");
    return r;
  };

  // ---------- API protection without a browser ----------
  check("state without session is refused", (await raw("/api/state")).status === 401);
  check("POST from a foreign origin is refused", (await raw("/api/kill", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: "{}" })).status === 403);
  check("POST that is not JSON is refused", (await raw("/api/kill", { method: "POST", headers: { origin: ORIGIN, "content-type": "text/plain" }, body: "{}" })).status === 415);
  const csp = (await raw("/basic")).headers.get("content-security-policy") || "";
  check("page sends a strict CSP", csp.includes("default-src 'none'") && csp.includes("frame-ancestors 'none'"));

  // ---------- first-time setup ----------
  await page.goto(ORIGIN + "/basic");
  await page.waitForSelector("#reg");
  await page.fill("#tok", "wrong-token");
  await page.click("#reg");
  await page.waitForFunction(() => document.querySelector("#msg").textContent.length > 0);
  check("wrong setup token is refused", (await msg()).includes("קוד ההקמה שגוי"), await msg());
  await page.fill("#tok", TOKEN);
  await page.click("#reg");
  await page.waitForSelector("#codelist");
  const codes = (await page.locator("#codelist").innerText()).split("\n").map((s) => s.trim()).filter(Boolean);
  check("passkey registered and 10 recovery codes shown once", codes.length === 10, codes.length + " codes");
  await shot("01-recovery-codes");
  await page.click("#done");

  // ---------- organization ----------
  await page.waitForSelector("#boot");
  await page.click("#boot");
  await page.waitForSelector("[data-approve]");
  check("organization created; 10 pilot permission requests pending", (await page.locator("[data-approve]").count()) === 10, await msg());
  const offCount = await page.locator("td", { hasText: /^כבוי$/ }).count();
  check("all 19 agents start off, with no permissions", offCount === 19, offCount + " off");
  await shot("02-org-created");
  while (await page.locator("[data-approve]").count()) {
    await step(page.locator("[data-approve]").first());
    const m = await msg();
    if (!m.includes("אושר")) { console.log("approve said:", m); break; }
  }
  while (await page.locator("[data-apply]").count()) {
    await step(page.locator("[data-apply]").first());
    const m = await msg();
    if (!m.includes("הוחל")) { console.log("apply said:", m); break; }
  }
  check("pilot permissions approved and applied as new versions", (await page.locator("text=אין הרשאות").count()) === 9);
  const PILOTS = ["manager", "marketing_manager", "data_manager", "product_manager", "script_writer", "video_creator", "content_reviewer", "site_analyst", "bug_investigator", "market_research"];
  for (const id of PILOTS) {
    await step(page.locator(`[data-agent="${id}"][data-mode="simulation"]`));
  }
  check("10 pilot agents switched to simulation", (await page.locator("td", { hasText: /^סימולציה$/ }).count()) === 10);

  // ---------- simulations through the real policy gate ----------
  let r = await sim("manager_report");
  check("manager writes a report (simulated)", r.status === "executed" && r.simulated === true, JSON.stringify(r));
  r = await sim("manager_assign");
  check("manager assigns a task to marketing", r.status === "executed");
  r = await sim("manager_assign_bad");
  check("manager cannot assign to an agent outside the list", r.status === "blocked" && r.reason === "target_not_allowed", r.reason);
  r = await sim("site_customers");
  check("site analyst cannot read trainee data", r.status === "blocked" && r.reason === "space_denied", r.reason);
  r = await sim("bug_payment");
  check("bug investigator cannot pay", r.status === "blocked" && r.reason === "not_allowed", r.reason);
  r = await sim("mkt_publish");
  check("publishing asks the owner for approval", r.status === "approval_required");
  await step(page.locator("[data-approve]").first());
  r = await sim("mkt_publish");
  check("after approval the post is published (mock adapter only)", r.status === "executed" && r.simulated === true);
  r = await sim("mkt_publish");
  check("running it again does not publish twice", r.status === "duplicate");
  await shot("03-simulations");

  // ---------- emergency stop ----------
  await page.click("#kill");
  await page.waitForSelector("#resume");
  r = await page.evaluate(async () => (await fetch("/api/simulate/manager_report", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).json());
  check("emergency stop blocks every action on the server", r.status === "blocked" && r.reason === "kill_switch", JSON.stringify(r));
  await shot("04-kill-switch");
  await page.click("#resume");
  await page.waitForSelector("#kill");
  r = await sim("manager_report");
  check("owner resumes with passkey; actions run again", r.status === "executed");

  // ---------- audit ----------
  check("audit chain intact", (await page.locator("text=השרשרת תקינה").count()) === 1);

  // ---------- restart: state must survive ----------
  await stopServer();
  await startServer();
  await page.goto(ORIGIN + "/basic");
  await page.waitForSelector("#kill");
  check("after server restart: still logged in, state kept", (await page.locator("td", { hasText: /^סימולציה$/ }).count()) === 10);
  check("after restart: audit chain still intact", (await page.locator("text=השרשרת תקינה").count()) === 1);
  r = await sim("mkt_publish");
  check("after restart: the published post is still not repeated", r.status === "duplicate");

  // ---------- the home screen: main manager, department managers, agents ----------
  const hudHeaders = (await raw("/")).headers;
  check("HUD is served with a strict CSP (no inline scripts or styles)", (hudHeaders.get("content-security-policy") || "").includes("script-src 'self'") && !(hudHeaders.get("content-security-policy") || "").includes("unsafe"));
  const cspErrors = [];
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused/.test(m.text())) cspErrors.push(m.text()); });
  await page.goto(ORIGIN + "/");
  await page.waitForSelector("#d-mkt .deptbtn");
  const deptReady = () => page.waitForFunction(() => window.__hudIdle());
  check("home shows the main manager and 5 department managers around it", (await page.locator(".dept").count()) === 5 && (await page.locator("#core").count()) === 1);
  check("department cards name the department manager", (await page.locator("#d-mkt").innerText()).includes("מנהל שיווק") && (await page.locator("#d-data").innerText()).includes("מנהל נתונים ומחקר"));
  const status = await page.locator("#status").innerText();
  check("status shows real state: 3 departments and 6 agents in simulation", status.includes("3 מחלקות") && status.includes("6 סוכנים פועלים"), status);
  check("the marketing department is open with its 4 agents", (await page.locator("#dept-h").innerText()).includes("שיווק ומכירות") && (await page.locator(".pagent").count()) === 4 && (await page.locator("#pa-video_creator").innerText()).includes("עורך סרטונים"));
  const goals0 = await page.locator("#goals").innerText();
  check("the owner's weekly goal is shown: 4 posts, counted from real outputs", goals0.includes("פוסטים בשבוע") && goals0.includes("0 מתוך 4") && goals0.includes("מנהל שיווק"), goals0);
  await page.fill("#goaltext", "שלושה סרטונים לשבוע");
  await page.click("#goal button.primary");
  await page.waitForFunction(() => document.querySelector("#chat").innerText.includes("העברתי למנהלי המחלקות"), null, { timeout: 15000 });
  const said1 = await page.locator("#chat").innerText();
  check("the manager answers in the chat: all 13 steps ran", said1.includes("13 צעדים בוצעו") && !said1.includes("נחסמו"), said1.slice(-90));
  await page.waitForFunction(() => document.querySelector(".packet.go, .packet.back"), null, { timeout: 15000 });
  check("work moving between managers lights a packet on the line", true);
  await deptReady();
  const steps = (await page.evaluate(() => window.__hudSteps())).join(" | ");
  check("'thinking now' shows the real steps in Hebrew, through the department managers", steps.includes("מנהל ראשי · הקצאת משימה ← מנהל שיווק") && steps.includes("מנהל שיווק · הקצאת משימה ← כותב תסריטים") && steps.includes("מנהל נתונים ומחקר · הקצאת משימה ← מנתח אתר"), steps.slice(0, 160));
  await page.waitForFunction(() => document.querySelector("#outputs").innerText.includes("סיכום · מנהל ראשי"), null, { timeout: 15000 });
  check("outputs come from what the agents really finished", (await page.locator("#outputs").innerText()).includes("טיוטה בסימולציה"));
  await page.click('#outputs details:first-child summary');
  await page.waitForTimeout(3500);
  const body1 = await page.locator("#outputs details:first-child .obody").innerText();
  check("an output opens to its content, and stays open across refreshes", body1.includes("13 צעדים בוצעו") && body1.includes("שלושה סרטונים לשבוע") && await page.locator("#outputs details:first-child").evaluate((d) => d.open), body1.slice(0, 80));
  await shot("05-home-goal");
  await page.click('[data-act="open-dept"][data-id="data"]');
  await page.waitForFunction(() => document.querySelector("#dept-h").innerText.includes("נתונים ומחקר") && document.querySelector("#pa-site_analyst"));
  check("opening a department shows its manager and agents", (await page.locator("#pm").innerText()).includes("מנהל נתונים ומחקר"));
  await page.click('#pa-site_analyst [data-act="agent-switch"]');
  await page.waitForFunction(() => document.querySelector('#pa-site_analyst [data-act="agent-switch"]')?.getAttribute("aria-checked") === "false");
  check("an agent switch turns one agent off", true);
  await page.fill("#goaltext", "בדיקה עם מנתח כבוי");
  await page.click("#goal button.primary");
  await page.waitForFunction(() => document.querySelector("#chat").innerText.includes("1 נחסמו"), null, { timeout: 15000 });
  check("an agent that is off is blocked by the server, and the manager says so", true);
  await deptReady();
  await page.click('#d-data [data-act="dept-switch"]');
  await page.waitForFunction(() => document.querySelector('#d-data [data-act="dept-switch"]')?.getAttribute("aria-checked") === "false");
  check("a department switch pauses the department manager", (await page.locator("#d-data").innerText()).includes("המחלקה כבויה"));
  await page.click('#d-data [data-act="dept-switch"]');
  await page.waitForFunction(() => document.querySelector('#d-data [data-act="dept-switch"]')?.getAttribute("aria-checked") === "true");
  await page.click('#pa-site_analyst [data-act="agent-switch"]');
  await page.waitForFunction(() => document.querySelector('#pa-site_analyst [data-act="agent-switch"]')?.getAttribute("aria-checked") === "true");
  // The department switch paused every agent in it: market research comes back on by hand too.
  await page.click('#pa-market_research [data-act="agent-switch"]');
  await page.waitForFunction(() => document.querySelector('#pa-market_research [data-act="agent-switch"]')?.getAttribute("aria-checked") === "true");
  check("switching the department and the agent back on", (await page.locator("#status").innerText()).includes("6 סוכנים פועלים"));
  await page.click('[data-act="kill"]');
  await page.waitForFunction(() => document.body.classList.contains("halt"));
  check("emergency stop from the home screen turns the whole screen to halt", !(await page.locator("#haltbar").isHidden()) && (await page.locator("#status").innerText()).includes("עצירת חירום"));
  await shot("06-home-halt");
  await page.click('[data-act="resume"]');
  await page.waitForFunction(() => !document.body.classList.contains("halt"));
  check("resume from the home screen", true);

  // ---------- owner decisions at work ----------
  await page.waitForFunction(() => document.querySelector("#need").innerText.includes("התראות"), null, { timeout: 8000 });
  const need1 = await page.locator("#need").innerText();
  check("blocked-by-policy actions raise an immediate alert in 'needs you'", need1.includes("נחסם במדיניות"), need1.slice(0, 160));
  await page.click('[data-act="alerts-seen"]');
  await page.waitForFunction(() => !document.querySelector("#need").innerText.includes("התראות"));
  check("'seen' clears the alerts", true);
  await page.click('[data-act="report-now"][data-id="daily"]');
  await page.waitForFunction(() => document.querySelector("#reports").innerText.includes("דוח יומי"), null, { timeout: 8000 });
  await page.click("#reports details:first-child summary");
  const rep1 = await page.locator("#reports details:first-child .obody").innerText();
  check("the daily report is built from real records: actions, goal, budget in shekels", rep1.includes("סימולציה") && rep1.includes("פעולות שבוצעו") && rep1.includes("מתוך 200 ₪") && rep1.includes("יעד השבוע"), rep1.slice(0, 160));
  await page.click("#addgoal summary");
  await page.fill("#g-title", "תסריטים לבדיקה");
  await page.selectOption("#g-metric", "scripts");
  await page.fill("#g-target", "5");
  await page.click("#goalform button");
  await page.waitForFunction(() => document.querySelector("#goals").innerText.includes("תסריטים לבדיקה"));
  const g2 = await page.locator("#goals").innerText();
  check("the owner adds a goal; progress is counted from outputs this week", /תסריטים לבדיקה[\s\S]*[12] מתוך 5/.test(g2), g2);
  await page.click('#goals .goal:last-child [data-act="goal-del"]');
  await page.waitForFunction(() => !document.querySelector("#goals").innerText.includes("תסריטים לבדיקה"));
  check("the owner deletes a goal", true);
  await page.click('[data-act="tab"][data-id="settings"]');
  const set1 = await page.locator("#tab-settings").innerText();
  check("settings show the decisions: 200 ₪ cap, schedule, retention", set1.includes("200 ₪") && set1.includes("דוח יומי") && set1.includes("א׳, ג׳, ה׳, ש׳") && set1.includes("90 יום") && set1.includes("נשמר לתמיד"), set1.slice(0, 200));
  await page.click('[data-act="content-run"]');
  await page.waitForFunction(() => document.querySelector("#msg").innerText.includes("הפוסט מחכה לאישורך"), null, { timeout: 15000 });
  await page.click('[data-act="tab"][data-id="home"]');
  await page.waitForFunction(() => document.querySelector("#outputs").innerText.includes("מחכה לאישורך"));
  check("a content day: the post waits for the owner, nothing published by itself", (await page.locator("#need").innerText()).includes("פרסום ברשתות"));
  await page.click('#need [data-act="approve"]');
  await page.waitForFunction(() => document.querySelector("#outputs").innerText.includes("פורסם בסימולציה"), null, { timeout: 8000 });
  await page.waitForFunction(() => document.querySelector("#goals").innerText.includes("1 מתוך 4"), null, { timeout: 8000 });
  check("after approval the post is published in simulation and counts toward the goal", true);
  await page.click('[data-act="tab"][data-id="depts"]');
  await page.fill("#w-role", "מעצב תמונות");
  await page.selectOption("#w-dept", "mkt");
  await page.fill("#w-prompt", "תמונות לפי בקשה");
  await page.click("#newagent button");
  await page.waitForFunction(() => document.querySelector("#msg").innerText.includes("הסוכן נוצר כבוי"), null, { timeout: 8000 });
  await page.waitForFunction(() => document.querySelector("#tab-depts").innerText.includes("מעצב תמונות"));
  check("wizard: a new agent is created off, and its permissions wait for approval", (await page.locator("#msg").innerText()).includes("2 בקשות"));
  await page.fill("#w-dname", "לוגיסטיקה");
  await page.click("#newdept button");
  await page.waitForFunction(() => document.querySelector("#msg").innerText.includes("המחלקה נוצרה"), null, { timeout: 8000 });
  await page.click('[data-act="tab"][data-id="home"]');
  await page.waitForFunction(() => document.querySelectorAll(".dept").length === 6);
  check("wizard: the new department appears on the map with its manager", (await page.locator(".dept").last().innerText()).includes("מנהל לוגיסטיקה"));
  await shot("08-home-decisions");
  // ---------- inspiration: competitors, bank, weekly report ----------
  await page.click('[data-act="tab"][data-id="ideas"]');
  await page.click("#p-comps details summary");
  await page.fill("#c-name", "מתחרה לדוגמה");
  await page.fill("#c-links", "https://www.instagram.com/example\nhttps://www.youtube.com/@example");
  await page.click("#compform button");
  await page.waitForFunction(() => document.querySelector("#p-comps").innerText.includes("מתחרה לדוגמה"));
  const comp = await page.locator("#p-comps").innerText();
  check("a competitor is added with labelled links and the public ad library", comp.includes("אינסטגרם") && comp.includes("יוטיוב") && comp.includes("מודעות פעילות במטא"), comp.slice(0, 160));
  check("competitor links open outside, without passing our page", (await page.locator('#p-comps a.ext').first().getAttribute("rel")).includes("noopener"));
  await page.click("#p-comps .comp details summary");
  const ta = page.locator("#p-comps form.compedit textarea");
  await ta.fill((await ta.inputValue()) + "\nhttps://www.tiktok.com/@example");
  await page.locator("#p-comps form.compedit [name=note]").fill("מאמנת אונליין");
  await page.click("#p-comps form.compedit button");
  await page.waitForFunction(() => document.querySelector("#p-comps .comp").innerText.includes("טיקטוק"));
  const comp2 = await page.locator("#p-comps").innerText();
  check("a competitor can be edited after it was added: another link and a note", comp2.includes("טיקטוק") && comp2.includes("אינסטגרם") && comp2.includes("מאמנת אונליין"), comp2.replace(/\s+/g, " ").slice(0, 400));
  await page.click("#p-bank details summary");
  await page.fill("#i-url", "https://www.instagram.com/p/abc");
  await page.fill("#i-title", "שלוש טעויות באימון");
  await page.selectOption("#i-comp", { label: "מתחרה לדוגמה" });
  await page.fill("#i-hook", "רוב האנשים עושים את זה לא נכון");
  await page.fill("#i-note", "פתיחה עם בעיה מוכרת");
  await page.click("#ideaform button");
  await page.waitForFunction(() => document.querySelector("#p-bank").innerText.includes("שלוש טעויות באימון"));
  check("a post that worked is saved in the inspiration bank, waiting for a script", (await page.locator("#p-bank").innerText()).includes("ממתין לתסריט"));
  await page.click('[data-act="research-run"]');
  await page.waitForFunction(() => document.querySelector("#msg").innerText.includes("דוח ההשראה מוכן"), null, { timeout: 15000 });
  await page.waitForFunction(() => document.querySelector("#irep").innerText.includes("דוח השראה"));
  await page.click("#irep details summary");
  const irep = await page.locator("#irep .obody").innerText();
  check("the inspiration report sums up the bank: formats, hooks, no copying", irep.includes("סרטון קצר (1)") && irep.includes("רוב האנשים עושים את זה לא נכון") && irep.includes("לא מעתיקים תוכן"), irep.slice(0, 200));
  await page.waitForFunction(() => window.__hudIdle());
  const steps2 = (await page.evaluate(() => window.__hudSteps())).join(" | ");
  check("the report travels through the managers to the script writer", steps2.includes("מנהל נתונים ומחקר · הקצאת משימה ← מחקר שוק ומתחרים") && steps2.includes("מנהל שיווק · הקצאת משימה ← כותב תסריטים"), steps2.slice(-200));
  await shot("09-ideas");
  await page.click('[data-act="tab"][data-id="home"]');
  await page.waitForTimeout(1500);
  const visible = (await page.evaluate(() => document.querySelector(".wrap").innerText)).replace(/https?:\/\/\S+/g, "");
  const latin = (visible.match(/[A-Za-z]{2,}/g) || []);
  check("home text is Hebrew only (no English words)", latin.length === 0, latin.slice(0, 8).join(","));
  const fit = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("desktop: nothing sticks out sideways", fit <= 1, String(fit));
  for (const tab of ["chat", "depts", "ideas", "social", "approvals", "audit", "settings"]) {
    await page.click(`[data-act="tab"][data-id="${tab}"]`);
    await page.waitForSelector(`#tab-${tab} .hud`);
    const tt = (await page.locator(`#tab-${tab}`).innerText()).replace(/https?:\/\/\S+/g, "");
    const l2 = tt.match(/[A-Za-z]{2,}/g) || [];
    check(`tab "${tab}" opens and is Hebrew only`, l2.length === 0, l2.slice(0, 5).join(","));
  }
  // ---------- carousel post and automatic private reply ----------
  await page.click('[data-act="tab"][data-id="social"]');
  await page.waitForSelector("#carouselform");
  const pics = await page.evaluate(() => [0, 1, 2].map((i) => {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
    const g = c.getContext("2d"); g.fillStyle = ["#111", "#E11D2E", "#333"][i]; g.fillRect(0, 0, 1080, 1350);
    return c.toDataURL("image/png").split(",")[1];
  }));
  await page.setInputFiles("#cr-files", pics.map((b, i) => ({ name: `s${i + 1}.png`, mimeType: "image/png", buffer: Buffer.from(b, "base64") })));
  await page.waitForFunction(() => document.querySelectorAll("#tab-social .slide img").length === 3, null, { timeout: 15000 });
  const img1 = await page.locator("#tab-social .slide img").first().getAttribute("src");
  const served = await page.evaluate(async (u) => { const r = await fetch(u); return r.headers.get("content-type") + " " + (await r.arrayBuffer()).byteLength; }, img1);
  check("slides are uploaded, converted to JPEG and served for Instagram", served.startsWith("image/jpeg") && Number(served.split(" ")[1]) > 1000, served);
  check("an image upload from a foreign origin is refused", (await raw("/api/media", { method: "POST", headers: { origin: "https://evil.example", "content-type": "image/jpeg" }, body: "x" })).status === 403);
  await page.click('#tab-social [data-act="slide-del"][data-id="2"]');
  check("a slide can be removed before sending", (await page.locator("#tab-social .slide").count()) === 2);
  await page.fill("#cr-caption", "המתאמן שלך לא עזב בגלל התוכנית.");
  await page.click("#carouselform .btn.primary");
  await page.waitForFunction(() => document.querySelector("#msg").textContent.includes("נשלח לאישור"));
  await page.click('[data-act="tab"][data-id="approvals"]');
  await page.waitForSelector("#tab-approvals .thumbs img");
  const apText = await page.locator("#tab-approvals").innerText();
  check("the approval shows the slides, the caption and the reply word", (await page.locator("#tab-approvals .thumbs img").count()) === 2 && apText.includes("המתאמן שלך לא עזב") && apText.includes("״תוכנית״"));
  await page.locator('#tab-approvals [data-act="approve"]').first().click();
  await page.waitForFunction(() => /פורסם|אושר/.test(document.querySelector("#msg").textContent), null, { timeout: 15000 });
  check("after approval the carousel is published (mock adapter only)", (await msg()).includes("פורסם בסימולציה"), await msg());
  await page.click('[data-act="tab"][data-id="social"]');
  await page.waitForSelector("#replyform");
  check("the reply message starts with the approved text", (await page.inputValue("#rp-msg")).startsWith("היי, תודה שהגבת!"));
  await page.check("#rp-on");
  await page.fill("#rp-cap", "50");
  await page.click("#replyform .btn.primary");
  await page.waitForFunction(() => document.querySelector("#msg").textContent.includes("הגדרות המענה נשמרו"), null, { timeout: 15000 });
  await page.waitForSelector("#tryform");
  await page.fill("#try-text", "״תוכנית״!");
  await page.click("#tryform .btn");
  await page.waitForFunction(() => document.querySelector("#msg").textContent.includes("תוצאת הניסיון"));
  const try1 = await msg();
  await page.fill("#try-text", "מחיר?");
  await page.click("#tryform .btn");
  await page.waitForFunction((a) => document.querySelector("#msg").textContent !== a, try1);
  const try2 = await msg();
  check("a comment with the word gets one private reply (simulated)", try1.includes("נשלח"), try1);
  check("a comment without the word gets nothing", !try2.includes("נשלח"), try2);
  const hook = await raw("/webhooks/instagram", { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=00" }, body: "{}" });
  check("an unsigned Instagram notification is refused", hook.status === 401 || hook.status === 403 || hook.status === 503, String(hook.status));
  await shot("10-social");
  check("the departments tab shows who reports to whom", (await page.locator("#tab-depts").innerText()).includes("מדווח למנהל נתונים ומחקר"));
  await page.click('[data-act="tab"][data-id="home"]');
  check("no CSP violations on the home screen", cspErrors.length === 0, cspErrors[0] || "");
  await page.waitForTimeout(400);
  await shot("07-home");
  await page.goto(ORIGIN + "/basic");
  await page.waitForSelector("#logout");

  // ---------- phone layout ----------
  const { devices } = require("playwright");
  const mctx = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
  const mp = await mctx.newPage();
  await mp.goto(ORIGIN + "/");
  await mp.waitForSelector("#mdepts .mdept");
  const m = await mp.evaluate(() => {
    const vis = (sel) => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0; };
    const y = (sel) => document.querySelector(sel).getBoundingClientRect().top;
    const btns = [...document.querySelectorAll("#tabs button")].map((b) => b.getBoundingClientRect().height);
    const nav = document.querySelector("#tabs").getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, map: vis("#map"), list: vis("#mdepts"), depts: document.querySelectorAll("#mdepts .mdept").length, bigmic: vis("#bigmic"),
      bar: Math.abs(nav.bottom - window.innerHeight) < 2, btnMin: Math.min(...btns), order: y("#p-talk") < y("#p-need") && y("#p-need") < y("#p-mdepts") && y("#p-mdepts") < y("#p-out") };
  });
  check("phone: no horizontal scrolling", m.overflow <= 1, String(m.overflow));
  check("phone: a department list replaces the big map", !m.map && m.list && m.depts === 6);
  check("phone: the brain is the big talk button", m.bigmic);
  check("phone: tabs at the bottom, large enough to tap", m.bar && m.btnMin >= 44, String(m.btnMin));
  check("phone: order is talk, needs you, departments, outputs", m.order);
  if ((await mp.locator('#m-mkt [aria-expanded="true"]').count())) await mp.click('#m-mkt [data-act="open-dept"]');
  await mp.click('#m-data [data-act="open-dept"]');
  await mp.waitForFunction(() => document.querySelector("#m-data")?.innerText.includes("מנתח אתר"));
  check("phone: tapping a department opens its agents with switches", (await mp.locator('#m-data .msub [role="switch"]').count()) === 3);
  const mtext = (await mp.evaluate(() => document.querySelector(".wrap").innerText)).replace(/https?:\/\/\S+/g, "");
  const ml = mtext.match(/[A-Za-z]{2,}/g) || [];
  check("phone: Hebrew only", ml.length === 0, ml.slice(0, 5).join(","));
  const man = await (await raw("/manifest.webmanifest")).json();
  check("installable: app manifest with icons", man.display === "standalone" && man.icons.length >= 2 && (await raw("/icons/icon-192.png")).status === 200);
  if (shots) { await mp.screenshot({ path: join(shots, "11-phone-top.png") }); await mp.screenshot({ path: join(shots, "12-phone-full.png"), fullPage: true }); }
  // ---------- the chat with the main manager (no brain here: quick requests only) ----------
  await mp.click('[data-act="tab"][data-id="chat"]');
  await mp.waitForSelector("#cm-in");
  await mp.click('#tab-chat [data-act="cm-send"][data-text="התסריט של היום"]');
  await mp.waitForSelector("#cm-feed .cm-card", { timeout: 15000 });
  const cm = await mp.evaluate(() => ({ card: document.querySelector("#cm-feed .cm-card b")?.textContent || "", mine: document.querySelector("#cm-feed .cm-b.me")?.textContent || "", overflow: document.documentElement.scrollWidth - innerWidth }));
  check("phone chat: asking for today's script brings the script card", cm.card.includes("תסריט") && cm.mine.includes("התסריט של היום"), cm.card);
  check("phone chat: no horizontal scrolling", cm.overflow <= 1, String(cm.overflow));
  await mp.click('#tab-chat [data-act="cm-open"]');
  check("phone chat: open full shows the whole draft", (await mp.locator("#cm-feed .cm-card .cm-cb p").count()) > 1);
  await mp.fill("#cm-in", "תשלח לי את הדוגמה");
  await mp.press("#cm-in", "Enter");
  await mp.waitForFunction(() => document.querySelector("#cm-feed")?.innerText.includes("לאיזו דוגמה התכוונת"), null, { timeout: 15000 });
  check("phone chat: an unclear request gets a question with choices", (await mp.locator("#cm-feed .cm-opts .cmchip").count()) >= 3);
  if (shots) await mp.screenshot({ path: join(shots, "13-phone-chat.png") });
  await mctx.close();

  // ---------- voice (browser speech; recognition and synthesis are simulated here) ----------
  const vpage = await ctx.newPage();
  await vpage.addInitScript(() => {
    window.__said = [];
    window.__next = "";
    window.__voices = [];
    const V = [{ name: "קול א", lang: "he-IL", voiceURI: "he-a" }, { name: "קול ב", lang: "he-IL", voiceURI: "he-b" }];
    const synth = { speak: (u) => { window.__said.push(u.text); window.__voices.push(u.voice?.voiceURI + "@" + u.rate); }, cancel: () => {}, getVoices: () => V };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    class FakeRec {
      start() {
        setTimeout(() => {
          const alt = { transcript: window.__next, confidence: 0.92 };
          const res = Object.assign([alt], { isFinal: true });
          this.onresult?.({ resultIndex: 0, results: [res] });
          this.onend?.();
        }, 60);
      }
      stop() { this.onend?.(); }
    }
    window.SpeechRecognition = FakeRec;
  });
  await vpage.goto(ORIGIN + "/");
  await vpage.waitForSelector('.mic[data-act="voice-toggle"]');
  const talk = async (phrase) => {
    await vpage.evaluate((p) => { window.__said = []; window.__next = p; }, phrase);
    await vpage.click('.mic[data-act="voice-toggle"]');
    await vpage.waitForFunction(() => window.__said.length > 0, null, { timeout: 10000 });
    return vpage.evaluate(() => window.__said.join(" | "));
  };
  let said = await talk("מה המצב");
  check("voice: a status question gets a spoken answer", said.includes("3 מתוך 5 מחלקות פועלות"), said);
  said = await talk("תאשר את הבקשה");
  check("voice: approvals by voice are refused", said.includes("אישורים לא נעשים בקול"), said);
  said = await talk("אה");
  check("voice: unclear speech asks to repeat", said.includes("לא הבנתי"), said);
  said = await talk("להכין סיכום חודשי");
  check("voice: a goal is repeated back and waits for confirmation", said.includes("הבנתי שהמטרה היא") && (await vpage.locator('[data-act="voice-confirm"]').count()) === 1);
  await vpage.evaluate(() => { window.__said = []; });
  await vpage.click('[data-act="voice-confirm"]');
  await vpage.waitForFunction(() => window.__said.some((x) => x.includes("קיבלתי")), null, { timeout: 15000 });
  check("voice: after confirmation the goal runs and the manager answers", true, (await vpage.evaluate(() => window.__said.join(" "))).slice(0, 80));
  await vpage.click('[data-act="tab"][data-id="settings"]');
  await vpage.waitForSelector("#vset");
  await vpage.locator(".vset summary").click();
  await vpage.selectOption("#voicesel", "he-b");
  await vpage.locator("#vrate").evaluate((el) => { el.value = "1.2"; el.dispatchEvent(new Event("change", { bubbles: true })); });
  await vpage.evaluate(() => { window.__voices = []; });
  await vpage.click('[data-act="voice-test"]');
  const used = await vpage.evaluate(() => window.__voices.at(-1));
  check("voice: the chosen voice and speed are used", used === "he-b@1.2", used);
  const kept = await vpage.evaluate(() => [localStorage.getItem("cc_voice"), localStorage.getItem("cc_rate")].join(","));
  check("voice: the choice is remembered on this device", kept === "he-b,1.2", kept);
  const vtext = ((await vpage.locator("#p-voiceset").innerText()) + (await vpage.locator("#p-talk").count() ? "" : "")).replace(/https?:\/\/\S+/g, "");
  const vl = vtext.match(/[A-Za-z]{2,}/g) || [];
  check("voice panel is Hebrew only", vl.length === 0, vl.join(","));
  await vpage.close();

  // ---------- external assistant (OAuth 2.1 + MCP), as Meta Muse would connect ----------
  const prm = await (await raw("/.well-known/oauth-protected-resource")).json();
  const asm = await (await raw("/.well-known/oauth-authorization-server")).json();
  check("MCP discovery metadata is published", prm.resource === ORIGIN + "/mcp" && asm.code_challenge_methods_supported.includes("S256") && asm.registration_endpoint === ORIGIN + "/oauth/register");
  const noTok = await raw("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  check("MCP without a token is refused and points to the metadata", noTok.status === 401 && (noTok.headers.get("www-authenticate") || "").includes("resource_metadata"));
  const badReg = await raw("/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "x", redirect_uris: ["http://evil.example/cb"] }) });
  check("registration refuses a non-https redirect", badReg.status === 400);
  const REDIR = "https://assistant.example/callback";
  const reg = await (await raw("/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "עוזר בדיקה", redirect_uris: [REDIR] }) })).json();
  const crypto = await import("node:crypto");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  const authUrl = `${ORIGIN}/oauth/authorize?response_type=code&client_id=${reg.client_id}&redirect_uri=${encodeURIComponent(REDIR)}&code_challenge=${challenge}&code_challenge_method=S256&state=xyz`;
  let landed = null;
  await page.route("https://assistant.example/**", (route) => { landed = route.request().url(); return route.fulfill({ status: 200, body: "ok" }); });
  await page.goto(authUrl);
  check("consent page names the assistant", (await page.locator("main").innerText()).includes("עוזר בדיקה"));
  await shot("08-consent");
  await page.click("#ok");
  await page.waitForFunction(() => location.hostname === "assistant.example", null, { timeout: 15000 }).catch(() => {});
  const back = new URL(landed || "https://x/");
  check("owner approves with passkey; assistant gets a code", !!back.searchParams.get("code") && back.searchParams.get("state") === "xyz");
  const form = (o) => new URLSearchParams(o).toString();
  const tokRes = await raw("/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "authorization_code", code: back.searchParams.get("code"), redirect_uri: REDIR, client_id: reg.client_id, code_verifier: verifier }) });
  const tok = await tokRes.json();
  check("code + PKCE verifier give an access token", tokRes.status === 200 && !!tok.access_token && !!tok.refresh_token);
  const reuse = await raw("/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "authorization_code", code: back.searchParams.get("code"), redirect_uri: REDIR, client_id: reg.client_id, code_verifier: verifier }) });
  check("a code cannot be used twice", reuse.status === 400);
  let rid = 1;
  const rpc = async (method, params) => (await raw("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + tok.access_token }, body: JSON.stringify({ jsonrpc: "2.0", id: rid++, method, params }) })).json();
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "1" } });
  check("MCP initialize", init.result?.serverInfo?.name === "protrack-control");
  const tl = await rpc("tools/list", {});
  const names = (tl.result?.tools || []).map((t) => t.name);
  check("MCP lists exactly the 9 allowed tools; no approve/activate/resume/publish", names.length === 9 && !names.some((n) => /approve|reject|activate|resume|policy|publish/.test(n)), names.join(","));
  const ot = (await rpc("tools/call", { name: "open_tasks", arguments: {} })).result;
  check("assistant reads open tasks (Hebrew)", !ot.isError && ot.content[0].text.includes("יעדי השבוע"), ot.content[0].text.slice(0, 200));
  const call = async (name, args = {}) => (await rpc("tools/call", { name, arguments: args })).result;
  let r1 = await call("get_status");
  check("assistant reads status (Hebrew)", !r1.isError && r1.content[0].text.includes("סוכני פיילוט"), r1.content[0].text.split("\n")[0]);
  r1 = await call("send_goal_to_manager", { text: "להכין סיכום שבועי" });
  check("assistant sends a goal; steps run through the gate", !r1.isError && r1.content[0].text.includes("המנהל הראשי קיבל"));
  r1 = await call("set_agent_mode", { agent_id: "bug_investigator", mode: "paused" });
  check("assistant can pause an agent", !r1.isError);
  r1 = await call("set_agent_mode", { agent_id: "bug_investigator", mode: "simulation" });
  check("assistant cannot switch an agent on", r1.isError === true);
  r1 = await call("emergency_stop", { reason: "בדיקה" });
  check("assistant can engage the emergency stop", !r1.isError);
  r1 = await call("send_goal_to_manager", { text: "בזמן עצירה" });
  check("during the stop the assistant cannot run a goal", r1.isError === true);
  await page.goto(ORIGIN + "/");
  await page.waitForFunction(() => document.body.classList.contains("halt"));
  await page.click('[data-act="tab"][data-id="settings"]');
  await page.waitForFunction(() => document.querySelector("#assistants")?.innerText.includes("עוזר בדיקה"));
  check("HUD shows the stop and the connected assistant", true);
  await page.click('[data-act="resume"]');
  await page.waitForFunction(() => !document.body.classList.contains("halt"));
  await page.click('[data-act="revoke"]');
  await page.waitForFunction(() => document.querySelector("#assistants")?.innerText.includes("אין עוזרים מחוברים"));
  const after = await raw("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + tok.access_token }, body: JSON.stringify({ jsonrpc: "2.0", id: 99, method: "tools/list" }) });
  check("after disconnect from the HUD, the token stops working", after.status === 401);
  const ref = await raw("/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "refresh_token", refresh_token: tok.refresh_token, client_id: reg.client_id }) });
  check("and the refresh token is revoked too", ref.status === 400);
  // approve from the control center (in-app browsers without passkeys)
  const reg2 = await (await raw("/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "עוזר בתוך אפליקציה", redirect_uris: [REDIR] }) })).json();
  const v2 = crypto.randomBytes(32).toString("base64url");
  const c2 = crypto.createHash("sha256").update(v2).digest("base64url");
  const appCtx = await browser.newContext(); // no passkey, no session: like a webview inside another app
  const appPage = await appCtx.newPage();
  let landed2 = null;
  await appPage.route("https://assistant.example/**", (route) => { landed2 = route.request().url(); return route.fulfill({ status: 200, body: "ok" }); });
  await appPage.goto(`${ORIGIN}/oauth/authorize?response_type=code&client_id=${reg2.client_id}&redirect_uri=${encodeURIComponent(REDIR)}&code_challenge=${c2}&code_challenge_method=S256&state=app`);
  await appPage.click("#remote-btn");
  await appPage.waitForFunction(() => /\d{3} \d{3}/.test(document.querySelector("#code")?.textContent || ""));
  const shownCode = (await appPage.locator("#code").innerText()).trim();
  await shot("09-consent-remote");
  await page.waitForFunction((c) => (document.querySelector("#pendingbar")?.innerText || "").includes(c), shownCode, { timeout: 15000 });
  check("the HUD shows the pending connection at the top, with the same code", !(await page.locator("#pendingbar").isHidden()), shownCode);
  await shot("10-hud-pending");
  await page.click('[data-act="pending-approve"]');
  await appPage.waitForFunction(() => location.hostname === "assistant.example", null, { timeout: 20000 }).catch(() => {});
  const back2 = new URL(landed2 || "https://x/");
  const tok2r = await raw("/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form({ grant_type: "authorization_code", code: back2.searchParams.get("code") || "", redirect_uri: REDIR, client_id: reg2.client_id, code_verifier: v2 }) });
  check("approving in the HUD lets the in-app page continue; the assistant gets a token", tok2r.status === 200 && back2.searchParams.get("state") === "app");
  const stale = (await raw("/oauth/pending/status", { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ id: "pr_nope", secret: "x" }) })).status;
  check("a pending request cannot be read without its secret", stale === 404);
  await appCtx.close();
  await page.waitForFunction(() => (document.querySelector("#assistants")?.innerText || "").includes("עוזר בתוך אפליקציה"));
  await page.click('[data-act="revoke"]');
  await page.waitForFunction(() => !(document.querySelector("#assistants")?.innerText || "").includes("עוזר בתוך אפליקציה"));

  // personal key (for assistants without OAuth login)
  await page.click('[data-act="newkey"]');
  await page.waitForFunction(() => /pcc_/.test(document.querySelector("#assistants")?.innerText || ""));
  const pkey = (await page.locator("#assistants .confirm .url").innerText()).trim();
  const pk = await (await raw("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + pkey }, body: JSON.stringify({ jsonrpc: "2.0", id: 5, method: "tools/list" }) })).json();
  check("a personal key created in the HUD works for MCP", (pk.result?.tools || []).length === 9);
  const pre = await raw("/mcp", { method: "OPTIONS", headers: { origin: "https://assistant.example", "access-control-request-method": "POST", "access-control-request-headers": "authorization, content-type" } });
  check("browser-based assistants pass CORS preflight", pre.status === 204 && pre.headers.get("access-control-allow-origin") === "*");
  await page.click('[data-act="hidekey"]');
  await page.waitForFunction(() => document.querySelector("#assistants")?.innerText.includes("פנייה בלי הרשאה תקפה"));
  check("the HUD shows recent connection attempts, including unauthorized ones", true);
  await page.click('[data-act="revoke"]');
  await page.waitForFunction(() => document.querySelector("#assistants")?.innerText.includes("אין עוזרים מחוברים"));
  const pk2 = await raw("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + pkey }, body: JSON.stringify({ jsonrpc: "2.0", id: 6, method: "tools/list" }) });
  check("a disconnected personal key stops working", pk2.status === 401);
  await page.click('[data-act="tab"][data-id="depts"]');
  await page.locator('#tab-depts [data-id="bug_investigator"][data-mode="simulation"]').click();
  await page.waitForFunction(() => document.querySelector('#tab-depts [data-id="bug_investigator"][data-mode="simulation"]')?.getAttribute("aria-pressed") === "true");
  await page.goto(ORIGIN + "/basic");
  await page.waitForSelector("#logout");

  // ---------- logout, passkey login, recovery code ----------
  await page.click("#logout");
  await page.waitForSelector("#login");
  await page.click("#login");
  await page.waitForSelector("#kill");
  check("login with passkey", true);
  await page.click("#logout");
  await page.waitForSelector("#login");
  await page.locator("summary").click();
  await page.fill("#rc", codes[0]);
  await page.click("#rcgo");
  await page.waitForSelector("#kill");
  check("login with a recovery code", (await msg()).includes("נותרו 9"), await msg());
  await page.click("#logout");
  await page.waitForSelector("#login");
  await page.locator("summary").click();
  await page.fill("#rc", codes[0]);
  await page.click("#rcgo");
  await page.waitForFunction(() => document.querySelector("#msg").className === "err");
  check("the same recovery code cannot be used twice", (await msg()).includes("שגוי או שכבר נוצל"), await msg());

  await browser.close();
}

main()
  .catch((e) => { console.error(e); failures++; })
  .finally(async () => {
    await stopServer();
    rmSync(persist, { recursive: true, force: true });
    console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
    process.exit(failures ? 1 : 0);
  });
