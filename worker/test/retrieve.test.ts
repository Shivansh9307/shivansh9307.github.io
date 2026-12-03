import { test } from "node:test";
import assert from "node:assert/strict";
import MiniSearch from "minisearch";
import corpus from "../src/corpus.json" with { type: "json" };
import { SEARCH_OPTIONS, expandQuery, rankIds, topicWords } from "../src/search-options.js";

const ms = MiniSearch.loadJS(corpus.index as never, SEARCH_OPTIONS);
const labels = (q: string, prev = "") => rankIds(ms, q, prev).map((id) => (corpus.chunks as { label: string }[])[id].label);

test("topic words drop the 'has Shivansh done X' words", () => {
  assert.deepEqual(topicWords("does shivansh has any experience of working with dax studio?"), ["dax", "studio"]);
  assert.deepEqual(topicWords("Where has Shivansh worked?"), []);
  assert.deepEqual(topicWords("Has Shivansh used Tabular Editor?"), ["Tabular", "Editor"]);
});

test("a named tool reaches the top 12 despite the career expansion", () => {
  const top = labels("does shivansh has any experience of working with dax studio?");
  assert.ok(top.includes("rebuild.md:58-75"), top.join(", "));
  assert.ok(top.includes("OPERATIONS_AND_CLI.md:37-47"), top.join(", "));
  assert.ok(top.includes("CV"), "the CV roles keep their share");
});

test("a question with no topic words ranks as before", () => {
  const q = "Where has Shivansh worked?";
  assert.deepEqual(rankIds(ms, q), ms.search(expandQuery(q)).slice(0, 12).map((h) => h.id));
});

test("a follow-up keeps the current question's topic", () => {
  assert.ok(labels("and DAX Studio?", "Where has Shivansh worked?").includes("rebuild.md:58-75"));
});
