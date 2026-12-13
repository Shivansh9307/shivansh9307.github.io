export type Turn = { q: string; a: string };
/** `search` (Gemini only): runs the model's search queries and returns the new passages, numbered on (agentic search). */
export type GenerateInput = { system: string; user: string; history: Turn[]; search?: (queries: string[]) => Promise<string> };
/** `model` is the id that actually answered (a "best available" entry may try several); `searches` the search rounds used. */
export type GenerateResult = { text: string; usd: number; model: string; searches?: number };
export interface Provider {
  generate(input: GenerateInput): Promise<GenerateResult>;
}
/** The provider refused for quota or rate reasons; the panel falls back to its prepared answers.
 *  `scope` says which quota ran out (from Google's 429 body), or "busy" for Google's 503 "high demand";
 *  `limit` is the daily request limit when Google states it. (Plain fields, not parameter properties, so `node --test`
 *  can load this file by stripping types.) */
export class QuotaError extends Error {
  readonly scope: "day" | "minute" | "busy" | "unknown";
  readonly limit?: number;
  constructor(message: string, scope: "day" | "minute" | "busy" | "unknown" = "unknown", limit?: number) {
    super(message);
    this.scope = scope;
    this.limit = limit;
  }
}
