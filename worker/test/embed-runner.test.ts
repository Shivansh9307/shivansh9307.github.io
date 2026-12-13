// Corpus embedding run control: quota errors, backoff, the build lock, the atomic cache write and pausing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EmbedError } from "../src/embed.ts";
// @ts-expect-error: plain .mjs build helper, no type declarations
import { BATCH, MAX_RETRIES, acquireLock, backoffMs, embedAll, writeAtomic } from "../../ai/corpus/embed-runner.mjs";

// The 429 Google returned on 2026-12-11 when the free tier's 1,000 embed requests for the day were used.
const perDayBody = JSON.stringify({
  error: {
    code: 429,
    status: "RESOURCE_EXHAUSTED",
    details: [
      { "@type": "type.googleapis.com/google.rpc.Help", links: [] },
      {
        "@type": "type.googleapis.com/google.rpc.QuotaFailure",
        violations: [
          {
            quotaMetric: "generativelanguage.googleapis.com/embed_content_free_tier_requests",
            quotaId: "EmbedContentRequestsPerDayPerUserPerProjectPerModel-FreeTier",
            quotaDimensions: { model: "gemini-embedding-1.0", location: "global" },
            quotaValue: "1000",
          },
        ],
      },
      { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "61830s" },
    ],
  },
});
const perMinuteBody = perDayBody.replace("PerDay", "PerMinute").replace("61830s", "12.5s");

test("a per-day 429 is recognised, with Google's quota and retry delay", () => {
  const e = new EmbedError(429, perDayBody);
  assert.equal(e.perDay, true);
  assert.equal(e.quotaValue, "1000");
  assert.equal(e.quotaMetric, "generativelanguage.googleapis.com/embed_content_free_tier_requests");
  assert.equal(e.retryDelayMs, 61_830_000);
  assert.equal(e.body, perDayBody, "the full body is kept for the log");
  const m = new EmbedError(429, perMinuteBody);
  assert.equal(m.perDay, false);
  assert.equal(m.retryDelayMs, 12_500);
  assert.equal(new EmbedError(503, "<html>busy</html>").perDay, false, "a non-JSON body is not an error itself");
});

test("backoff doubles from 15s with +/-25% jitter, caps at 5 min, and Google's short delay wins", () => {
  assert.equal(backoffMs(0, undefined, () => 0.5), 15_000);
  assert.equal(backoffMs(2, undefined, () => 0.5), 60_000);
  assert.equal(backoffMs(9, undefined, () => 0.5), 300_000);
  assert.equal(backoffMs(0, undefined, () => 0), 11_250);
  assert.equal(backoffMs(0, undefined, () => 1), 18_750);
  assert.equal(backoffMs(3, 12_500), 13_500);
  assert.equal(backoffMs(0, 61_830_000, () => 0.5), 15_000, "a day-long delay is not slept through");
});

test("the build lock refuses a second live build and takes over a dead one's", () => {
  const dir = mkdtempSync(join(tmpdir(), "lock-"));
  const file = join(dir, ".index.lock");
  const first = acquireLock(file);
  assert.equal(first.ok, true);
  writeFileSync(file, JSON.stringify({ pid: process.ppid, started: "x" })); // another live process holds it
  const second = acquireLock(file);
  assert.equal(second.ok, false);
  assert.equal(second.holder.pid, process.ppid);
  writeFileSync(file, JSON.stringify({ pid: 2 ** 22 + 12345, started: "x" })); // no such process
  const third = acquireLock(file);
  assert.equal(third.ok, true, "a stale lock is taken over");
  third.release();
  assert.equal(readdirSync(dir).length, 0, "release removes it");
});

test("the cache is written whole, with no temp file left behind", () => {
  const dir = mkdtempSync(join(tmpdir(), "cache-"));
  const file = join(dir, ".embed-cache.json");
  writeAtomic(file, '{"a":1}');
  writeAtomic(file, '{"a":1,"b":2}');
  assert.equal(readFileSync(file, "utf8"), '{"a":1,"b":2}');
  assert.deepEqual(readdirSync(dir), [".embed-cache.json"]);
});

const run = (embed: (t: string[]) => Promise<number[][]>, todo: number[], budget = 1000) => {
  const cached: number[] = [];
  const slept: number[] = [];
  let clock = 0;
  return embedAll({
    todo,
    budget,
    textOf: (i: number) => `t${i}`,
    embed,
    onBatch: (batch: number[]) => cached.push(...batch),
    log: () => {},
    sleep: async (ms: number) => {
      slept.push(ms);
      clock += ms;
    },
    now: () => clock,
  }).then((r: { done: number; paused: { reason: string; retryDelayMs?: number } | null }) => ({ ...r, cached, slept }));
};
const ok = async (t: string[]) => t.map(() => [1]);

test(`batches of ${BATCH}, one at a time, at least 15s apart`, async () => {
  const r = await run(ok, Array.from({ length: 45 }, (_, i) => i));
  assert.equal(r.paused, null);
  assert.equal(r.cached.length, 45);
  assert.deepEqual(r.slept, [15_000, 15_000]);
});

test("a per-day 429 pauses at once and keeps what was embedded", async () => {
  let calls = 0;
  const r = await run(async (t) => {
    if (++calls > 1) throw new EmbedError(429, perDayBody);
    return t.map(() => [1]);
  }, Array.from({ length: 60 }, (_, i) => i));
  assert.equal(calls, 2, "no retry against a daily quota");
  assert.equal(r.paused?.reason, "quota");
  assert.equal(r.paused?.retryDelayMs, 61_830_000);
  assert.equal(r.cached.length, BATCH);
});

test(`transient errors retry with backoff, then pause after ${MAX_RETRIES} retries`, async () => {
  let calls = 0;
  const r = await run(async () => {
    calls++;
    throw new EmbedError(503, "busy");
  }, [1, 2, 3]);
  assert.equal(calls, MAX_RETRIES + 1);
  assert.equal(r.paused?.reason, "errors");
  let flaky = 0;
  const r2 = await run(async (t) => {
    if (++flaky === 1) throw new EmbedError(429, perMinuteBody);
    return t.map(() => [1]);
  }, [1, 2]);
  assert.equal(r2.paused, null, "a per-minute 429 is retried and then succeeds");
  assert.equal(r2.slept[0], 13_500, "after Google's own retry delay");
});

test("the run budget caps how many texts are sent", async () => {
  const r = await run(ok, Array.from({ length: 100 }, (_, i) => i), 30);
  assert.equal(r.cached.length, 30);
  assert.equal(r.paused?.reason, "budget");
});
