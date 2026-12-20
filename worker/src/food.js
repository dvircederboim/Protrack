// ProTrack food service: one place the app asks for food data.
// Sources, in order: products trainees added (our own table), Open Food Facts (by barcode / search),
// USDA FoodData Central for generic foods (English search).
// Open Food Facts asks every app to identify itself and to keep searches low, so calls go through here and are cached.
import { verifyUser, allow, clientIp } from "./guard.js";
const UA = "ProTrack/1.0 (+https://dvircederboim.github.io/Protrack/)";
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json; charset=utf-8" } });
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 10) / 10 : null; };

function offItem(p) {
  if (!p) return null;
  const n = p.nutriments || {};
  let kcal = n["energy-kcal_100g"];
  if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
  const name = String(p.product_name_he || p.product_name || p.generic_name_he || p.generic_name || "").trim();
  return { code: p.code || "", name, brand: String(p.brands || "").split(",")[0].trim(), kcal: kcal == null ? null : Math.round(kcal), p: num(n.proteins_100g), img: p.image_front_small_url || "", src: "off" };
}

async function cached(req, ctx, ttl, make) {
  const cache = caches.default, key = new Request(new URL(req.url).toString(), { method: "GET" });
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await make();
  if (res.status === 200) { const r = new Response(res.body, res); r.headers.set("Cache-Control", `public, max-age=${ttl}`); ctx.waitUntil(cache.put(key, r.clone())); return r; }
  return res;
}

