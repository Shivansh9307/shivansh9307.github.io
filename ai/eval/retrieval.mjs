// Offline retrieval check (no model, no key): for each answerable eval question, do the top 12 passages
// contain every required term? A miss here means the model could not answer even if it wanted to.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import MiniSearch from "minisearch";
import { SEARCH_OPTIONS as opts, rankIds } from "../../worker/src/search-options.js";

const root = resolve(import.meta.dirname, "../..");
const corpus = JSON.parse(readFileSync(resolve(root, "worker/src/corpus.json"), "utf8"));
const ms = MiniSearch.loadJS(corpus.index, opts);
const items = JSON.parse(readFileSync(resolve(import.meta.dirname, "questions.json"), "utf8")).filter((i) => i.expect !== "refuse");
let hit = 0;
for (const it of items) {
  const top = rankIds(ms, it.q).map((id) => corpus.chunks[id]); // the Worker's own ranking
  const text = top.map((c) => c.text).join("\n").toLowerCase();
  const miss = (it.include ?? []).filter((t) => !text.includes(t.toLowerCase()));
  const ok = miss.length === 0;
  hit += ok;
  console.log(`${ok ? "ok  " : "MISS"} ${it.id} ${ok ? "" : `missing ${JSON.stringify(miss)} | top: ${top.slice(0, 3).map((c) => c.label).join(", ")}`}`);
}
console.log(`retrieval: ${hit}/${items.length} answerable questions have every required term in the top 12`);
