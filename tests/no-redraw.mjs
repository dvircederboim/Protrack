// Guards one rule: a choice never rebuilds or re-animates the screen or the sheet it was made in.
// Opens every coach and trainee screen in headless Chrome with made-up trainees, opens every sheet that can be
// reached from it, presses every choice inside, and fails if the sheet or the screen was replaced or animated again.
// Everything outside localhost is blocked and nobody is signed in, so no real data can be read or written.
//   node tests/no-redraw.mjs            all
//   node tests/no-redraw.mjs coach 390  one role, one width
// It also follows every "npm run build", but only does something in the checks of a pull request (--pr).
import { createServer } from "vite";
import { spawn } from "child_process";
import { mkdtempSync, rmSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

if (process.argv.includes("--pr") && process.env.GITHUB_EVENT_NAME !== "pull_request") process.exit(0);
const [ROLE, WIDTH] = process.argv.slice(2).filter((a) => a !== "--pr");
const HOOK = `
;window.__t={ev:c=>eval(c),
 async start(r){role=r;user={uid:"demo",displayName:"דנה",email:"demo@example.test"};S=empty();S.settings.onboarded=true;
  if(r==="coach"){trainees=await store.listTrainees();traineesLoaded=true;view="overview"}else view="home";arg=null;render()},
 to(v,a){view=v;arg=a??null;modal=null;renderModal();render()},kind:()=>modal?.t||null};`;
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && existsSync(p));
if (!chrome) { console.error("Chrome was not found. Set CHROME to its path."); process.exit(1); }

