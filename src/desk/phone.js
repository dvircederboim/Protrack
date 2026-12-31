// The new-trainee form on the phone. It is the desktop's own form (set.js), shown inside the app's page, so both stay one design.
import { setSetup } from "./set.js";
export const phoneForm = ({ app, X, ic, esc, render, toast, go, here, index, open }) => {
  const $ = (q) => (q === ".pane" ? document.scrollingElement : app.querySelector(q)), $$ = (q) => [...app.querySelectorAll(q)];
  const on = (type, f) => app.addEventListener(type, (e) => { if (here()) f(e); });
  const draw = () => { if (here()) render(); };
  on("click", (e) => { const to = e.target.closest("[data-go]")?.dataset.go; if (to) to.startsWith("trainee-") ? open(+to.slice(8)) : go(to); });
  const F = setSetup({
    S: { v: "newtr" }, X, on, $, $$, esc, draw, go, HL: "אבגדהו", W1: "", T: [], say: (m) => toast(m), brand() {},
    ic: (n) => ic(n === "back" ? "right" : n), btn: (l, i, c = "", a = "") => `<button type="button" class="btn ${c}" ${a}>${l}</button>`,
    C: (n) => Math.round(+n || 0).toLocaleString("en-US"), nu: String, hd: () => "", ch: () => "", av: () => "", conc: () => "",
    all: () => [], of: (em) => { const i = index(em); return i < 0 ? null : { i }; }, oops: (e) => { console.error(e); toast(X.err(e)); draw(); },
  });
  // the step that opened is brought to the top, clear of the edge
  on("click", (e) => { if (!e.target.closest('[data-z="nnx"],[data-z^="ngo|"]')) return; const s = $(".wzs section.open"), t = s?.getBoundingClientRect().top; if (t < 8 || t > innerHeight / 2) s.scrollIntoView({ block: "start" }); });
  return F;
};
