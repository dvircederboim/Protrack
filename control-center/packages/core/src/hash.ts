// Canonical JSON + SHA-256. WebCrypto is available in Node 22 and in Cloudflare Workers.

export function canonicalJson(v: unknown): string {
  if (v === undefined) return "null";
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !Number.isFinite(v)) throw new Error("non-finite number in canonical JSON");
    if (typeof v === "bigint" || typeof v === "function" || typeof v === "symbol") {
      throw new Error(`unsupported type in canonical JSON: ${typeof v}`);
    }
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) return "[" + v.map(canonicalJson).join(",") + "]";
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalJson(o[k])).join(",") + "}";
}

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function hashOf(v: unknown): Promise<string> {
  return sha256Hex(canonicalJson(v));
}

/** Asia/Jerusalem calendar day and month, used for budgets, rate limits and daily reports. */
const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function jerusalemDay(t: number): string {
  return dayFmt.format(new Date(t)); // YYYY-MM-DD
}

export function jerusalemMonth(t: number): string {
  return jerusalemDay(t).slice(0, 7);
}
