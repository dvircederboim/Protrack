// Language support. The app is written in Hebrew; English is a text layer on top of it.
// When the language is English, every Hebrew text that reaches the page (text nodes and a few attributes) is looked up in a
// dictionary (src/i18n-en.js, loaded only then) and replaced. Text the user or the coach wrote is not in the dictionary, so it
// stays as written. Hebrew users never load any of this beyond the few lines that read the saved choice.
export const LANG = (() => { try { return localStorage.getItem("pt_lang") === "en" ? "en" : "he"; } catch { return "he"; } })();
export const LOC = LANG === "en" ? "en-US" : "he-IL";
export function setLang(l) { try { localStorage.setItem("pt_lang", l === "en" ? "en" : "he"); } catch { /* private mode */ } location.reload(); }

const HEB = /[֐-׿]/;
const exact = new Map();
let pats = [];
const loaded = new Set();

function addDict(d, first) {
  // the main dictionary was loaded first; later ones (recipes, exercises) only add what it does not already say
  for (const [k, v] of Object.entries(d.x || {})) if (!exact.has(k)) exact.set(k, v);
  const p = (d.p || []).map(([re, en, k]) => [new RegExp("^" + re + "$"), en, k || 0]);
  pats = first ? [...p, ...pats] : [...pats, ...p];
}
const norm = (s) => s.replace(/\s+/g, " ").trim();

// Translate one piece of text. Returns the same text when there is nothing to do.
export function tr(s) {
  if (LANG !== "en" || !s || !HEB.test(s)) return s;
  const core = norm(s);
  const t = trCore(core);
  return t === null ? s : lead(s) + t + trail(s);
}
// A text made of several items ("Back · Shoulders", "20 servings, 97 g each", "Time: an hour") is translated item by item.
const SEPS = [" · ", " | ", ", ", ": "];
function trCore(core, level = 0) {
  const e = exact.get(core);
  if (e !== undefined) return e;
  for (const [re, en, k] of pats) {
    const m = re.exec(core);
    if (!m) continue;
    const raw = m.slice(1);
    const g = raw.map((x) => tr(x));
    // a pattern with very little fixed text (like "{0} with {1}") must not swallow arbitrary Hebrew sentences
    if (k < 6 && g.some((x) => HEB.test(x))) continue;
    return en.replace(/\{(\d+)\}/g, (_, i, off) => {
      let t = g[+i] ?? "";
      // a translated word that lands in the middle of a sentence ("... and The coach") starts with a small letter
      if (t !== raw[+i] && off > 0 && /[a-z,]\s*$/.test(en.slice(0, off)) && /^[A-Z][a-z]/.test(t)) t = t[0].toLowerCase() + t.slice(1);
      return t;
    });
  }
  for (let l = level; l < SEPS.length; l++) {
    const sep = SEPS[l];
    if (!core.includes(sep)) continue;
    let hit = false;
    const out = core.split(sep).map((p) => {
      const t = p.endsWith(" ועוד") && trCore(p.slice(0, -5), l + 1) !== null ? trCore(p.slice(0, -5), l + 1) + " and more" : trCore(p, l + 1);
      if (t !== null) { hit = true; return t; }
      return p;
    });
    if (hit) return out.join(sep);
  }
  if (core.endsWith(" ועוד")) { const t = trCore(core.slice(0, -5), level); if (t !== null) return t + " and more"; }
  return null;
}
const lead = (s) => s.match(/^\s*/)[0];
const trail = (s) => s.match(/\s*$/)[0];

const done = new WeakMap();
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
function doNode(n) {
  if (n.nodeType === 3) {
    let v = n.nodeValue;
    // a text we already changed is translated again from the original (a dictionary may have arrived since)
    const prev = done.get(n);
    if (prev && prev.t === v) v = prev.o;
    // the one-letter initial inside a person's avatar is part of their name, not interface text
    if (HEB.test(v) && !n.parentNode?.closest?.(".av,.crm-av")) {
      const t = tr(v);
      if (t !== v) { done.set(n, { o: v, t }); n.nodeValue = t; }
    }
    return;
  }
  if (n.nodeType !== 1) return;
  const tag = n.tagName;
  if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA") { attrs(n); return; }
  attrs(n);
  for (let c = n.firstChild; c; c = c.nextSibling) doNode(c);
}
function attrs(el) {
  for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v && HEB.test(v)) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } }
  if (el.tagName === "INPUT" && (el.type === "button" || el.type === "submit") && HEB.test(el.value)) el.value = tr(el.value);
}

let obs = null;
function start() {
  if (obs) return;
  doNode(document.body);
  obs = new MutationObserver((recs) => {
    obs.disconnect();
    try {
      for (const r of recs) {
        if (r.type === "childList") r.addedNodes.forEach(doNode);
        else if (r.type === "characterData") doNode(r.target);
        else if (r.type === "attributes") attrs(r.target);
      }
    } finally {
      seeAll();
    }
  });
  seeAll();
}
// Shadow roots (the coach's desktop) are invisible to an observer on the body, so each one is added by hand.
const ROOTS = [];
const seeAll = () => { obs.observe(document.body, OPTS); for (const r of ROOTS) obs.observe(r, OPTS); };
export async function watchRoot(r) {
  if (LANG !== "en") return;
  ROOTS.push(r);
  r.childNodes.forEach(doNode);
  if (obs) obs.observe(r, OPTS);
  await loadDict("desk");
}
const OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };

// Loads a dictionary (main one first, others such as recipes on demand) and translates what is already on the page.
const DICTS = {
  main: () => import("./i18n-en.js"),
  recipes: () => import("./i18n-recipes-en.js"),
  exercises: () => import("./i18n-exercises-en.js"),
  desk: () => import("./i18n-desk-en.js"),
};
export async function loadDict(name) {
  if (LANG !== "en" || loaded.has(name)) return;
  loaded.add(name);
  const mod = await DICTS[name]();
  addDict(mod.default, name === "desk");
  if (obs) { doNode(document.body); for (const r of ROOTS) r.childNodes.forEach(doNode); }
}
export const ready = (async () => {
  if (LANG !== "en") return;
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
  await loadDict("main");
  document.title = "ProTrack Workouts";
  start();
})();
