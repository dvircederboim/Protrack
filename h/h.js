// The page a coach gets from the invite link: install ProTrack, then open an account inside it.
import "./h.css";
import { decName } from "../src/invite.js";

const ua = navigator.userAgent, qs = location.search.slice(1).split("&")[0].replace(/=.*/, ""), name = decName(qs), code = name ? qs : "";
const IOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1), IPAD = IOS && !/iphone|ipod/i.test(ua);
const AND = /android/i.test(ua), INAPP = /instagram|fban|fbav|fb_iab|tiktok|musical_ly/i.test(ua), SAF = /safari/i.test(ua) && !/chrome|chromium|crios|fxios|edg|firefox|opr/i.test(ua);
const APP = "../?h" + (code ? "=" + code : ""), esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// The installed app opens at its own address and reads the invite from here. On iPhone the installed app cannot see this storage, so it opens with ?h.
try { localStorage.setItem("pt_h", code || "-"); localStorage.setItem("pt_inst81", "1"); } catch (e) { /* private mode */ }
if (IOS) document.querySelector('link[rel="manifest"]').href = "../coach.webmanifest";
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) location.replace(APP);

const P = {
  share: '<path d="M12 15V3.500M8.200 7 12 3.200 15.800 7M7.500 10.500H6A1.500 1.500 0 0 0 4.500 12v7A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500h-1.500"/>',
  add: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>',
  dots: '<path d="M12 5.500v.010M12 12v.010M12 18.500v.010" stroke-width="3"/>',
  web: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`, ICO = '<img class="ico" src="../icons/icon-192.png" alt="" width="76" height="76">';
const el = document.getElementById("h"), LATER = `<a class="lnk" href="${APP}">להמשיך בלי להתקין</a>`;
const page = (h, btn, later = LATER) => {
  el.className = "ins";
  // the picture stays in place between states, so nothing flashes when the button changes
  if (!el.querySelector(".tx")) el.innerHTML = '<picture><source media="(min-width:900px)" srcset="desk.jpg"><img class="shot" src="phone.jpg" alt=""></picture><div class="tx" role="status"></div>';
  el.querySelector(".tx").innerHTML = `${ICO}<h1>${h}</h1>${btn}${later}`;
};
const hi = name ? `היי ${esc(name)}, המערכת שלך מוכנה` : "המערכת שלך מוכנה";
const ready = () => page(hi, '<button class="big" id="go">התקנה</button>');
const wait = () => page(hi, '<button class="big wait" disabled><span class="spin"></span>מתקין</button>');
const done = () => page(AND ? "ProTrack מחכה לך במסך הבית" : "ProTrack מותקנת במחשב", "", `<a class="lnk" href="${APP}">להמשיך כאן</a>`);

const ADD = ["add", 'בוחרים "הוסף למסך הבית"'];
function steps() {
  if (IOS) return ["שתי לחיצות וזה במסך הבית", [...(INAPP ? [["web", "פותחים את הקישור ב־Safari"]] : []), ["share", "לוחצים על שיתוף", "לא רואים? קודם לוחצים על שלוש הנקודות"], ADD]];
  if (AND) return ["שתי לחיצות וזה במסך הבית", [["dots", "לוחצים על שלוש הנקודות בדפדפן"], ADD]];
  if (/macintosh/i.test(ua) && SAF) return ["שתי לחיצות וזה במחשב", [["dots", 'פותחים את תפריט "קובץ" למעלה'], ["add", "בוחרים הוספה ל־Dock"]]];
  if (/firefox/i.test(ua)) return ["ההתקנה עובדת ב־Chrome וב־Edge", [["web", "פותחים בהם את הקישור הזה"], ["add", "לוחצים על התקנה"]]];
  return ["שתי לחיצות וזה במחשב", [["dots", "פותחים את תפריט הדפדפן"], ["add", "בוחרים התקנת ProTrack"]]];
}
function guide() {
  const [t, L] = steps(), hot = IOS && !INAPP;
  // Safari 26 keeps sharing behind the dots at the bottom corner; earlier versions have it at the bottom centre. No arrow where the place is not known.
  const arrow = hot && SAF && !IPAD ? `<div class="arr${+(/version\/(\d+)/i.exec(ua)?.[1] || 0) >= 26 ? "" : " mid"}"><svg viewBox="0 0 34 52" aria-hidden="true"><path d="M17 3v44M5 35l12 13 12-13"/></svg></div>` : "";
  el.className = "gd";
  el.innerHTML = `${ICO}<h1 tabindex="-1">${t}</h1><ol>${L.map(([i, x, n]) => `<li><span${i === "share" ? ' class="hot"' : ""}>${ic(i)}</span><div>${x}${n ? `<small>${n}</small>` : ""}</div></li>`).join("")}</ol>${LATER}${arrow}`;
  el.querySelector("h1").focus({ preventScroll: true });
}

let ask = null, waiting = 0;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); ask = e;
  if (waiting) { clearTimeout(waiting); waiting = 0; prompt_(); } else if (el.className === "gd") { el.innerHTML = ""; ready(); }
});
async function prompt_() {
  const e = ask; ask = null; wait();
  try { await e.prompt(); if ((await e.userChoice).outcome !== "accepted") ready(); else setTimeout(() => { if (!installed) done(); }, 20000); } catch (x) { guide(); }
}
let installed = false;
addEventListener("appinstalled", () => { installed = true; try { localStorage.setItem("pt_inst81", "done"); } catch (e) { /* private mode */ } if (el.className === "gd") el.innerHTML = ""; done(); });
el.addEventListener("click", (e) => {
  if (!e.target.closest("#go")) return;
  if (ask) return prompt_();
  if (AND && INAPP) { location.href = `intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end`; return; }
  if (IOS || !("onbeforeinstallprompt" in window)) return guide();
  // Chrome may offer the installation a moment after the page opens
  wait(); waiting = setTimeout(() => { waiting = 0; guide(); }, 3500);
});
ready();
if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("../sw.js").catch(() => {});
