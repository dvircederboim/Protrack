// Palette check: the app has ONE palette (the coach's brand colour + neutral darks).
// This script fails the build when new hard-coded colours that look red, pink, orange,
// purple or blue are added to src/style.css or src/main.js, so old-design leftovers
// cannot come back through a new change (by a person, Codex or Claude).
//
// Use instead:  var(--red) (brand), var(--redt) (brand text), var(--selected-bg|edge|fg),
//               color-mix(in oklab, var(--red) 20%, #0c0608) for tints and surfaces.
// If a colour is truly intentional (a logo, a semantic status), run
//     node scripts/check-palette.mjs --update
// and say why in the pull request.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = ["src/style.css", "src/main.js"];
const baselinePath = join(root, "scripts/palette-baseline.json");

function toRgb(c) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(c);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = [...h].map((x) => x + x).join("");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(c);
  return m ? [+m[1], +m[2], +m[3]] : null;
}
function offPalette(rgb) {
  const [r, g, b] = rgb.map((x) => x / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return false;
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (s < 0.3 || l < 0.2 || l > 0.95) return false; // neutrals and very dark surfaces
  return h >= 335 || h <= 38 || (h > 170 && h < 335); // red, pink, orange, blue, purple
}
const re = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)/g;

const found = {};
for (const f of files) {
  const text = readFileSync(join(root, f), "utf8");
  for (const m of text.matchAll(re)) {
    const c = m[0].toLowerCase().replace(/\s+/g, "");
    const rgb = toRgb(c);
    if (rgb && offPalette(rgb)) (found[f] ||= {})[c] = (found[f][c] || 0) + 1;
  }
}

if (process.argv.includes("--update")) {
  writeFileSync(baselinePath, JSON.stringify(found, null, 1) + "\n");
  console.log("palette baseline updated");
  process.exit(0);
}
const base = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : {};
const bad = [];
for (const [f, cs] of Object.entries(found))
  for (const [c, n] of Object.entries(cs)) if (n > ((base[f] || {})[c] || 0)) bad.push(`${f}: ${c} used ${n}x (allowed ${(base[f] || {})[c] || 0}x)`);
if (bad.length) {
  console.error("\nPalette check failed. New hard-coded off-palette colours:\n  " + bad.join("\n  "));
  console.error("\nUse the brand tokens instead (var(--red), var(--redt), var(--selected-*), color-mix(...)).\nIf it is intentional, run: node scripts/check-palette.mjs --update\n");
  process.exit(1);
}
console.log("palette check ok");
