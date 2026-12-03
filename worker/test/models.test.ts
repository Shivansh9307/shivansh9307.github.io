import { test } from "node:test";
import assert from "node:assert/strict";
import { modelName, nextReset, pacificDay, parseLimits, parseModels, parseQuota, pickModel } from "../src/models.ts";

const LIST = JSON.stringify([
  { key: "lite", id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", blurb: "Faster", rpd: 1000, rpm: 15 },
  { key: "hydrogen", id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen", blurb: "Smarter", rpd: 0, rpm: 0 },
  { key: "Bad Key!", id: "x" },
  { key: "noid" },
  { key: "smart", id: ["gemini-3.8-flash", "", 7, "gemini-3.5-flash"], blurb: "Smarter" },
  { key: "empty", id: [] },
]);

test("the allowlist keeps valid entries only and honours DEFAULT_MODEL", () => {
  const { models, fallback } = parseModels({ GEMINI_MODELS: LIST, DEFAULT_MODEL: "hydrogen" });
  assert.deepEqual(models.map((m) => m.key), ["lite", "hydrogen", "smart"]);
  assert.equal(models[0].rpd, 1000);
  assert.equal(fallback, "hydrogen");
});

test("a missing or broken allowlist falls back to GEMINI_MODEL", () => {
  for (const GEMINI_MODELS of [undefined, "not json", "[]"]) {
    const { models, fallback } = parseModels({ GEMINI_MODELS, GEMINI_MODEL: "gemini-flash-latest" });
    assert.equal(models.length, 1);
    assert.deepEqual(models[0].ids, ["gemini-flash-latest"]);
    assert.equal(fallback, "default");
  }
});

test("an unknown DEFAULT_MODEL uses the first model", () => {
  assert.equal(parseModels({ GEMINI_MODELS: LIST, DEFAULT_MODEL: "nope" }).fallback, "lite");
});

test("pickModel never returns a model off the list", () => {
  const { models, fallback } = parseModels({ GEMINI_MODELS: LIST, DEFAULT_MODEL: "lite" });
  assert.deepEqual(pickModel(models, fallback, "hydrogen").ids, ["gemini-4-hydrogen"]);
  for (const k of ["gemini-ultra", undefined, 42, { key: "hydrogen" }]) assert.equal(pickModel(models, fallback, k).key, "lite");
});

test("an id list keeps its order and drops non-strings; a label defaults to the first model name", () => {
  const smart = parseModels({ GEMINI_MODELS: LIST }).models.find((m) => m.key === "smart")!;
  assert.deepEqual(smart.ids, ["gemini-3.8-flash", "gemini-3.5-flash"]);
  assert.equal(smart.label, "Gemini 3.8 Flash");
});

test("model ids read as names", () => {
  assert.equal(modelName("gemini-3.8-flash"), "Gemini 3.8 Flash");
  assert.equal(modelName("gemini-3.5-flash-lite"), "Gemini 3.5 Flash-Lite");
  assert.equal(modelName("gemini-4-hydrogen"), "Gemini 4 Hydrogen");
});

test("the day is the Pacific date", () => {
  assert.equal(pacificDay(new Date("2026-12-03T07:59:59Z")), "2026-12-02"); // 23:59 PST
  assert.equal(pacificDay(new Date("2026-12-03T08:00:00Z")), "2026-12-03"); // 00:00 PST
  assert.equal(pacificDay(new Date("2026-07-01T06:59:00Z")), "2026-06-30"); // 23:59 PDT
});

test("the reset is the next Pacific midnight, including daylight-saving days", () => {
  assert.equal(nextReset(new Date("2026-12-03T10:30:00Z")), "2026-12-04T08:00:00.000Z"); // winter, UTC-8
  assert.equal(nextReset(new Date("2026-07-01T12:00:00Z")), "2026-07-02T07:00:00.000Z"); // summer, UTC-7
  assert.equal(nextReset(new Date("2026-03-08T09:00:00Z")), "2026-03-09T07:00:00.000Z"); // 23-hour day
  assert.equal(nextReset(new Date("2026-11-01T08:00:00Z")), "2026-11-02T08:00:00.000Z"); // 25-hour day
});

const failure = (...violations: object[]) => ({
  error: { code: 429, status: "RESOURCE_EXHAUSTED", details: [{ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations }, { retryDelay: "30s" }] },
});

test("a daily request quota is read with its limit", () => {
  const q = parseQuota(failure({ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier", quotaValue: "20" }));
  assert.deepEqual(q, { scope: "day", limit: 20 });
});

test("a per-minute quota is a minute scope, a daily token quota has no request limit", () => {
  assert.deepEqual(parseQuota(failure({ quotaId: "GenerateRequestsPerMinutePerProjectPerModel-FreeTier", quotaValue: "5" })), { scope: "minute" });
  assert.deepEqual(parseQuota(failure({ quotaId: "GenerateContentInputTokensPerModelPerDay-FreeTier", quotaValue: "1000000" })), { scope: "day", limit: undefined });
});

test("anything else is an unknown scope", () => {
  for (const b of [null, "x", {}, { error: {} }, { error: { details: [{}] } }, failure({ quotaId: 7 })]) assert.deepEqual(parseQuota(b), { scope: "unknown" });
});

test("limits are per model id; GEMINI_LIMITS wins over an entry's own rpd", () => {
  const { models } = parseModels({ GEMINI_MODELS: LIST });
  const limits = parseLimits({ GEMINI_LIMITS: JSON.stringify({ "gemini-3.8-flash": { rpd: 20, rpm: 5 }, "gemini-4-hydrogen": { rpd: -3 } }) }, models);
  assert.deepEqual(limits["gemini-3.5-flash-lite"], { rpd: 1000, rpm: 15 }, "an older single-model entry's rpd still counts");
  assert.deepEqual(limits["gemini-3.8-flash"], { rpd: 20, rpm: 5 });
  assert.deepEqual(limits["gemini-4-hydrogen"], { rpd: 0, rpm: 0 }, "a negative limit reads as not known");
  assert.equal(limits["gemini-3.5-flash"], undefined);
});

test("broken GEMINI_LIMITS keeps the entry-level limits", () => {
  const { models } = parseModels({ GEMINI_MODELS: LIST });
  for (const GEMINI_LIMITS of [undefined, "not json", "[1,2]"]) {
    assert.deepEqual(Object.keys(parseLimits({ GEMINI_LIMITS }, models)), ["gemini-3.5-flash-lite"]);
  }
});
