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
  const ctx = await browser.newContext({ deviceScaleFactor: shots ? 2 : 1, viewport: { width: 1100, height: 900 } });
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
  const csp = (await raw("/")).headers.get("content-security-policy") || "";
  check("page sends a strict CSP", csp.includes("default-src 'none'") && csp.includes("frame-ancestors 'none'"));

  // ---------- first-time setup ----------
  await page.goto(ORIGIN + "/");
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
  await page.goto(ORIGIN + "/");
  await page.waitForSelector("#kill");
  check("after server restart: still logged in, state kept", (await page.locator("td", { hasText: /^סימולציה$/ }).count()) === 4);
  check("after restart: audit chain still intact", (await page.locator("text=השרשרת תקינה").count()) === 1);
  r = await sim("mkt_publish");
  check("after restart: the published post is still not repeated", r.status === "duplicate");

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