const server = await createServer({
  logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false }, optimizeDeps: { noDiscovery: false },
  plugins: [{ name: "test-hook", transform: (code, id) => (id.split("?")[0].endsWith("/src/main.js") ? code + HOOK : null),
    transformIndexHtml: (h) => h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "") }],
});
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/?demo=1`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// runs in the page: presses things and reports what was rebuilt
const WALK = async (screens, SKIP) => {
  const wait = (ms = 25) => new Promise((r) => setTimeout(r, ms)), out = [], seen = new Set(), t = window.__t;
  let choices = 0, sheets = new Set(), acts = 0;
  const root = document.getElementById("modal"), app = document.getElementById("app");
  const skip = new RegExp(SKIP), shown = (e) => e.getClientRects().length && !e.disabled;
  const press = async (e) => { try { e.click(); } catch (x) { out.push("error " + x.message); } await wait(); };
  let anim = [];
  document.addEventListener("animationstart", (e) => { if (e.target.matches?.(".sheet,.sheet>div,#app>.wrap")) anim.push(e.target.className || "sheet"); }, true);
  // the sheet's own opening animation has to be over first, however slow the machine is
  const frame = () => new Promise((r) => requestAnimationFrame(() => r())), settled = async () => {
    await wait(40); await frame(); await frame();
    await Promise.race([Promise.allSettled([root.querySelector(".sheet"), root.querySelector(".sheet>div")].flatMap((e) => e?.getAnimations() || []).map((a) => a.finished)), wait(3000)]);
    await frame();
  };
  const inSheet = async (from) => {
    const kind = t.kind(); sheets.add(kind); await settled();
    const keys = [...root.querySelectorAll("button[data-act],input[type=checkbox]")].filter(shown).map((e) => [e.dataset.act || "", e.dataset.arg || "", e.id]).filter((k) => !skip.test(k[0])).slice(0, 14);
    for (const [a, g, id] of keys) {
      const e = [...root.querySelectorAll("button[data-act],input[type=checkbox]")].find((x) => (x.dataset.act || "") === a && (x.dataset.arg || "") === g && x.id === id);
      if (!e || !shown(e) || t.kind() !== kind) continue;
      const sh = root.querySelector(".sheet"), box = sh?.firstElementChild; if (!sh) continue;
      box.scrollTop = 20; const top = box.scrollTop, high = box.scrollHeight; anim = [];
      await press(e);
      if (t.kind() !== kind) { if (t.kind() === null) return; continue; }
      choices++; await frame(); await frame();
      const why = !sh.isConnected ? "rebuilt" : !box.isConnected ? "panel rebuilt" : anim.length ? "animated again" : box.scrollHeight >= high && box.scrollTop < top ? "jumped to the top" : "";
      if (why) out.push(`${from} > sheet ${kind}: ${a || id}:${g} ${why}`);
    }
  };
  for (const [v, arg] of screens) {
    t.to(v, arg); await wait(120);
    const acts0 = [...new Map([...app.querySelectorAll("[data-act]")].filter(shown).map((e) => [e.dataset.act + (/^(open|x)$/.test(e.dataset.act) ? e.dataset.arg : ""), [e.dataset.act, e.dataset.arg || ""]])).values()].filter(([a]) => !skip.test(a));
    for (const [a, g] of acts0) {
      t.to(v, arg); await wait(20);
      const e = [...app.querySelectorAll("[data-act]")].find((x) => x.dataset.act === a && (x.dataset.arg || "") === g && shown(x)); if (!e) continue;
      const at = t.ev("view+'|'+arg"), wrap = app.querySelector(".wrap"); anim = []; acts++;
      await press(e);
      if (t.kind()) { if (!seen.has(t.kind() + a)) { seen.add(t.kind() + a); await inSheet(`${v} > ${a}`); } }
      else if (wrap && t.ev("view+'|'+arg") === at && !wrap.isConnected) out.push(`screen ${v}: ${a}:${g} rebuilt`);
    }
  }
  // the coach's desktop lives in a shadow root: its pages update in place, and the shared sheets open above them
  const desk = document.getElementById("desk83")?.shadowRoot;
  if (desk) {
    desk.addEventListener("animationstart", (e) => { if (e.target.matches?.(".pane,.pane>*,#app")) anim.push("pane"); }, true);
    for (const v of ["overview", "trainees", "plans", "menus", "calendar", "wins", "payments", "me"]) {
      desk.querySelector(`.rail [data-go="${v}"]`)?.click(); await wait(500);
      const all = () => [...desk.querySelectorAll('.pane [aria-pressed],.pane [aria-selected],.pane .seg button,.pane .tabs button,.pane [role="switch"]')].filter(shown), n = Math.min(all().length, 10);
      for (let i = 0; i < n; i++) {
        const e = all()[i], h = desk.querySelector(".pane h1"); if (!e || !h || /[A-Za-z]{4}/.test(e.textContent)) continue;
        anim = []; const name = e.textContent.trim().slice(0, 20) || e.getAttribute("aria-label"); await press(e); acts++;
        const h2 = desk.querySelector(".pane h1");
        if (h2 && h2.textContent === h.textContent && (!h.isConnected || anim.length)) out.push(`desktop ${v}: "${name}" rebuilt`);
      }
    }
    for (const [name, open] of [["ex21", "A.ex21Open()"], ["m19", "A.m19Open?.()"], ["lang70", "A.lang70()"]]) {
      t.ev(open); await wait(60); if (t.kind()) await inSheet("desktop"); t.ev("modal=null;renderModal()"); await wait();
    }
  }
  return { out: [...new Set(out)], choices, acts, sheets: [...sheets] };
};
// leaves the app, signs out, opens files or another site
const SKIP = "logout|login|reload|authMode|setLang|gConnect|Google|Pick|Photo|photo|File|bc22|Cam|rec6|install|inst77|cpDel|delAcc|print|share|Share|wa79|tel|open$|Pdf|pdf|ex21Go";
const COACH = ["overview", "trainees", "newtr", "builder", "menus", "payments", "messages", "me", "cal", "calendar", "recipes", "prefs", "docs", "automations"];
const TRAINEE = ["home", "plan", "nutrition", "progress", "me", "calendar", "running", "chat"];

async function run(role, width) {
  const dir = mkdtempSync(join(tmpdir(), "nr-"));
  const p = spawn(chrome, ["--headless=new", "--no-sandbox", "--remote-debugging-port=0", "--user-data-dir=" + dir, "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    const port = await new Promise((r) => p.stderr.on("data", (d) => { const m = /ws:\/\/[^:]+:(\d+)/.exec(d); if (m) r(m[1]); }));
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page");
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
    let id = 0; const pend = {}, errs = [];
    ws.onmessage = ({ data }) => { const m = JSON.parse(data);
      if (m.id) pend[m.id]?.(m);
      else if (m.method === "Runtime.exceptionThrown") errs.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
      else if (m.method === "Fetch.requestPaused") { const local = /^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(m.params.request.url); send(local ? "Fetch.continueRequest" : "Fetch.failRequest", { requestId: m.params.requestId, ...(local ? {} : { errorReason: "BlockedByClient" }) }); } };
    const send = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expression) => { const r = (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    await send("Runtime.enable"); if (process.env.SLOW) await send("Emulation.setCPUThrottlingRate", { rate: +process.env.SLOW }); await send("Page.enable"); await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
    await send("Emulation.setDeviceMetricsOverride", { width, height: 860, deviceScaleFactor: 1, mobile: width < 700 });
    await send("Page.navigate", { url: base });
    for (let i = 0; i < 150 && !(await ev("!!window.__t").catch(() => false)); i++) await sleep(200);
    await sleep(500); await ev(`window.open=()=>null;__t.start(${JSON.stringify(role)})`); await sleep(800);
    const who = role === "coach" ? await ev("__t.ev('trainees[0].email')") : null;
    const list = await ev(`${JSON.stringify(role === "coach" ? COACH : TRAINEE)}.filter(v=>__t.ev("typeof V["+JSON.stringify(v)+"]")==="function")`);
    const res = await ev(`(${WALK})(${JSON.stringify([...list.map((v) => [v]), ...(who ? [["ctrainee", who]] : [])])},${JSON.stringify(SKIP)})`);
    return { ...res, errs: [...new Set(errs)], list };
  } finally { p.kill(); await sleep(300); rmSync(dir, { recursive: true, force: true }); }
}

let bad = 0;
const jobs = [["coach", 390], ["coach", 1440], ["athlete", 390]].filter(([r, w]) => (!ROLE || r === ROLE) && (!WIDTH || w === +WIDTH));
for (const [i, r] of (await Promise.allSettled(jobs.map(([r, w]) => run(r, w)))).entries()) {
  const name = jobs[i].join(" ");
  if (r.status === "rejected") { bad++; console.log("FAIL", name, r.reason.message); continue; }
  const { out, choices, acts, sheets, errs, list } = r.value;
  console.log(`${out.length ? "FAIL" : "ok  "} ${name}: ${list.length} screens, ${acts} buttons, ${sheets.length} kinds of sheet, ${choices} choices inside them`);
  out.forEach((x) => console.log("   ", x)); if (process.env.V) console.log(list.join(), "|", sheets.join(), errs);
  if (out.length || (name.startsWith("coach") && choices < (name.endsWith("390") ? 15 : 5))) bad++;
}
await server.close(); process.exit(bad ? 1 : 0);
