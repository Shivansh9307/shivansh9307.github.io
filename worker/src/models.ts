// The models a visitor may pick, and the daily bookkeeping for them. Kept free of imports so `node --test` can load it.
//
// The client sends only a model `key`; the Gemini model ids come from this allowlist (GEMINI_MODELS in wrangler.toml).
// An entry's `id` may be one id or an ordered list: the Worker tries each in turn while Google reports it busy, so a
// "best available" entry answers with the first model that has capacity.
// Limits are per Gemini model id (GEMINI_LIMITS, read from aistudio.google.com/rate-limit); 0 means not known yet, in
// which case the Worker shows the count only, until a 429 from Google tells it the daily limit.

export type ModelSpec = { key: string; ids: string[]; label: string; blurb: string; rpd: number; rpm: number };

type ModelEnv = { GEMINI_MODELS?: string; GEMINI_MODEL?: string; DEFAULT_MODEL?: string };

const KEY = /^[a-z0-9-]{1,24}$/;

/** Reads the allowlist. Bad or missing JSON falls back to the single GEMINI_MODEL. */
export function parseModels(env: ModelEnv): { models: ModelSpec[]; fallback: string } {
  let models: ModelSpec[] = [];
  try {
    const raw = JSON.parse(env.GEMINI_MODELS ?? "[]");
    if (Array.isArray(raw)) {
      models = raw
        .map((m) => ({ m, ids: (Array.isArray(m?.id) ? m.id : [m?.id]).filter((x: unknown): x is string => typeof x === "string" && x !== "") }))
        .filter(({ m, ids }) => m && typeof m.key === "string" && KEY.test(m.key) && ids.length > 0)
        .map(({ m, ids }) => ({
          key: m.key,
          ids,
          label: typeof m.label === "string" && m.label ? m.label : modelName(ids[0]),
          blurb: typeof m.blurb === "string" ? m.blurb : "",
          rpd: Number.isFinite(Number(m.rpd)) ? Math.max(0, Number(m.rpd)) : 0,
          rpm: Number.isFinite(Number(m.rpm)) ? Math.max(0, Number(m.rpm)) : 0,
        }));
    }
  } catch {
    models = [];
  }
  if (!models.length) {
    const id = env.GEMINI_MODEL || "gemini-flash-latest";
    models = [{ key: "default", ids: [id], label: modelName(id), blurb: "", rpd: 0, rpm: 0 }];
  }
  const fallback = models.some((m) => m.key === env.DEFAULT_MODEL) ? env.DEFAULT_MODEL! : models[0].key;
  return { models, fallback };
}

export type Limit = { rpd: number; rpm: number };

/**
 * Free-tier limits per Gemini model id (GEMINI_LIMITS: `{"<id>": {"rpd": n, "rpm": n}}`), because Google sets quotas per
 * model, not per entry on the switch. A single-model entry's own `rpd`/`rpm` still count (older configs) unless
 * GEMINI_LIMITS names that id. Missing, bad or negative values mean 0: not known.
 */
export function parseLimits(env: { GEMINI_LIMITS?: string }, models: ModelSpec[]): Record<string, Limit> {
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
  const out: Record<string, Limit> = {};
  for (const m of models) if (m.ids.length === 1 && (m.rpd || m.rpm)) out[m.ids[0]] = { rpd: m.rpd, rpm: m.rpm };
  try {
    const raw = JSON.parse(env.GEMINI_LIMITS ?? "{}");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const [id, v] of Object.entries(raw as Record<string, { rpd?: unknown; rpm?: unknown }>)) {
        if (id && v && typeof v === "object") out[id] = { rpd: num(v.rpd), rpm: num(v.rpm) };
      }
    }
  } catch {
    // keep the entry-level limits
  }
  return out;
}

/** A display name for a model id: "gemini-3.5-flash-lite" -> "Gemini 3.5 Flash-Lite". Names the model that answered. */
export function modelName(id: string): string {
  const words = id.split("-").map((w) => w.replace(/^[a-z]/, (c) => c.toUpperCase()));
  return words.join(" ").replace(/ Lite\b/g, "-Lite");
}

/** The requested model, or the default when the key is missing or not on the list. */
export function pickModel(models: ModelSpec[], fallback: string, key: unknown): ModelSpec {
  return models.find((m) => m.key === key) ?? models.find((m) => m.key === fallback) ?? models[0];
}

const PACIFIC = "America/Los_Angeles";

function pacificParts(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PACIFIC,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, h: Number(get("hour")), m: Number(get("minute")), s: Number(get("second")) };
}

/** Gemini's daily quotas reset at midnight Pacific time, so every daily counter is keyed by the Pacific date. */
export function pacificDay(now: Date): string {
  return pacificParts(now).day;
}

/** The next midnight in Pacific time, as an ISO string (correct across the two daylight-saving days too). */
export function nextReset(now: Date): string {
  const { h, m, s } = pacificParts(now);
  const sinceMidnight = ((h * 60 + m) * 60 + s) * 1000 + now.getUTCMilliseconds();
  let t = now.getTime() - sinceMidnight + 86_400_000;
  const at = pacificParts(new Date(t)).h;
  if (at === 23) t += 3_600_000; // a 25-hour day
  else if (at === 1) t -= 3_600_000; // a 23-hour day
  return new Date(t).toISOString();
}

export type QuotaInfo = { scope: "day" | "minute" | "unknown"; limit?: number };

/** Reads a Gemini 429 body (google.rpc.QuotaFailure) for which quota ran out and, for request quotas, its value. */
export function parseQuota(body: unknown): QuotaInfo {
  const details = (body as { error?: { details?: unknown } } | null)?.error?.details;
  if (!Array.isArray(details)) return { scope: "unknown" };
  const violations = details.flatMap((d) => (d && Array.isArray(d.violations) ? d.violations : [])) as {
    quotaId?: unknown;
    quotaValue?: unknown;
  }[];
  const ids = violations.map((v) => ({ id: typeof v.quotaId === "string" ? v.quotaId : "", value: Number(v.quotaValue) }));
  const day = ids.find((v) => /PerDay/i.test(v.id));
  if (day) return { scope: "day", limit: /Requests/i.test(day.id) && day.value > 0 ? day.value : undefined };
  if (ids.some((v) => /PerMinute/i.test(v.id))) return { scope: "minute" };
  return { scope: "unknown" };
}
