import MiniSearch from "minisearch";
import corpus from "./corpus.json";
import { SEARCH_OPTIONS, rankIds } from "./search-options.js";

export type Chunk = { id: number; source: string; path: string; start: number; end: number; href: string; label: string; title: string; text: string };

let index: MiniSearch | null = null;
const chunks = corpus.chunks as Chunk[];

/** BM25 top-k passages for a question (with the previous question, for follow-ups), topic-focused (search-options.js). */
export function retrieve(question: string, previous = "", k = 12): Chunk[] {
  index ??= MiniSearch.loadJS(corpus.index as never, SEARCH_OPTIONS);
  return rankIds(index, question, previous, k).map((id) => chunks[id]);
}
