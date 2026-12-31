// One rule for the whole app: choosing something never rebuilds what is on the screen.
// Screens and sheets are written as HTML strings into #app and #modal. live() makes that write an update in place:
// while the same screen or sheet is showing, only what really changed is touched, so nothing re-animates, jumps to
// the top or loses focus. A different screen or sheet is still written fresh, and opens with its animation.
// Every writer goes through here, including ones added later. tests/no-redraw.mjs guards it.
const first = (e) => (e.getAttribute("class") || "").trim().split(/\s+/)[0];
const same = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.nodeType !== 1 ||
  (a.id === b.id && first(a) === first(b) && ["data-act", "data-k", "type"].every((n) => a.getAttribute(n) === b.getAttribute(n))));
const own = (n) => n.nodeType === 1 && n.classList.contains("sh43"); // the sheet's pull handle, added by code

function patch(a, b, stay) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== "data-sh43") a.removeAttribute(name);
  kids(a, b, stay);
  // the live value of a field follows the HTML, exactly as if it had been written fresh
  const v = a.nodeName === "INPUT" ? b.getAttribute("value") ?? "" : b.value;
  if (a.nodeName === "INPUT" && /^(checkbox|radio)$/.test(a.type)) a.checked = b.hasAttribute("checked");
  else if (a.nodeName === "INPUT" && a.type === "file") a.value = "";
  else if (/^(INPUT|TEXTAREA|SELECT)$/.test(a.nodeName) && a.value !== v) {
    const at = a === document.activeElement ? a.selectionStart : null;
    a.value = v;
    if (at != null) try { a.setSelectionRange(at, at); } catch { /* number and date fields have no caret */ }
  }
}
function kids(a, b, stay) {
  const next = (n) => { while (n && (own(n) || stay?.has(n))) n = n.nextSibling; return n; };
  const drop = (n) => { const m = next(n.nextSibling); n.remove(); return m; };
  let x = next(a.firstChild);
  for (const y of [...b.childNodes]) {
    if (x && y.nodeType === 1 && !same(x, y)) {
      let z = x;
      while (z && !same(z, y)) z = next(z.nextSibling);
      if (z) while (x !== z) x = drop(x);
    }
    if (x && same(x, y)) { patch(x, y, stay); x = next(x.nextSibling); } else a.insertBefore(y, x);
  }
  while (x) x = drop(x);
}

export function live(el, key) {
  const d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
  let was = null;
  Object.defineProperty(el, "innerHTML", {
    configurable: true,
    get() { return d.get.call(el); },
    set(html) {
      const now = html ? key(html) : null, keep = now !== null && now === was && el.firstChild;
      was = now;
      if (!keep) { d.set.call(el, html); return; }
      const t = document.createElement("template");
      t.innerHTML = html;
      // fixed bars that were moved out of the scrolling page are updated where they are now
      const stay = new Set(), wrap = t.content.firstElementChild;
      for (const c of [...el.children]) if (c._lift) {
        const n = [...wrap.children].find((y) => same(c, y));
        if (n) { stay.add(c); patch(c, n); n.remove(); }
      }
      kids(el, t.content, stay);
    },
  });
}
