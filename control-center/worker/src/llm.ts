// The brain that works by itself: a language model reached with one API key the owner keeps in
// the secret store (BRAIN_API_KEY). No key, no brain: the system stays as it was, in simulation.
// The brain only writes drafts. Nothing it writes is published without the owner's approval.

export interface BrainEnv {
  BRAIN_API_KEY?: string;
  /** "gemini" or "anthropic". Optional: guessed from the key when left out. */
  BRAIN_PROVIDER?: string;
  /** Optional model name. Each provider has a default. */
  BRAIN_MODEL?: string;
}

export interface Brain {
  provider: "gemini" | "anthropic";
  model: string;
  write(system: string, prompt: string): Promise<string>;
}

export class BrainError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

type Fetch = typeof fetch;

const DEFAULT_MODEL = { gemini: "gemini-3.5-flash-lite", anthropic: "claude-opus-5-5" } as const;

/** Which provider a key belongs to, by its shape. Google keys start with "AIza" or "AQ.", Anthropic keys with "sk-ant-". */
export function providerOf(key: string, wanted?: string): Brain["provider"] | null {
  const w = (wanted ?? "").trim().toLowerCase();
  if (w === "gemini" || w === "google") return "gemini";
  if (w === "anthropic" || w === "claude") return "anthropic";
  if (key.startsWith("sk-ant-")) return "anthropic";
  if (key.startsWith("AIza") || key.startsWith("AQ.")) return "gemini";
  return null;
}

export function makeBrain(env: BrainEnv, f: Fetch = fetch): Brain | null {
  const key = (env.BRAIN_API_KEY ?? "").trim();
  if (!key) return null;
  const provider = providerOf(key, env.BRAIN_PROVIDER);
  if (!provider) return null;
  const model = (env.BRAIN_MODEL ?? "").trim() || DEFAULT_MODEL[provider];
  return { provider, model, write: provider === "gemini" ? geminiWriter(key, model, f) : anthropicWriter(key, model, f) };
}

const TIMEOUT_MS = 90_000;
async function post(f: Fetch, url: string, headers: Record<string, string>, body: unknown): Promise<{ status: number; data: any }> {
  let res: Response;
  try {
    res = await f(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new BrainError("network", "אין תשובה מהמודל (בעיית רשת או זמן המתנה)");
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* not JSON */
  }
  return { status: res.status, data };
}
/** The provider's own reason, short, with anything that looks like a key removed. */
function reason(data: any): string {
  const e = data?.error ?? data?.[0]?.error;
  const parts = [e?.status, e?.message, ...(e?.details ?? []).map((d: any) => d?.reason)].filter(Boolean).map(String);
  return [...new Set(parts)].join(" · ").replace(/(AIza|AQ\.|sk-ant-)[\w.-]+/g, "[מפתח]").slice(0, 300);
}
function failed(status: number, data: any): BrainError {
  const why = reason(data);
  if (status === 401 || status === 403) return new BrainError("bad_key", `המפתח נדחה (${status}). ${why ? `גוגל/הספק כתבו: ${why}` : "בדוק שהעתקת אותו נכון ושהשירות מופעל בחשבון."}`);
  if (status === 429) return new BrainError("rate_limit", "המודל ביקש להאט (מכסה או קצב). ננסה שוב בהרצה הבאה.");
  return new BrainError("model_error", `המודל החזיר שגיאה ${status}${why ? `: ${why}` : ""}`);
}

/**
 * Google Gemini. Tries the Gemini API first; a key it refuses is tried once more on Vertex AI
 * (express mode), which accepts the newer "AQ." keys. Whichever works is remembered.
 */
function geminiWriter(key: string, model: string, f: Fetch) {
  const m = encodeURIComponent(model);
  const routes = [
    { url: `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, headers: { "x-goog-api-key": key } },
    { url: `https://aiplatform.googleapis.com/v1/publishers/google/models/${m}:generateContent`, headers: { "x-goog-api-key": key } },
  ];
  let first = 0;
  return async (system: string, prompt: string) => {
    const body = { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 4096, temperature: 0.8 } };
    let last: BrainError | null = null;
    for (let i = first; i < routes.length; i++) {
      const r = await post(f, routes[i]!.url, routes[i]!.headers, body);
      if (r.status === 200) {
        first = i;
        const c = r.data?.candidates?.[0];
        const text = (c?.content?.parts ?? []).map((p: any) => String(p?.text ?? "")).join("").trim();
        if (!text) throw new BrainError("empty", c?.finishReason === "SAFETY" ? "המודל סירב לכתוב את הטיוטה הזו" : "המודל החזיר תשובה ריקה");
        return text;
      }
      const e = failed(r.status, r.data);
      // Keep both reasons: the owner sees what each Google route said.
      last = last ? new BrainError(e.code, `Vertex AI: ${e.message} | Gemini API: ${last.message}`.slice(0, 590)) : e;
      // Only a refused key is worth trying on the other route.
      if (!(r.status === 400 || r.status === 401 || r.status === 403 || r.status === 404)) break;
    }
    throw last ?? new BrainError("model_error", "המודל לא ענה");
  };
}

/** Anthropic Claude (Messages API). On a refusal, the server falls back to another model by itself. */
function anthropicWriter(key: string, model: string, f: Fetch) {
  return async (system: string, prompt: string) => {
    const r = await post(
      f,
      "https://api.anthropic.com/v1/messages",
      { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-beta": "server-side-fallback-2026-07-01" },
      { model, max_tokens: 4096, system, messages: [{ role: "user", content: prompt }], output_config: { effort: "low" }, fallbacks: "default" },
    );
    if (r.status !== 200) throw failed(r.status, r.data);
    if (r.data?.stop_reason === "refusal") throw new BrainError("empty", "המודל סירב לכתוב את הטיוטה הזו");
    const text = (r.data?.content ?? []).filter((b: any) => b?.type === "text").map((b: any) => String(b.text ?? "")).join("").trim();
    if (!text) throw new BrainError("empty", "המודל החזיר תשובה ריקה");
    return text;
  };
}
