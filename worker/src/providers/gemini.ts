import { parseQuota, type QuotaInfo } from "../models.ts";
import { QuotaError, type GenerateInput, type GenerateResult, type Provider } from "./types.ts";

// Gemini API (generateContent, REST). Free tier: no cost, but Google may use inputs to improve its products,
// which the page states in its privacy note.
//
// `ids` is tried in order. A 503 ("high demand"), 404 (model withdrawn) or 429 (quota) moves straight on to the next id,
// so a "best available" entry answers with the first model that has capacity. A single id gets one retry on 503 instead.
//
// Counting: `hooks.call` runs after every request Google accepted (retries and each step of the chain included), so the
// Worker's counts are per model, per key and per call, the way AI Studio counts them (each key is its own project there).
// `hooks.skip` leaves out ids already used up today, and `hooks.dayLimit` records an id that Google refuses for the day,
// on the key that was refused.
//
// Keys: the main key is used; the standby key only when the main one is missing or Google rejects it (401, 403, or 400
// API_KEY_INVALID). A 429 or 503 never moves to the standby key: its project's allowance is not added to the main one.
const RETRY_MS = 1500;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type Slot = "main" | "standby";
export type KeySlot = { slot: Slot; key: string | undefined };
export type Hooks = {
  call(id: string, slot: Slot): Promise<void> | void;
  dayLimit(id: string, limit: number | undefined, slot: Slot): Promise<void> | void;
  skip(id: string): Promise<boolean> | boolean;
};

type Failure = { status: number; quota?: QuotaInfo };

/** A key Google won't accept at all (wrong, revoked, API disabled), as opposed to one that is out of quota. */
async function rejected(res: Response): Promise<boolean> {
  if (res.status === 401 || res.status === 403) return true;
  if (res.status !== 400) return false;
  return /API_KEY_INVALID|API key not valid|API key expired/i.test(await res.clone().text().catch(() => ""));
}

export function gemini(keys: KeySlot[], ids: string[], hooks: Hooks): Provider {
  const usable = keys.filter((k): k is { slot: Slot; key: string } => !!k.key);
  return {
    async generate({ system, user, history }: GenerateInput): Promise<GenerateResult> {
      if (!usable.length) throw new QuotaError("no gemini key");
      const contents = [
        ...history.flatMap((t) => [
          { role: "user", parts: [{ text: `<question>\n${t.q}\n</question>` }] },
          { role: "model", parts: [{ text: t.a }] },
        ]),
        { role: "user", parts: [{ text: user }] },
      ];
      let k = 0;
      // Counted once Google answers, unless it rejected the key: a call Google can't tie to a project uses no quota.
      const call = async (id: string) => {
        const slot = usable[k].slot;
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": usable[k].key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            // Thinking models spend part of this budget reasoning before the answer, which the prompt caps at 150 words.
            generationConfig: { maxOutputTokens: 4096, temperature: 0.1 },
          }),
        });
        if (!(await rejected(res))) await hooks.call(id, slot);
        return res;
      };

      const failures: Failure[] = [];
      for (const id of ids) {
        if (await hooks.skip(id)) {
          failures.push({ status: 429, quota: { scope: "day" } });
          continue;
        }
        let res = await call(id);
        while ((await rejected(res)) && k + 1 < usable.length) {
          k++;
          res = await call(id);
        }
        if (res.status === 503 && ids.length === 1) {
          await wait(RETRY_MS);
          res = await call(id);
        }
        if (res.ok) {
          const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
          const parts = data.candidates?.[0]?.content?.parts ?? [];
          return { text: parts.filter((p) => !p.thought).map((p) => p.text ?? "").join(""), usd: 0, model: id };
        }
        if (res.status === 429) {
          const quota = parseQuota(await res.json().catch(() => null));
          if (quota.scope === "day") await hooks.dayLimit(id, quota.limit, usable[k].slot);
          failures.push({ status: 429, quota });
        } else if (res.status === 503 || res.status === 404) failures.push({ status: res.status });
        else if (await rejected(res)) throw new QuotaError(`gemini key rejected (${res.status})`);
        else throw new Error(`gemini ${res.status}`);
      }

      // Every id refused. Used up for the day only if all of them say so; any "busy" means try again soon.
      const quotas = failures.filter((f) => f.status === 429).map((f) => f.quota!);
      if (quotas.length === failures.length && quotas.every((q) => q.scope === "day")) {
        const limits = quotas.map((q) => q.limit).filter((n): n is number => n !== undefined);
        throw new QuotaError("gemini 429 day", "day", ids.length === 1 ? limits[0] : undefined);
      }
      if (failures.some((f) => f.status === 503)) throw new QuotaError("gemini 503", "busy");
      if (quotas.some((q) => q.scope === "minute")) throw new QuotaError("gemini 429 minute", "minute");
      if (failures.every((f) => f.status === 404)) throw new Error("gemini 404");
      throw new QuotaError("gemini 429", quotas[0]?.scope ?? "unknown");
    },
  };
}
