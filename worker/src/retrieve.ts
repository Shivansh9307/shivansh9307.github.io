import MiniSearch from "minisearch";
import corpus from "./corpus.json";
import { SEARCH_OPTIONS } from "./search-options.js";

export type Chunk = { id: number; source: string; path: string; start: number; end: number; href: string; label: string; title: string; text: string };

let index: MiniSearch | null = null;
const chunks = corpus.chunks as Chunk[];

/** BM25 top-k passages for a question (and, for follow-ups, the previous question). */
export function retrieve(query: string, k = 12): Chunk[] {
  index ??= MiniSearch.loadJS(corpus.index as never, SEARCH_OPTIONS);
  return index.search(query).slice(0, k).map((h) => chunks[h.id as number]);
}
