import { test } from "node:test";
import assert from "node:assert/strict";
import { finalise, NO_EVIDENCE, UNVERIFIED } from "../src/check.ts";

const p = (text: string, i: number) => ({ id: i, source: "S", path: "p.md", start: 1, end: 2, href: "h", label: "p.md:1-2", title: "t", text });
const passages = [
  p("Releases that tie to the published files | 31 of 31 | DAX tests 129 of 129", 0),
  p("Cold `avg=17.5ms`. Verified 8 RLS impersonation scenario(s) with zero leakage. total_rows 11,588", 1),
  p("On DEL only, 2025-26 is -8.50bn on a plan of 645.98bn", 2),
];

test("valid citations are renumbered in order of use", () => {
  const r = finalise("Cold queries averaged 17.5 ms [C2]. All 31 releases tie [C1].", passages);
  assert.equal(r.status, "ok");
  assert.equal(r.answer, "Cold queries averaged 17.5 ms [1]. All 31 releases tie [2].");
  assert.deepEqual(r.citations.map((c) => c.id), [1, 0]);
});

test("grouped citations and unknown ids", () => {
  const r = finalise("129 of 129 DAX tests pass [C1, C9].", passages);
  assert.equal(r.answer, "129 of 129 DAX tests pass [1].");
});

test("no valid citation is a refusal", () => {
  assert.equal(finalise("He is great at Power BI.", passages).answer, NO_EVIDENCE);
  assert.equal(finalise("Something [C7].", passages).answer, NO_EVIDENCE);
});

test("NO_EVIDENCE from the model is a refusal", () => {
  assert.equal(finalise("NO_EVIDENCE", passages).status, "refused");
});

test("a number not in the cited passages is blocked", () => {
  assert.equal(finalise("Cold queries averaged 13 ms [C2].", passages).answer, UNVERIFIED);
  assert.equal(finalise("The plan was £700bn [C3].", passages).answer, UNVERIFIED);
});

test("number formats: commas, currency, signs, percentages, words", () => {
  assert.equal(finalise("The model holds 11,588 rows [C2].", passages).status, "ok");
  assert.equal(finalise("2025-26 is -£8.50bn on a plan of £645.98bn [C3].", passages).status, "ok");
  assert.equal(finalise("All 8 scenarios held, with zero leakage [C2].", passages).status, "ok");
});

test("a number supported only by an uncited passage is blocked", () => {
  assert.equal(finalise("Cold average 17.5 ms [C1].", passages).answer, UNVERIFIED);
});
