import { test } from "node:test";
import assert from "node:assert/strict";
import { digitise, finalise, NO_EVIDENCE, UNVERIFIED } from "../src/check.ts";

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

test("each refusal names its reason, for the Worker log", () => {
  assert.equal(finalise("", passages).reason, "model: empty answer");
  assert.equal(finalise("NO_EVIDENCE", passages).reason, "model: NO_EVIDENCE");
  assert.equal(finalise("He is great at Power BI.", passages).reason, "check: no citation");
  assert.equal(finalise("Something [C7].", passages).reason, "check: no valid citation (wrote [C7]; 3 passages)");
  assert.equal(finalise("Cold queries averaged 13 ms [C2].", passages).reason, "check: unsupported numbers 13");
  assert.equal(finalise("Cold queries averaged 17.5 ms [C2].", passages).reason, "");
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

test("number words from 13 to 99 become digits and are checked", () => {
  assert.equal(finalise("Thirty-one of thirty-one releases tie [C1].", passages).answer, "31 of 31 releases tie [1].");
  assert.equal(finalise("Thirty-two releases tie [C1].", passages).answer, UNVERIFIED);
  assert.equal(finalise("One release, then seven more [C1].", passages).answer, "One release, then seven more [1].");
});

test("number words from 100 to 999 become digits and are checked", () => {
  // Seen from Flash-Lite on "How many DAX tests pass against SQL?": refused until hundreds were read.
  assert.equal(finalise("One hundred and twenty-nine DAX tests tie [C1].", passages).answer, "129 DAX tests tie [1].");
  assert.equal(finalise("One hundred twenty-nine of 129 DAX tests tie [C1].", passages).answer, "129 of 129 DAX tests tie [1].");
  assert.equal(finalise("One hundred and thirty DAX tests tie [C1].", passages).answer, UNVERIFIED);
  assert.equal(finalise("Two hundred and five tests tie [C1].", passages).answer, UNVERIFIED);
  assert.equal(finalise("One hundred and twelve tests tie [C1].", passages).answer, UNVERIFIED);
  assert.equal(digitise("Two hundred and five, one hundred twelve, nine hundred ninety-nine, one hundred, Thirty-one"), "205, 112, 999, 100, 31");
});

test("range and semicolon citations count; '14 percent' reads as '14%'", () => {
  assert.equal(finalise("All 31 releases tie and 8 scenarios held [C1-C3].", passages).answer, "All 31 releases tie and 8 scenarios held [1][2][3].");
  assert.equal(finalise("All 31 releases tie [C1; C2].", passages).answer, "All 31 releases tie [1][2].");
  assert.equal(finalise("Cold average 17.5 per cent [C2].", passages).answer, "Cold average 17.5% [1].");
});

test("a number supported only by an uncited passage is blocked", () => {
  assert.equal(finalise("Cold average 17.5 ms [C1].", passages).answer, UNVERIFIED);
});

test("an exam code the visitor typed may be echoed; other figures are still checked", () => {
  const none = [p("Certifications: none held. Microsoft PL-300 is in progress.", 0)];
  const q = "Does Shivansh have the DP-600?";
  assert.equal(finalise("Shivansh does not hold DP-600 [C1].", none, q).answer, "Shivansh does not hold DP-600 [1].");
  assert.equal(finalise("Shivansh does not hold dp600 [C1].", none, "any dp 600?").answer, "Shivansh does not hold dp600 [1].");
  assert.equal(finalise("Shivansh does not hold DP-600 [C1].", none).answer, UNVERIFIED, "not asked, so 600 must be sourced");
  assert.equal(finalise("Shivansh does not hold PL-900 [C1].", none, q).answer, UNVERIFIED, "only the code that was asked");
  assert.equal(finalise("Shivansh does not hold DP-600 and scored 700 [C1].", none, q).answer, UNVERIFIED);
  assert.equal(finalise("PL-300 is in progress [C1].", none, "pl300?").answer, "PL-300 is in progress [1].");
});
