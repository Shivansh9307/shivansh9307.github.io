import MiniSearch from "minisearch";
import corpus from "./corpus.json";
import { SEARCH_OPTIONS, rankIds } from "./search-options.js";
import { decodeVectors, vectorRank, type EncodedVectors, type Vectors } from "./vectors.js";

export type Chunk = { id: number; source: string; path: string; start: number; end: number; href: string; label: string; title: string; text: string };

let index: MiniSearch | null = null;
let vectors: Vectors | null | undefined;
const chunks = corpus.chunks as Chunk[];

/**
 * Top-k passages for a question (with the previous question, for follow-ups): BM25 word matching, topic-focused and
 * pinned (search-options.js), fused with meaning search when `qvec` (the question's embedding, embed.ts) is given.
 */
export function retrieve(question: string, previous = "", k = 12, qvec: number[] | null = null): Chunk[] {
  index ??= MiniSearch.loadJS(corpus.index as never, SEARCH_OPTIONS);
  if (vectors === undefined) vectors = decodeVectors((corpus as { vectors?: EncodedVectors }).vectors);
  const vecIds = qvec && vectors ? vectorRank(vectors, qvec, 30) : null;
  return rankIds(index, question, previous, k, vecIds).map((id) => chunks[id]);
}