export async function food(req, env, ctx, url) {
  const db = env.FOODS.get(env.FOODS.idFromName("all"));
  const p = url.pathname;
  // barcode
  const m = p.match(/^\/food\/code\/(\d{6,14})$/);
  if (m && req.method === "GET") {
    const code = m[1];
    const own = await (await db.fetch("https://do/get?code=" + code)).json();
    if (own?.item) return json({ item: own.item });
    return cached(req, ctx, 86400, async () => {
      if (!(await allow(env, "up:" + clientIp(req), 120, 3600))) return json({ error: "too many requests" }, 429);
      let item = null;
      try {
        const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,product_name_he,generic_name,generic_name_he,brands,nutriments,image_front_small_url`, { headers: { "User-Agent": UA } });
        const j = await r.json();
        if (j.status === 1) item = offItem(j.product);
      } catch (e) {}
      return json({ item, code });
    });
  }
  // search by name (the app calls this when the user presses search, not on every key)
  if (p === "/food/search" && req.method === "GET") {
    const q = (url.searchParams.get("q") || "").trim().slice(0, 60);
    if (q.length < 2) return json({ items: [] });
    return cached(req, ctx, 21600, async () => {
      if (!(await allow(env, "up:" + clientIp(req), 120, 3600))) return json({ error: "too many requests" }, 429);
      const out = [];
      const own = await (await db.fetch("https://do/search?q=" + encodeURIComponent(q))).json().catch(() => ({ items: [] }));
      out.push(...(own.items || []));
      const jobs = [
        fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=15&fields=code,product_name,product_name_he,generic_name,brands,nutriments,image_front_small_url`, { headers: { "User-Agent": UA } })
          .then((r) => r.json()).then((j) => (j.products || []).map(offItem).filter((x) => x && x.name && x.kcal != null)).catch(() => []),
      ];
      if (/[a-z]/i.test(q)) jobs.push(
        fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${env.FDC_KEY || "DEMO_KEY"}&query=${encodeURIComponent(q)}&dataType=Foundation,SR%20Legacy&pageSize=8`)
          .then((r) => r.json()).then((j) => (j.foods || []).map((f) => {
            const g = (id) => f.foodNutrients?.find((x) => x.nutrientId === id)?.value;
            const kcal = g(1008) ?? g(2047) ?? g(2048);
            return kcal == null ? null : { code: "", name: f.description, brand: "USDA", kcal: Math.round(kcal), p: num(g(1003)), img: "", src: "usda" };
          }).filter(Boolean)).catch(() => []));
      for (const r of await Promise.all(jobs)) out.push(...r);
      const seen = new Set();
      return json({ items: out.filter((x) => { const k = (x.code || "") + "|" + x.name; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 30) });
    });
  }
  // a trainee adds a product that was missing (typed in, or read from a photo of the nutrition table)
  if (p === "/food/add" && req.method === "POST") {
    const uid = await verifyUser(req);
    if (!uid) return json({ error: "sign in required" }, 401);
    if (!(await allow(env, "add:" + uid, 30, 86400))) return json({ error: "too many requests" }, 429);
    const b = await req.json().catch(() => null);
    const name = String(b?.name || "").trim().slice(0, 80), code = String(b?.code || "").replace(/\D/g, "").slice(0, 14);
    const kcal = num(b?.kcal), prot = num(b?.p);
    if (!name || kcal == null || kcal < 0 || kcal > 950 || (prot != null && (prot < 0 || prot > 100))) return json({ error: "bad item" }, 400);
    return db.fetch("https://do/add", { method: "POST", body: JSON.stringify({ code, name, brand: String(b?.brand || "").slice(0, 40), kcal, p: prot }) });
  }
  // read a photo of a nutrition table with a free Cloudflare Workers AI vision model
  if (p === "/food/label" && req.method === "POST") {
    const uid = await verifyUser(req);
    if (!uid) return json({ error: "sign in required" }, 401);
    if (!(await allow(env, "lbl:" + uid, 15, 86400)) || !(await allow(env, "lbl:all", 400, 86400))) return json({ error: "too many requests" }, 429);
    const b = await req.json().catch(() => null);
    const img = String(b?.image || "");
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 2_500_000) return json({ error: "bad image" }, 400);
    const prompt = "This is a photo of a food nutrition facts table, probably in Hebrew. Read the values PER 100 g (or 100 ml) — not per serving. Reply with JSON only, no other text: {\"kcal\": number or null, \"protein\": number or null, \"name\": product name if visible or null}. kcal is energy in kilocalories (קלוריות / קק\"ל), not kJ. protein is חלבונים in grams.";
    const msgs = [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: img } }] }];
    let text = "";
    for (const model of ["@cf/google/gemma-3-12b-it", "@cf/meta/llama-4-scout-17b-16e-instruct"]) {
      try { const r = await env.AI.run(model, { messages: msgs, max_tokens: 120, temperature: 0 }); text = String(r?.response ?? r?.choices?.[0]?.message?.content ?? ""); if (text) break; } catch (e) { text = ""; }
    }
    const m = text.match(/\{[\s\S]*\}/);
    let out = {};
    try { out = m ? JSON.parse(m[0]) : {}; } catch (e) {}
    const kcal = num(out.kcal), prot = num(out.protein);
    return json({ kcal: kcal != null && kcal >= 0 && kcal <= 950 ? kcal : null, p: prot != null && prot >= 0 && prot <= 100 ? prot : null, name: out.name ? String(out.name).slice(0, 80) : null, ok: !!text });
  }
  return json({ error: "not found" }, 404);
}

// Our own table of products (SQLite inside one Durable Object).
export class Foods {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY, code TEXT, name TEXT, brand TEXT, kcal REAL, p REAL, n INTEGER DEFAULT 1, at INTEGER)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS items_code ON items(code)");
  }
  async fetch(req) {
    const u = new URL(req.url), row = (r) => r && { code: r.code, name: r.name, brand: r.brand, kcal: r.kcal, p: r.p, img: "", src: "own" };
    if (u.pathname === "/get") {
      const r = this.sql.exec("SELECT * FROM items WHERE code = ? ORDER BY n DESC, at DESC LIMIT 1", u.searchParams.get("code")).toArray()[0];
      return json({ item: row(r) || null });
    }
    if (u.pathname === "/search") {
      const q = "%" + (u.searchParams.get("q") || "").replace(/[%_]/g, "") + "%";
      return json({ items: this.sql.exec("SELECT * FROM items WHERE name LIKE ? OR brand LIKE ? ORDER BY n DESC LIMIT 10", q, q).toArray().map(row) });
    }
    if (u.pathname === "/add") {
      const b = await req.json();
      if (this.sql.exec("SELECT COUNT(*) AS c FROM items").toArray()[0].c >= 100000) return json({ error: "full" }, 507);
      const same = b.code ? this.sql.exec("SELECT id FROM items WHERE code = ? AND name = ? AND abs(kcal - ?) < 1", b.code, b.name, b.kcal).toArray()[0] : null;
      if (same) this.sql.exec("UPDATE items SET n = n + 1, at = ? WHERE id = ?", Date.now(), same.id);
      else this.sql.exec("INSERT INTO items (code, name, brand, kcal, p, at) VALUES (?, ?, ?, ?, ?, ?)", b.code, b.name, b.brand, b.kcal, b.p, Date.now());
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }
}
