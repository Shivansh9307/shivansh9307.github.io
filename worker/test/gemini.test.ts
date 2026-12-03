import { test } from "node:test";
import assert from "node:assert/strict";
import { gemini, type Hooks, type Slot } from "../src/providers/gemini.ts";
import { QuotaError } from "../src/providers/types.ts";

// A stubbed Google: `script` maps "<key>|<model id>" to the statuses it returns, in order (the last one repeats).
const OK = { candidates: [{ content: { parts: [{ text: "answer [C1]" }] } }] };
const DAY = { error: { details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier", quotaValue: "500" }] }] } };
const BAD_KEY = { error: { status: "INVALID_ARGUMENT", details: [{ reason: "API_KEY_INVALID" }] } };

function stub(script: Record<string, number[]>) {
  const sent: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const id = decodeURIComponent(String(url).match(/models\/([^:]+):/)![1]);
    const key = (init.headers as Record<string, string>)["x-goog-api-key"];
    const k = `${key}|${id}`;
    sent.push(k);
    const list = script[k] ?? [200];
    const status = list.length > 1 ? list.shift()! : list[0];
    const body = status === 200 ? OK : status === 429 ? DAY : status === 400 ? BAD_KEY : { error: { code: status } };
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return sent;
}

function hooks(skipped: string[] = []) {
  const calls: string[] = [];
  const limits: [string, number | undefined, Slot][] = [];
  const h: Hooks = {
    call: (id: string, slot: Slot) => void calls.push(`${slot}|${id}`),
    dayLimit: (id: string, limit: number | undefined, slot: Slot) => void limits.push([id, limit, slot]),
    skip: (id: string) => skipped.includes(id),
  };
  return { h, calls, limits };
}

const KEYS = [
  { slot: "main" as const, key: "A" },
  { slot: "standby" as const, key: "B" },
];
const input = { system: "s", user: "u", history: [] };

test("every request along the chain is counted on its model", async () => {
  const sent = stub({ "A|m1": [503], "A|m2": [429], "A|m3": [200] });
  const { h, calls, limits } = hooks();
  const r = await gemini(KEYS, ["m1", "m2", "m3"], h).generate(input);
  assert.equal(r.model, "m3");
  assert.deepEqual(calls, ["main|m1", "main|m2", "main|m3"]);
  assert.deepEqual(sent, ["A|m1", "A|m2", "A|m3"]);
  assert.deepEqual(limits, [["m2", 500, "main"]], "a daily 429 records that model's stated limit, on its key");
});

test("the 503 retry on a single model is counted too", async () => {
  stub({ "A|lite": [503, 200] });
  const { h, calls } = hooks();
  await gemini(KEYS, ["lite"], h).generate(input);
  assert.deepEqual(calls, ["main|lite", "main|lite"]);
});

test("a model already used up today is skipped, not called", async () => {
  const sent = stub({});
  const { h, calls } = hooks(["m1"]);
  const r = await gemini(KEYS, ["m1", "m2"], h).generate(input);
  assert.equal(r.model, "m2");
  assert.deepEqual(calls, ["main|m2"]);
  assert.deepEqual(sent, ["A|m2"]);
});

test("a rejected main key moves to the standby key", async () => {
  for (const status of [400, 401, 403]) {
    const sent = stub({ "A|lite": [status] });
    const { h, calls } = hooks();
    const r = await gemini(KEYS, ["lite"], h).generate(input);
    assert.equal(r.model, "lite");
    assert.deepEqual(calls, ["standby|lite"], `status ${status}: a rejected key's call uses no quota, so it isn't counted`);
    assert.deepEqual(sent, ["A|lite", "B|lite"]);
  }
});

test("a daily limit on the standby key is recorded against the standby key", async () => {
  stub({ "A|lite": [401], "B|lite": [429] });
  const { h, calls, limits } = hooks();
  await assert.rejects(gemini(KEYS, ["lite"], h).generate(input), QuotaError);
  assert.deepEqual(calls, ["standby|lite"]);
  assert.deepEqual(limits, [["lite", 500, "standby"]], "the standby project ran out, not the main one");
});

test("a missing main key uses the standby key", async () => {
  const sent = stub({});
  const { h } = hooks();
  await gemini([{ slot: "main", key: "" }, KEYS[1]], ["lite"], h).generate(input);
  assert.deepEqual(sent, ["B|lite"]);
});

test("a daily limit or high demand never moves to the standby key", async () => {
  for (const status of [429, 503]) {
    const sent = stub({ "A|lite": [status] });
    const { h } = hooks();
    await assert.rejects(gemini(KEYS, ["lite"], h).generate(input), QuotaError);
    assert.ok(!sent.some((s) => s.startsWith("B|")), `status ${status}: ${sent.join(", ")}`);
  }
});

test("both keys rejected is a quota error, not a crash", async () => {
  stub({ "A|lite": [403], "B|lite": [403] });
  const { h } = hooks();
  await assert.rejects(gemini(KEYS, ["lite"], h).generate(input), QuotaError);
});
