export type Turn = { q: string; a: string };
export type GenerateInput = { system: string; user: string; history: Turn[] };
export type GenerateResult = { text: string; usd: number };
export interface Provider {
  generate(input: GenerateInput): Promise<GenerateResult>;
}
/** The provider refused for quota or rate reasons; the panel falls back to its prepared answers. */
export class QuotaError extends Error {}
