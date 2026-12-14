// Offline retrieval check (no model): for each answerable eval question, do the top 12 passages contain every required
// term? A miss here means the model could not answer even if it wanted to. Then the casual phrasings in paraphrases.json
// (typos, abbreviations, other words): is a passage that answers each one in the top 12?
//
//   node ai/eval/retrieval.mjs              word search (BM25, pins), as the Worker without meaning search
//   node ai/eval/retrieval.mjs --vectors    word + meaning search, as the Worker runs it (embeds each question with
//                                            GEMINI_API_KEY or worker/.dev.vars: one batch call per set)
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import MiniSearch from "minisearch";
import { SEARCH_OPTIONS as opts, rankIds } from "../../worker/src/search-options.js";
import { decodeVectors, vectorRank } from "../../worker/src/vectors.js";
import { embedTexts } from "../../worker/src/embed.ts";

const root = resolve(import.meta.dirname, "../..");
const corpus = JSON.parse(readFileSync(resolve(root, "worker/src/corpus.json"), "utf8"));
const ms = MiniSearch.loadJS(corpus.index, opts);
const load = (f) => JSON.parse(readFileSync(resolve(import.meta.dirname, f), "utf8"));

const useVectors = process.argv.includes("--vectors");
const vecs = useVectors ? decodeVectors(corpus.vectors) : null;
if (useVectors && !vecs) throw new Error("corpus.json has no vectors: run npm run ai:index with a Gemini key");
const key = process.env.GEMINI_API_KEY || readFileSync(resolve(root, "worker/.dev.vars"), "utf8").match(/^GEMINI_API_KEY=(.+)$/m)?.[1]?.trim();
const embedAll = async (qs) => (vecs ? embedTexts(key, qs, "RETRIEVAL_QUERY") : qs.map(() => null));
const top12 = (q, qvec) => rankIds(ms, q, "", 12, qvec ? vectorRank(vecs, qvec, 30) : null).map((id) => corpus.chunks[id]);
console.log(useVectors ? "word + meaning search" : "word search only");

const items = load("questions.json").filter((i) => i.expect !== "refuse");
const qv = await embedAll(items.map((i) => i.q));
let hit = 0;
items.forEach((it, n) => {
  const top = top12(it.q, qv[n]);
  const text = top.map((c) => c.text).join("\n").toLowerCase();
  const terms = it.include ?? [];
  const miss = terms.filter((t) => !text.includes(t.toLowerCase()));
  // refuse-or-correct lists alternative wordings of the correction (run.mjs passes any one), so one is enough here
  const ok = it.expect === "refuse-or-correct" ? terms.length === 0 || miss.length < terms.length : miss.length === 0;
  hit += ok;
  console.log(`${ok ? "ok  " : "MISS"} ${it.id} ${ok ? "" : `missing ${JSON.stringify(miss)} | top: ${top.slice(0, 3).map((c) => c.label).join(", ")}`}`);
});
console.log(`retrieval: ${hit}/${items.length} answerable questions have every required term in the top 12\n`);

const para = load("paraphrases.json");
// Free tier embeds at most 100 texts a minute, and the two sets together are over that: wait out the minute.
if (vecs && items.length + para.length > 100) await new Promise((r) => setTimeout(r, 61_000));
const pv = await embedAll(para.map((i) => i.q));
let phit = 0;
para.forEach((it, n) => {
  const top = top12(it.q, pv[n]);
  const at = top.findIndex((c) => it.want.some((w) => c.title.startsWith(w)));
  phit += at >= 0;
  console.log(`${at >= 0 ? `ok #${String(at + 1).padEnd(2)}` : "MISS "} ${it.id} ${JSON.stringify(it.q)}${at >= 0 ? "" : ` | top: ${top.slice(0, 3).map((c) => c.title.slice(0, 40)).join(" ; ")}`}`);
});
console.log(`paraphrases: ${phit}/${para.length} casual phrasings have an answering passage in the top 12`);
