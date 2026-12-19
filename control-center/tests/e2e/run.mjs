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
  check("organization created; 4 pilot permission requests pending", (await page.locator("[data-approve]").count()) === 4, await msg());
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
  check("pilot permissions approved and applied as new versions", (await page.locator("text=אין הרשאות").count()) === 15);
  for (const id of ["manager", "marketing_manager", "site_analyst", "bug_investigator"]) {
    await step(page.locator(`[data-agent="${id}"][data-mode="simulation"]`));
  }
  check("4 pilot agents switched to simulation", (await page.locator("td", { hasText: /^סימולציה$/ }).count()) === 4);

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
  check("after server restart: still logged in, state kept", (await page.locator("td", { hasText: /^סימולציה$/ }).count()) === 4);
  check("after restart: audit chain still intact", (await page.locator("text=השרשרת תקינה").count()) === 1);
  r = await sim("mkt_publish");
  check("after restart: the published post is still not repeated", r.status === "duplicate");

  // ---------- the HUD (stage C) ----------
  const hudHeaders = (await raw("/")).headers;
  check("HUD is served with a strict CSP (no inline scripts or styles)", (hudHeaders.get("content-security-policy") || "").includes("script-src 'self'") && !(hudHeaders.get("content-security-policy") || "").includes("unsafe"));
  const cspErrors = [];
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused/.test(m.text())) cspErrors.push(m.text()); });
  await page.goto(ORIGIN + "/");
  await page.waitForSelector("#node-mkt .nm");
  check("HUD shows the 6 department slots and the core", (await page.locator(".node").count()) === 6 && (await page.locator("#core").count()) === 1);
  check("HUD shows real state: 4/4 pilots in simulation", (await page.locator("#kpis").innerText()).includes("4/4"));
  await page.fill("#goaltext", "להכין קמפיין לחנוכה");
  await page.click("#goal button");
  await page.waitForSelector("#hot line", { timeout: 10000 });
  check("a goal to the manager lights a transfer line", true);
  await page.waitForFunction(() => document.querySelector("#log").innerText.includes("כתיבת דוח"), null, { timeout: 30000 });
  const logText = await page.locator("#log").innerText();
  check("manager log shows the real steps in Hebrew", logText.includes("הקצאת משימה") && logText.includes("מנהל שיווק"), logText.slice(0, 120));
  await shot("05-hud-goal");
  await page.click("#node-data");
  await page.waitForFunction(() => document.querySelector("#sector").innerText.includes("מנתח אתר"));
  check("selecting a department shows its agents", true);
  await page.locator('#sector [data-id="site_analyst"][data-mode="off"]').click();
  await page.waitForFunction(() => document.querySelector('#sector [data-id="site_analyst"][data-mode="off"]')?.getAttribute("aria-pressed") === "true");
  await page.fill("#goaltext", "בדיקה עם מנתח כבוי");
  await page.click("#goal button");
  await page.waitForFunction(() => document.querySelector("#log").innerText.includes("נחסם: הסוכן כבוי"), null, { timeout: 30000 });
  check("an agent that is off shows as blocked in the HUD", true);
  await page.waitForTimeout(1600);
  await page.waitForFunction(() => window.__hudIdle(), null, { timeout: 40000 });
  await page.locator('#sector [data-id="site_analyst"][data-mode="simulation"]').click();
  await page.waitForFunction(() => document.querySelector('#sector [data-id="site_analyst"][data-mode="simulation"]')?.getAttribute("aria-pressed") === "true");
  await page.click('[data-act="kill"]');
  await page.waitForFunction(() => document.body.classList.contains("halt"));
  check("emergency stop from the HUD turns the whole screen to halt", !(await page.locator("#haltbar").isHidden()));
  await shot("06-hud-halt");
  await page.click('[data-act="resume"]');
  await page.waitForFunction(() => !document.body.classList.contains("halt"));
  check("resume from the HUD", true);
  await page.waitForTimeout(1500);
  const visible = (await page.evaluate(() => document.querySelector(".wrap").innerText)).replace(/https?:\/\/\S+/g, "");
  const latin = (visible.match(/[A-Za-z]{2,}/g) || []);
  check("HUD text is Hebrew only (no English words)", latin.length === 0, latin.slice(0, 8).join(","));
  for (const tab of ["approvals", "agents", "audit"]) {
    await page.click(`[data-act="tab"][data-id="${tab}"]`);
    await page.waitForSelector(`#tab-${tab} table`);
    const tt = await page.locator(`#tab-${tab}`).innerText();
    const l2 = tt.match(/[A-Za-z]{2,}/g) || [];
    check(`tab "${tab}" opens and is Hebrew only`, l2.length === 0, l2.slice(0, 5).join(","));
  }
  await page.click('[data-act="tab"][data-id="hud"]');
  check("no CSP violations in the HUD", cspErrors.length === 0, cspErrors[0] || "");
  await shot("07-hud");
  await page.goto(ORIGIN + "/basic");
  await page.waitForSelector("#logout");

  // ---------- phone layout ----------
  const { devices } = require("playwright");
  const mctx = await browser.newContext({ ...devices["iPhone 13"], storageState: await ctx.storageState() });
  const mp = await mctx.newPage();
  await mp.goto(ORIGIN + "/");
  await mp.waitForSelector("#mlist .mnode");
  const m = await mp.evaluate(() => {
    const vis = (sel) => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0; };
    const y = (sel) => document.querySelector(sel).getBoundingClientRect().top;
    const btns = [...document.querySelectorAll("#mbar button")].map((b) => b.getBoundingClientRect().height);
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, map: vis("#map"), list: vis("#mlist"), nodes: document.querySelectorAll("#mlist .mnode").length,
      bar: vis("#mbar"), btnMin: Math.min(...btns), order: y("#p-voice") < y("#p-ap") && y("#p-ap") < y("#p-log") && y("#p-log") < y("#p-map") };
  });
  check("phone: no horizontal scrolling", m.overflow <= 1, String(m.overflow));
  check("phone: compact department list replaces the big map", !m.map && m.list && m.nodes === 5);
  check("phone: bottom bar with talk and stop, large enough to tap", m.bar && m.btnMin >= 44, String(m.btnMin));
  check("phone: order is voice, approvals, manager log, departments", m.order);
  await mp.click("#m-node-data");
  await mp.waitForFunction(() => document.querySelector("#sector")?.innerText.includes("מנתח אתר"));
  check("phone: tapping a department shows its agents", true);
  const mtext = (await mp.evaluate(() => document.querySelector(".wrap").innerText)).replace(/https?:\/\/\S+/g, "");
  const ml = mtext.match(/[A-Za-z]{2,}/g) || [];
  check("phone: Hebrew only", ml.length === 0, ml.slice(0, 5).join(","));
  const man = await (await raw("/manifest.webmanifest")).json();
  check("installable: app manifest with icons", man.display === "standalone" && man.icons.length >= 2 && (await raw("/icons/icon-192.png")).status === 200);
  if (shots) { await mp.screenshot({ path: join(shots, "11-phone-top.png") }); await mp.screenshot({ path: join(shots, "12-phone-full.png"), fullPage: true }); }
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
  await vpage.waitForSelector('[data-act="voice-toggle"]');
  const talk = async (phrase) => {
    await vpage.evaluate((p) => { window.__said = []; window.__next = p; }, phrase);
    await vpage.click('[data-act="voice-toggle"]');
    await vpage.waitForFunction(() => window.__said.length > 0, null, { timeout: 10000 });
    return vpage.evaluate(() => window.__said.join(" | "));
  };
  let said = await talk("מה המצב");
  check("voice: a status question gets a spoken answer", said.includes("סוכני פיילוט"), said);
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
  await vpage.locator(".vset summary").click();
  await vpage.selectOption("#voicesel", "he-b");
  await vpage.locator("#vrate").evaluate((el) => { el.value = "1.2"; el.dispatchEvent(new Event("change", { bubbles: true })); });
  await vpage.evaluate(() => { window.__voices = []; });
  await vpage.click('[data-act="voice-test"]');
  const used = await vpage.evaluate(() => window.__voices.at(-1));
  check("voice: the chosen voice and speed are used", used === "he-b@1.2", used);
  const kept = await vpage.evaluate(() => [localStorage.getItem("cc_voice"), localStorage.getItem("cc_rate")].join(","));
  check("voice: the choice is remembered on this device", kept === "he-b,1.2", kept);
  const vtext = (await vpage.locator("#voice").innerText()).replace(/https?:\/\/\S+/g, "");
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
  check("MCP lists exactly the 7 allowed tools; no approve/activate/resume", names.length === 7 && !names.some((n) => /approve|reject|activate|resume|policy/.test(n)), names.join(","));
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
  const pkey = (await page.locator("#assistants .ap .url").innerText()).trim();
  const pk = await (await raw("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + pkey }, body: JSON.stringify({ jsonrpc: "2.0", id: 5, method: "tools/list" }) })).json();
  check("a personal key created in the HUD works for MCP", (pk.result?.tools || []).length === 7);
  const pre = await raw("/mcp", { method: "OPTIONS", headers: { origin: "https://assistant.example", "access-control-request-method": "POST", "access-control-request-headers": "authorization, content-type" } });
  check("browser-based assistants pass CORS preflight", pre.status === 204 && pre.headers.get("access-control-allow-origin") === "*");
  await page.click('[data-act="hidekey"]');
  await page.waitForFunction(() => document.querySelector("#assistants")?.innerText.includes("פנייה בלי הרשאה תקפה"));
  check("the HUD shows recent connection attempts, including unauthorized ones", true);
  await page.click('[data-act="revoke"]');
  await page.waitForFunction(() => document.querySelector("#assistants")?.innerText.includes("אין עוזרים מחוברים"));
  const pk2 = await raw("/mcp", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + pkey }, body: JSON.stringify({ jsonrpc: "2.0", id: 6, method: "tools/list" }) });
  check("a disconnected personal key stops working", pk2.status === 401);
  await page.locator('#sector').waitFor();
  await page.click("#node-prod");
  await page.waitForSelector('#sector [data-id="bug_investigator"][data-mode="simulation"]');
  await page.locator('#sector [data-id="bug_investigator"][data-mode="simulation"]').click();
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
