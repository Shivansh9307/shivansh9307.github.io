// Run control for the corpus embeddings (revision 15): one build at a time, paced requests, bounded backoff, and a
// pause (not a retry loop) when Google's daily quota is used up. Used by build-index.mjs; tested in worker/test.
//
// Free tier, gemini-embedding-001: 1,000 embed requests per day per project, and every text in a batch counts as one.
// A full corpus is about 850, so a first fill uses most of a day; later builds embed only new or changed chunks.
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";

export const BATCH = 20; // texts per request
export const MIN_GAP_MS = 15000; // at most one request per 15s: <= 80 texts a minute, under the free tier's 100
export const MAX_RETRIES = 5; // per-minute or transient failures, before pausing
export const PAUSED = 2; // exit code: paused (quota or budget), resume later; not a failure

/** Exponential backoff with +/-25% jitter: 15s, 30s, 60s, 120s, 240s, capped at 5 min. Google's own delay wins. */
export function backoffMs(attempt, retryDelayMs, rand = Math.random) {
  if (retryDelayMs !== undefined && retryDelayMs <= 5 * 60_000) return retryDelayMs + 1000;
  const base = Math.min(15_000 * 2 ** attempt, 5 * 60_000);
  return Math.round(base * (0.75 + rand() * 0.5));
}

/** The pause message's reset time: "17h10m (about 08:00 local)". */
export function describeDelay(ms, now = new Date()) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.round((ms % 3_600_000) / 60_000);
  const at = new Date(now.getTime() + ms).toTimeString().slice(0, 5);
  return `${h ? `${h}h` : ""}${m}m (about ${at} local)`;
}

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
};

/**
 * Takes the build lock, or returns the running build's details. A lock whose process has died is taken over.
 * Returns { ok: true, release } or { ok: false, holder }.
 */
export function acquireLock(file, pid = process.pid) {
  if (existsSync(file)) {
    const holder = (() => {
      try {
        return JSON.parse(readFileSync(file, "utf8"));
      } catch {
        return null;
      }
    })();
    if (holder && holder.pid !== pid && alive(holder.pid)) return { ok: false, holder };
  }
  writeFileSync(file, JSON.stringify({ pid, started: new Date().toISOString() }));
  const release = () => {
    try {
      if (JSON.parse(readFileSync(file, "utf8")).pid === pid) unlinkSync(file);
    } catch {
      // already gone
    }
  };
  return { ok: true, release };
}

/** Writes via a temp file and a rename, so a build killed mid-write can't leave a half-written cache. */
export function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, file);
}

/**
 * Embeds the texts at `todo` (indices), one request at a time, calling onBatch(indices, vectors) after each success
 * (the caller caches them). Stops early, without throwing, when the daily quota or this run's budget is reached, or
 * after MAX_RETRIES failures in a row. Returns { done, paused: null | { reason, detail, retryDelayMs } }.
 */
export async function embedAll({ todo, textOf, embed, onBatch, budget, log = console.log, sleep, now = Date.now }) {
  const wait = sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  let done = 0;
  let last = null; // when the previous request was sent
  for (let at = 0; at < todo.length; ) {
    if (done >= budget) return { done, paused: { reason: "budget", detail: `this run's budget of ${budget} texts is used` } };
    const batch = todo.slice(at, Math.min(at + BATCH, at + (budget - done)));
    for (let attempt = 0; ; attempt++) {
      const gap = last === null ? 0 : MIN_GAP_MS - (now() - last);
      if (gap > 0) await wait(gap);
      last = now();
      try {
        const vecs = await embed(batch.map(textOf));
        onBatch(batch, vecs);
        done += batch.length;
        at += batch.length;
        log(`ai:index: embedded ${at}/${todo.length} (this run ${done}, budget left ${budget - done})`);
        break;
      } catch (e) {
        if (e.perDay)
          return { done, paused: { reason: "quota", detail: `${e.quotaId} (limit ${e.quotaValue} a day)`, retryDelayMs: e.retryDelayMs, body: e.body } };
        if (attempt >= MAX_RETRIES)
          return { done, paused: { reason: "errors", detail: `${MAX_RETRIES + 1} failures in a row, last: ${e.message}`, body: e.body } };
        const ms = backoffMs(attempt, e.retryDelayMs);
        log(`ai:index: ${e.message}; retry ${attempt + 1}/${MAX_RETRIES} in ${Math.round(ms / 1000)}s`);
        if (e.body) log(e.body);
        await wait(ms);
      }
    }
  }
  return { done, paused: null };
}
