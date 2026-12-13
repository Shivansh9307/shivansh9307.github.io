// Embeddings from Google (gemini-embedding-001, 256 dimensions) for meaning search (vectors.js). The Worker embeds each
// question, and the queries of each agentic search, with RETRIEVAL_QUERY; the corpus builder embeds every chunk with
// RETRIEVAL_DOCUMENT. The embedding model has its own quota, apart from Flash-Lite's daily requests, so these calls are not
// counted in the panel. Never blocking: on any failure or a slow reply, the Worker gets null and searches by words alone.
import { EMBED_DIM, EMBED_MODEL } from "./vectors.js";

export type TaskType = "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT";

/**
 * A failed embedding request, with Google's quota details when it gives them. Free tier, gemini-embedding-001: 1,000
 * embed requests per day per project, and every text in a batch counts as one (a 20-text batch costs 20). A per-day 429
 * carries quotaId "EmbedContentRequestsPerDayPerUserPerProjectPerModel-FreeTier" and a RetryInfo delay to Pacific
 * midnight. (Plain fields, not parameter properties, so `node --test` and the corpus builder can strip types.)
 */
export class EmbedError extends Error {
  readonly status: number;
  readonly quotaId?: string;
  readonly quotaMetric?: string;
  readonly quotaValue?: string;
  readonly retryDelayMs?: number;
  readonly body: string;
  constructor(status: number, body: string) {
    let info: { quotaId?: string; quotaMetric?: string; quotaValue?: string; retryDelay?: string } = {};
    try {
      const details = (JSON.parse(body) as { error?: { details?: Record<string, unknown>[] } }).error?.details ?? [];
      const v = (details.find((d) => Array.isArray(d.violations))?.violations as Record<string, string>[] | undefined)?.[0] ?? {};
      const retry = details.find((d) => typeof d.retryDelay === "string")?.retryDelay as string | undefined;
      info = { quotaId: v.quotaId, quotaMetric: v.quotaMetric, quotaValue: v.quotaValue, retryDelay: retry };
    } catch {
      // not JSON (a proxy error page, say): status alone
    }
    super(`embed ${status}${info.quotaId ? ` ${info.quotaId} (limit ${info.quotaValue})` : ""}`);
    this.status = status;
    this.body = body;
    this.quotaId = info.quotaId;
    this.quotaMetric = info.quotaMetric;
    this.quotaValue = info.quotaValue;
    const secs = info.retryDelay?.match(/^([\d.]+)s$/)?.[1];
    this.retryDelayMs = secs ? Math.round(Number(secs) * 1000) : undefined;
  }
  /** The day's quota is used up: retrying before the reset can't succeed. */
  get perDay() {
    return this.status === 429 && /PerDay/i.test(this.quotaId ?? "");
  }
}

/** One vector per text, in order. Throws on a failed request (the Worker wraps this in embedQueries). */
export async function embedTexts(key: string, texts: string[], taskType: TaskType, timeoutMs = 20000): Promise<number[][]> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:batchEmbedContents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      requests: texts.map((text) => ({
        model: `models/${EMBED_MODEL}`,
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: EMBED_DIM,
      })),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new EmbedError(res.status, await res.text().catch(() => ""));
  const data = (await res.json()) as { embeddings?: { values: number[] }[] };
  const out = (data.embeddings ?? []).map((e) => e.values);
  if (out.length !== texts.length) throw new Error("embed: wrong count");
  return out;
}

/** Query vectors for the Worker, or null (no key, an error or over 2.5s): the search then uses words alone. */
export async function embedQueries(key: string | undefined, texts: string[]): Promise<(number[] | null)[]> {
  if (!key || !texts.length) return texts.map(() => null);
  try {
    return await embedTexts(key, texts, "RETRIEVAL_QUERY", 2500);
  } catch {
    return texts.map(() => null);
  }
}
